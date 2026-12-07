'use strict';

try {
  const dns = require('dns');
  if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
} catch (e) {}

const path     = require('path');
const fs       = require('fs');
const pino     = require('pino');
const readline = require('readline');
const http     = require('http');

const makeWASocket = require('@whiskeysockets/baileys').default;
const {
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');

const config     = require('./src/config/config');
const paths      = require('./src/config/paths');
const style      = require('./src/config/style');
const cmdHandler = require('./src/handlers/command-handler');
const { handleMessage, installOutboundStyle } = require('./src/handlers/handler');
const { handleProtection } = require('./src/handlers/protection-handler');
const { handleAutoViewOnce } = require('./src/handlers/autovv-handler');
const { handleGroupEvent } = require('./src/handlers/group-handler');
const { cacheMessage, handleAntiDelete, captureViewOnce, getCachedMessage, getCachedMessageAnyChat, findStoredAnyChat, buildMessageFromDescriptor, isViewOnceMessage } = require('./src/handlers/antidelete-handler');
const db         = require('./src/lib/database');
const { humanize } = require('./src/lib/humanize');
const { rememberMessage } = require('./src/lib/member-cache');
const { installLogger, closeLogger } = require('./src/lib/logger');
const { openAuth, backupAll } = require('./src/core/authSafe');
const supervisor = require('./src/core/supervisor');
const groupOwner = require('./src/core/group-owner');
const groupAllowlist = require('./src/lib/group-allowlist');
const { getOwnerNumber, addConnectedOwner, removeConnectedOwner, setConnectedOwners } = require('./src/lib/auth');
const { registerSession, unregisterSession } = require('./src/lib/dedupe');
const { normalizeJid } = require('./src/lib/helpers');

const SESSIONS_DIR = path.join(paths.storage, 'sessions');

[paths.storage, paths.sessions, paths.database, paths.downloads].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});
if (!fs.existsSync(SESSIONS_DIR)) fs.mkdirSync(SESSIONS_DIR, { recursive: true });

const LOCK_FILE = path.join(paths.storage, 'bot.lock');

function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === 'EPERM');
  }
}

/**
 * Empeche deux instances simultanees
 */
function acquireInstanceLock() {
  try {
    if (fs.existsSync(LOCK_FILE)) {
      const owner = Number.parseInt(fs.readFileSync(LOCK_FILE, 'utf8').trim(), 10);
      if (owner && owner !== process.pid && isProcessAlive(owner)) {
        console.log(style.renderError([
          `Une autre instance du bot tourne deja (PID ${owner}).`
        ]));
        if (process.env.MOBILE !== '1') process.exit(1);
      }
    }

    fs.writeFileSync(LOCK_FILE, String(process.pid), 'utf8');
    process.on('exit', () => {
      try {
        if (!fs.existsSync(LOCK_FILE)) return;
        const owner = Number.parseInt(fs.readFileSync(LOCK_FILE, 'utf8').trim(), 10);
        if (owner === process.pid) fs.unlinkSync(LOCK_FILE);
      } catch (_) {}
    });
  } catch (err) {
    console.error('[lock] Impossible de verifier l instance unique :', err.message);
  }
}

const activeSockets = new Map();
const stopEpoch = new Map();            // incrémenté à chaque arrêt demandé par l'utilisateur
const reconnectAttempts = new Map();

function sessionKey(sock, fallback) {
  return normalizeJid(sock && sock.user && sock.user.id) || fallback;
}

async function startSession(sessionName) {
  const existing = activeSockets.get(sessionName);
  if (existing) return existing;

  const sessionPath = path.join(SESSIONS_DIR, sessionName);
  const reactedStatuses = new Set();

  const { state, saveCreds } = await openAuth(sessionPath);

  let version;
  try {
    ({ version } = await fetchLatestBaileysVersion());
  } catch (e) {
    version = undefined;
  }

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['Ubuntu', 'Chrome', '20.0.04'],
    getMessage: async (key) => {
      try {
        const cached = getCachedMessage(key.remoteJid, key.id);
        if (cached) return cached;
        const anyChat = getCachedMessageAnyChat(key.id);
        if (anyChat) return anyChat;
        // Dernier recours : reconstruire le message original depuis le
        // descripteur vue unique persisté (mediaKey/directPath d'origine).
        const hit = findStoredAnyChat(key.id);
        if (hit && hit.descriptor) return buildMessageFromDescriptor(hit.descriptor) || undefined;
      } catch (e) {}
      return undefined;
    }
  });

  // Style centralisé sur TOUS les envois, y compris les événements
  // (antidelete, arrivées/départs, protections) qui ne passent pas par onMessage.
  installOutboundStyle(sock);

  if (process.env.MOBILE === '1' && globalThis.__DJOUSSE_MOBILE__) {
    globalThis.__DJOUSSE_MOBILE__.attach(sock, sessionName);
  }

  if (config.humanize) {
    humanize(sock, config.humanizeOptions);
  }

  activeSockets.set(sessionName, sock);
  supervisor.mark(sessionName, 'connecting');

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === 'close') {
      const isStoppedByUser = !!sock.__stoppedByUser;
      if (isStoppedByUser) {
        reconnectAttempts.delete(sessionName);
        console.log(`[${sessionName}] Session fermée par l'utilisateur. Aucune relance.`);
        supervisor.mark(sessionName, 'closed', 'stopped_by_user');
        activeSockets.delete(sessionName);
        unregisterSession(sock, sessionKey(sock, sessionName));
        removeConnectedOwner(sessionKey(sock, sessionName));
        try { require('./src/lib/auto-status-poster.js').stop(sock); } catch (e) {}
        return;
      }

      const current = activeSockets.get(sessionName);
      if (current && current !== sock) return;

      const code = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = code === DisconnectReason.loggedOut;
      const unrecoverableCodes = [401, 403, 405];
      const shouldReconnect = !loggedOut && !unrecoverableCodes.includes(code);

      let attempts = (reconnectAttempts.get(sessionName) || 0) + 1;

      console.log(style.renderError([
        `[${sessionName}] Connexion fermee (${code ?? 'inconnu'})`,
        `Reconnexion : ${shouldReconnect}${shouldReconnect ? ` (tentative ${attempts})` : ''}`
      ]));

      supervisor.mark(sessionName, shouldReconnect ? 'reconnecting' : 'closed', String(code ?? 'inconnu'));
      activeSockets.delete(sessionName);
      unregisterSession(sock, sessionKey(sock, sessionName));
      removeConnectedOwner(sessionKey(sock, sessionName));
      try { require('./src/lib/auto-status-poster.js').stop(sock); } catch (e) {}

      if (shouldReconnect) {
        reconnectAttempts.set(sessionName, attempts);
        groupOwner.markDown(sessionKey(sock, sessionName));
        const jitter = Math.floor(Math.random() * 1000);
        const delay = Math.min(3000 * Math.pow(2, Math.min(attempts - 1, 5)), 60000) + jitter;
        const epochAtSchedule = stopEpoch.get(sessionName) || 0;
        setTimeout(() => {
          if ((stopEpoch.get(sessionName) || 0) !== epochAtSchedule) return;
          startSession(sessionName).catch(() => {});
        }, delay);
      } else {
        reconnectAttempts.delete(sessionName);
        const others = [...activeSockets.values()].filter((s) => s !== sock);
        try {
          await require('./src/jeux/actionverite').abortSession(sessionKey(sock, sessionName), others[0]);
        } catch (e) {}
        try {
          await require('./src/jeux').abortSession(sessionKey(sock, sessionName), others[0]);
        } catch (e) {}
        try {
          require('./src/jeux').stopSession(sessionKey(sock, sessionName));
        } catch (e) {}
        groupOwner.releaseSession(sessionKey(sock, sessionName), 'deconnexion definitive');

        const isReg = sock && sock.authState && sock.authState.creds && sock.authState.creds.registered;
        if (loggedOut && !isReg) {
          try {
            fs.rmSync(sessionPath, { recursive: true, force: true });
            console.log(`[${sessionName}] Session locale supprimee (deconnexion definitive).`);
          } catch (e) {}
        }
      }
    }

    if (connection === 'open') {
      reconnectAttempts.delete(sessionName);
      groupOwner.markUp(sessionKey(sock, sessionName));

      // Ne pas forcer le changement de confidentialité à chaque connexion sauf si activé explicitement
      if (db.getSetting('autoReadReceipts', false)) {
        try { await sock.updateReadReceiptsPrivacy('all'); } catch (e) {}
      }
      if (db.getSetting('alwaysonline', false)) {
        try { await sock.sendPresenceUpdate('available'); } catch (e) {}
      }

      supervisor.mark(sessionName, 'open');

      const myNumber = sock.user.id.split(':')[0];
      db.setSetting('botNumber', myNumber);
      registerSession(sock, myNumber);
      addConnectedOwner(myNumber);
      addConnectedOwner(sessionName);
      console.log(`[${sessionName}] Connecte : ${myNumber}`);

      // Sauvegarde chiffrée automatique à la connexion
      Promise.resolve(backupAll({
        sessionsDir: SESSIONS_DIR,
        backupDir: path.join(paths.storage, 'backups'),
        secret: process.env.SESSION_BACKUP_KEY || process.env.MOBILE_SECRET
      })).catch((e) => console.error('[backup] échec :', e && e.message));

      // Phase 20: synchroniser les groupes autorisés pour cette session
      try {
        groupAllowlist.syncSessionGroups(sessionName, sock).then((list) => {
          console.log(`[${sessionName}] Groupes synchronisés: ${list.length}`);
        }).catch((e) => console.error('[group-allowlist] sync initiale:', e && e.message));
      } catch (e) { console.error('[group-allowlist] sync initiale:', e && e.message); }

      try {
        require('./src/jeux/actionverite').recover(sock).catch(() => {});
      } catch (e) {}
      try {
        require('./src/jeux').start(sock).catch(() => {});
      } catch (e) {}
      try {
        const autoStatus = require('./src/lib/auto-status-poster.js');
        autoStatus.start(sock);
      } catch (e) {}
    }
  });

  sock.ev.on('creds.update', saveCreds);

  // Anti-call (rejette les appels si activé)
  sock.ev.on('call', async (calls) => {
    try {
      if (!db.getSetting('anticall', false)) return;
      for (const c of calls || []) {
        if (c.status !== 'offer') continue;
        try { await sock.rejectCall(c.id, c.from); } catch (e) {}
      }
    } catch (e) {}
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    supervisor.touch(sessionName);
    // 'notify' = temps réel ; 'append' = messages livrés à la reconnexion
    // (app fermée pendant la réception). La capture vue unique doit aussi
    // passer par append, sinon une vue unique reçue hors-ligne est perdue :
    // son quotedMessage n'aura plus les clés plus tard.
    if (type !== 'notify' && type !== 'append') return;
    for (const m of messages) {
      const jid = m.key && m.key.remoteJid;
      if (jid && jid.endsWith('@g.us')) {
        try { if (!groupAllowlist.isGroupAuthorized(sessionName, jid)) continue; }
        catch (e) { console.error('[group-allowlist] deny-on-error:', e && e.message); continue; }
      }
      if (jid && jid.endsWith('@g.us') && !groupOwner.canRead(sock, jid)) continue;
      // Diagnostic vue unique : résumé compact des réponses PDO du téléphone
      // (réexpédition placeholder / synchronisation d'historique à la demande).
      try {
        const mm = (m && m.message) || {};
        const pm = mm.protocolMessage;
        if (pm && pm.peerDataOperationRequestResponseMessage) {
          const resp = pm.peerDataOperationRequestResponseMessage;
          const results = Array.isArray(resp.peerDataOperationResult) ? resp.peerDataOperationResult : [];
          const parts = results.map(function (r) {
            const pr = r && r.placeholderMessageResendResponse;
            const hd = r && r.historySyncOnDemandRequestResponse;
            const bytes = pr && pr.webMessageInfoBytes
              ? (pr.webMessageInfoBytes.length || pr.webMessageInfoBytes.byteLength || 0) : 0;
            return 'bytes=' + bytes + ' hist=' + (hd ? Object.keys(hd).join('/') : '-');
          });
          console.log('[VV-DEBUG] PDO-REPONSE stanza=' + (resp.stanzaId || '-') +
            ' resultats=' + results.length + ' ' + parts.join(' | ').slice(0, 500));
        }
        if (pm && pm.historySyncNotification) {
          const hn = pm.historySyncNotification;
          console.log('[VV-DEBUG] HISTORY-NOTIF type=' + hn.syncType + ' progression=' + hn.progress +
            ' session=' + (hn.peerDataRequestSessionId || '-'));
        }
      } catch (e) {}

      cacheMessage(m);
      if (type === 'notify') {
        // PROTECTIONS : c'était le maillon manquant. Sans cet appel, les réglages
        // antisticker/antilink/antibadword/etc. n'étaient jamais évalués.
        try {
          await handleProtection(sock, m);
        } catch (err) {
          console.error('[PROTECTION ERROR]', err && err.message);
        }
      }
      try {
        await captureViewOnce(sock, m);
      } catch (err) {
        console.error('[VV-CAPTURE ERROR]', err && err.message);
      }
      // Le renvoi auto ne concerne que les vues uniques reçues des autres :
      // nos propres envois (ex. .toviewonce) ne doivent jamais être renvoyés.
      if (!m.key || !m.key.fromMe) {
        try { await handleAutoViewOnce(sock, m); } catch (err) { console.error('[AUTO-VV ERROR]', err && err.message); }
      }
    }
  });

  // Historique synchronisé à la connexion : capturer aussi les vues uniques
  // qui y figurent (descripteur + essai de téléchargement immédiats).
  sock.ev.on('messaging-history.set', async (payload) => {
    try {
      const msgs = (payload && Array.isArray(payload.messages)) ? payload.messages : [];
      let count = 0;
      for (const m of msgs) {
        if (count >= 100) break;
        if (!m || !m.key) continue;
        if (!isViewOnceMessage(m)) continue;
        const jid = m.key.remoteJid;
        if (jid && jid.endsWith('@g.us')) {
          try { if (!groupAllowlist.isGroupAuthorized(sessionName, jid)) continue; } catch (e) { continue; }
        }
        cacheMessage(m);
        try { await captureViewOnce(sock, m); } catch (err) { console.error('[VV-HISTORY ERROR]', err && err.message); }
        count++;
      }
      if (count) console.log('[VV-HISTORY] ' + count + ' vue(s) unique(s) traitée(s) depuis l\'historique.');
    } catch (e) {
      console.error('[VV-HISTORY ERROR]', e && e.message);
    }
  });

  sock.ev.on('messages.update', async (updates) => {
    try {
      const allowed = (updates || []).filter((u) => {
        const jid = u && u.key && u.key.remoteJid;
        if (jid && jid.endsWith('@g.us')) {
          try { if (!groupAllowlist.isGroupAuthorized(sessionName, jid)) return false; }
          catch (e) { return false; }
        }
        return !jid || !jid.endsWith('@g.us') || groupOwner.canRead(sock, jid);
      });
      if (!allowed.length) return;
      await handleAntiDelete(sock, allowed);
      // Réponses de réexpédition placeholder (PDO) / contenus restaurés :
      // repasser par la capture vue unique avec le contenu éventuel.
      for (const u of allowed) {
        try {
          const upd = u && u.update;
          if (u && u.key && upd && (upd.message || upd.isViewOnce)) {
            await captureViewOnce(sock, { key: u.key, message: upd.message || {}, messageTimestamp: u.messageTimestamp, pushName: u.pushName });
          }
        } catch (e) {
          console.error('[VV-UPDATE ERROR]', e && e.message);
        }
      }
    } catch (err) {
      console.error('[ANTIDELETE ERROR]', err.message);
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      try {
        const jid = m.key && m.key.remoteJid;
        if (jid && jid.endsWith('@g.us')) {
          try { if (!groupAllowlist.isGroupAuthorized(sessionName, jid)) continue; }
          catch (e) { console.error('[group-allowlist] deny-on-error:', e && e.message); continue; }
        }
        if (jid && jid.endsWith('@g.us') && !groupOwner.canRead(sock, jid)) continue;
        try { rememberMessage(m); } catch (e) {}

        if (db.getSetting('autoread', false) && m.key && m.key.remoteJid && m.key.remoteJid !== 'status@broadcast') {
          try { await sock.readMessages([m.key]); } catch (e) {}
        }
        if (db.getSetting('autotyping', false) && m.key && m.key.remoteJid && m.key.remoteJid !== 'status@broadcast') {
          try { await sock.sendPresenceUpdate('composing', m.key.remoteJid); } catch (e) {}
        }
        if (db.getSetting('autorecording', false) && m.key && m.key.remoteJid && m.key.remoteJid !== 'status@broadcast') {
          try { await sock.sendPresenceUpdate('recording', m.key.remoteJid); } catch (e) {}
        }

        // Statuts WhatsApp : lecture (voir) + reaction (like) automatiques.
        // Ce bloc etait present dans le bot PC mais absent de l'APK.
        if (m.key && m.key.remoteJid === 'status@broadcast') {
          try {
            const autostatus = require('./src/lib/autostatus');
            const as = autostatus.load();

            if (as.view) {
              try { await sock.readMessages([m.key]); } catch (e) {}
            }

            // resolveReaction refuse toujours le coeur vert 💚.
            const reaction = autostatus.reactionForStatus(as);

            if (reaction && m.key.id && !reactedStatuses.has(m.key.id)) {
              reactedStatuses.add(m.key.id);
              if (reactedStatuses.size > 500) {
                reactedStatuses.delete(reactedStatuses.values().next().value);
              }

              const jidList = m.key.participant ? [m.key.participant] : undefined;
              try {
                await sock.sendMessage(
                  'status@broadcast',
                  { react: { text: reaction, key: m.key } },
                  jidList ? { statusJidList: jidList } : undefined
                );
              } catch (e) {}
            }
          } catch (e) {}
        }
      } catch (e) {}
      try {
        await handleMessage(sock, m);
      } catch (err) {
        console.error(`[${sessionName}] Erreur commande :`, err.message);
      }
      // Assistant Jarvis : mot d'éveil « jarvis, … » et messages vocaux.
      // Chargé paresseusement : aucun impact si l'assistant n'est pas utilisé.
      try {
        const jarvis = require('./modules/jarvis');
        if (jarvis && typeof jarvis.handleIncoming === 'function') {
          await jarvis.handleIncoming({ sock, msg: m, sessionId: sessionName });
        }
      } catch (err) {
        console.error(`[${sessionName}] Jarvis :`, err.message);
      }
    }
  });

  sock.ev.on('group-participants.update', async (update) => {
    try {
      const gid = update && (update.id || update.jid);
      if (gid && gid.endsWith('@g.us')) {
        try { if (!groupAllowlist.isGroupAuthorized(sessionName, gid)) return; }
        catch (e) { return; }
      }
      await handleGroupEvent(sock, update);
    } catch (err) {
      console.error('[GROUP EVENT ERROR]', err.message);
    }
  });

  // Phase 20: keep allowlist in sync with WhatsApp group changes
  sock.ev.on('groups.upsert', async () => {
    try { await groupAllowlist.syncSessionGroups(sessionName, sock); } catch (e) {}
  });
  sock.ev.on('groups.update', async () => {
    try { await groupAllowlist.syncSessionGroups(sessionName, sock); } catch (e) {}
  });

  return sock;
}

// Expose startSession pour le runtime mobile
globalThis.__DJOUSSE_START_SESSION__ = startSession;
globalThis.__DJOUSSE_ACTIVE_SOCKETS__ = activeSockets;

/** Coupe une session et supprime son dossier local (demande depuis l'interface). */
function stopSession(sessionName) {
  const name = String(sessionName || '').replace(/\D/g, '');
  if (!/^\d{6,15}$/.test(name)) return false;
  stopEpoch.set(name, (stopEpoch.get(name) || 0) + 1);
  reconnectAttempts.delete(name);
  const sock = activeSockets.get(name);
  if (sock) {
    sock.__stoppedByUser = true;
    activeSockets.delete(name);
    try { sock.end(undefined); } catch (e) {}
  }
  try { fs.rmSync(path.join(SESSIONS_DIR, name), { recursive: true, force: true }); } catch (e) {}
  return true;
}
globalThis.__DJOUSSE_STOP_SESSION__ = stopSession;

/** Met en pause toutes les sessions actives SANS supprimer les identifiants WhatsApp. */
function pauseAllSessions() {
  let stopped = 0;
  for (const [name, sock] of activeSockets.entries()) {
    stopEpoch.set(name, (stopEpoch.get(name) || 0) + 1);
    reconnectAttempts.delete(name);
    if (sock) {
      sock.__stoppedByUser = true;
      try { sock.end(undefined); } catch (e) {}
      stopped++;
    }
  }
  activeSockets.clear();
  if (process.env.MOBILE === '1' && globalThis.__DJOUSSE_MOBILE__) {
    globalThis.__DJOUSSE_MOBILE__.setPausedState();
  }
  return stopped;
}
globalThis.__DJOUSSE_PAUSE_ALL__ = pauseAllSessions;

/** Relance les sessions sauvegardees sur disque. */
async function resumeAllSessions() {
  const restored = await restoreSessions();
  if (process.env.MOBILE === '1' && globalThis.__DJOUSSE_MOBILE__) {
    globalThis.__DJOUSSE_MOBILE__.setStatus(restored.length ? 'connecting' : 'needs_pairing');
  }
  return restored;
}
globalThis.__DJOUSSE_RESTORE_SESSIONS__ = resumeAllSessions;

async function restoreSessions() {
  let entries = [];
  try {
    entries = fs.readdirSync(SESSIONS_DIR, { withFileTypes: true });
  } catch {
    return [];
  }

  const names = entries
    .filter((e) => e.isDirectory() && /^\d{6,15}$/.test(e.name))
    .map((e) => e.name);

  const started = [];

  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const creds = path.join(SESSIONS_DIR, name, 'creds.json');
    const credsBak = path.join(SESSIONS_DIR, name, 'creds.json.bak');
    if (!fs.existsSync(creds) && !fs.existsSync(credsBak)) continue;

    try {
      console.log(style.renderInfo([`Restauration automatique de la session ${name}...`]));
      const sock = await startSession(name);
      started.push(name);
    } catch (err) {
      console.error(`[auto] ${name} :`, err.message);
    }

    if (i < names.length - 1) {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  return started;
}

function startPairingServer() {
  if (process.env.MOBILE === '1') return null;
  const host = process.env.PAIRING_HOST || '127.0.0.1';
  const port = Number(process.env.PAIRING_PORT || 3001);
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  });
  server.listen(port, host);
  return server;
}

async function startBot() {
  acquireInstanceLock();
  await installLogger({ dir: path.join(paths.storage, 'logs'), keepDays: 14 });
  try { setConnectedOwners([]); } catch (_) {}

  cmdHandler.loadCommands();

  supervisor.initSupervisor({
    getSessions: () => [...activeSockets.entries()].map(([id, sock]) => ({ id, sock })),
    getServerAdmins: () => [
      config.ownerNumber,
      db.getSetting('ownerNumber'),
      db.getSetting('botNumber'),
      getOwnerNumber(config)
    ]
  });

  groupOwner.setRuntime({
    isAlive: (id) => {
      const target = normalizeJid(id);
      if (!target) return false;
      for (const [name, s] of activeSockets) {
        if (name === id || name === target) return true;
        if (normalizeJid(s.user && s.user.id) === target) return true;
      }
      return false;
    },
    listActive: () => [...activeSockets.values()]
      .map((s) => normalizeJid(s.user && s.user.id))
      .filter(Boolean)
  });

  supervisor.installProcessGuards({
    onShutdown: async () => {
      for (const [, sock] of activeSockets) {
        try { sock.end(undefined); } catch (e) {}
      }
      await closeLogger();
    }
  });

  if (process.env.MOBILE !== '1') startPairingServer();

  const restored = config.autoStart ? await restoreSessions() : [];
  if (restored.length) {
    console.log(style.renderSuccess([`${restored.length} session(s) restauree(s) : ${restored.join(', ')}`]));
    if (process.env.MOBILE === '1' && globalThis.__DJOUSSE_MOBILE__) {
      globalThis.__DJOUSSE_MOBILE__.setStatus('connecting');
    }
  } else {
    console.log(style.renderInfo(['Aucune session existante a restaurer.']));
    if (process.env.MOBILE === '1' && globalThis.__DJOUSSE_MOBILE__) {
      globalThis.__DJOUSSE_MOBILE__.setStatus('needs_pairing');
    }
  }

  if (process.env.MOBILE === '1') {
    console.log('[mobile] Mode mobile actif. Bot prêt.');
    return;
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.setPrompt('📱 Numero | liste | quitter > ');
  rl.prompt();

  rl.on('line', async (line) => {
    const input = line.trim();
    if (!input) return rl.prompt();
    if (input.toLowerCase() === 'quitter') process.exit(0);
    const number = input.replace(/[^0-9]/g, '');
    if (number.length >= 8 && number.length <= 15) {
      await startSession(number);
    }
    rl.prompt();
  });
}

startBot().catch((err) => {
  console.log(style.renderError([`Fatal : ${err.message}`]));
  if (process.env.MOBILE !== '1') process.exit(1);
});
