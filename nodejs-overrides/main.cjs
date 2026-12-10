'use strict';
/* Point d'entree mobile (capacitor-nodejs / Node.js Mobile 18.20.4). */
process.env.MOBILE = '1';
process.env.NODE_ENV = 'production';

console.log('[mobile] ===== main.cjs demarre =====');
console.log('[mobile] process.version=' + process.version + ' platform=' + process.platform + ' arch=' + process.arch + ' pid=' + process.pid);
console.log('[mobile] __dirname=' + __dirname);
console.log('[mobile] cwd=' + process.cwd());
console.log('[mobile] DATADIR=' + (process.env.DATADIR || '(absent)'));

try {
  const dns = require('dns');
  if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
  console.log('[mobile] dns ipv4first active');
} catch (e) { console.log('[mobile] dns indisponible : ' + e.message); }

try { if (!globalThis.crypto) globalThis.crypto = require('crypto').webcrypto; } catch (e) { /* ignore */ }

/* Shim TextDecoder sans option fatal lorsque Node Mobile est compile sans ICU. */
var tdStatus = 'inconnu';
(function patchTextDecoder() {
  if (typeof TextDecoder !== 'function') { tdStatus = 'TextDecoder ABSENT'; return; }
  try {
    new TextDecoder('utf-8', { fatal: true });
    tdStatus = 'fatal supporte (ICU present)';
  } catch (e) {
    const Orig = TextDecoder;
    function Patched(label, options) {
      if (options && options.fatal) {
        options = Object.assign({}, options);
        delete options.fatal;
      }
      return new Orig(label, options);
    }
    Patched.prototype = Orig.prototype;
    globalThis.TextDecoder = Patched;
    tdStatus = 'shim applique (' + (e && e.code) + ')';
  }
})();

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const rawLog = console.log.bind(console);
let channel;
let realBridge = false;
let bridgeApi = null;
try {
  bridgeApi = require('bridge');
  channel = bridgeApi.channel;
  realBridge = true;
  console.log('[mobile] bridge natif charge (channel=' + (channel ? 'ok' : 'ABSENT') + ', getDataPath=' + (typeof bridgeApi.getDataPath) + ')');
} catch (e) {
  console.log('[mobile] ATTENTION bridge indisponible (' + ((e && e.message) || e) + ') : mode test PC');
  channel = {
    send: function (ev, p) { if (ev !== 'bot:log') rawLog('[bridge->UI] ' + ev + ' ' + JSON.stringify(p)); },
    on: function () {},
    addListener: function () {}
  };
}

function redactPayload(ev, payload) {
  if (!payload || typeof payload !== 'object') return payload;
  if (ev === 'pair:code' && payload.code) {
    return Object.assign({}, payload, { code: '****-****' });
  }
  if (ev === 'pair:qr' && payload.qr) {
    return Object.assign({}, payload, { qr: '[QR:' + String(payload.qr).length + 'c]' });
  }
  return payload;
}

const rawSend = channel.send.bind(channel);
channel.send = function (ev, payload) {
  try {
    if (ev !== 'bot:log' && ev !== 'bot:logs') {
      const shown = redactPayload(ev, payload);
      console.log('[mobile] ->UI ' + ev + ' ' + JSON.stringify(shown).slice(0, 260));
    }
  } catch (e) { /* ignore */ }
  return rawSend(ev, payload);
};

const runtime = require('./mobile-runtime.cjs');
const i18n = require('./src/lib/i18n');
runtime.init(channel);

// ---- Dossier de donnees prive (persiste aux mises a jour) ----
let bridgeData = null;
try { if (bridgeApi && typeof bridgeApi.getDataPath === 'function') bridgeData = bridgeApi.getDataPath(); } catch (e) {
  console.log('[mobile] getDataPath indisponible : ' + e.message);
}
const DATA = process.env.BOT_DATA_DIR ||
  (bridgeData ? path.join(bridgeData, 'djousse') :
    (process.env.DATADIR ? path.join(process.env.DATADIR, 'djousse') : path.join(__dirname, '..', '..', 'test-data')));

process.env.BOT_DATA_DIR = DATA;
console.log('[mobile] DATA=' + DATA);

['', 'storage', 'storage/sessions', 'storage/database', 'storage/backups', 'storage/logs', 'storage/downloads', 'tmp', 'vv', 'antidelete'].forEach(function (d) {
  try { fs.mkdirSync(path.join(DATA, d), { recursive: true }); } catch (e) { /* ignore */ }
});

const compatPaths = require('./src/compat/paths');
const compatPathInfo = compatPaths.init(DATA);
const compatGlobals = require('./src/compat/globals');
const compatGlobalInfo = compatGlobals.install();
console.log('[mobile] compat paths : ' + JSON.stringify(compatPathInfo));
console.log('[mobile] compat globals : ' + JSON.stringify(compatGlobalInfo));

function safeRm(p) {
  try {
    if (typeof fs.rmSync === 'function') fs.rmSync(p, { force: true });
    else if (fs.existsSync(p)) { if (fs.lstatSync(p).isDirectory()) fs.rmdirSync(p); else fs.unlinkSync(p); }
  } catch (e) { /* ignore */ }
}
function safeRmDir(p) {
  try {
    if (typeof fs.rmSync === 'function') fs.rmSync(p, { recursive: true, force: true });
    else if (fs.existsSync(p)) fs.rmdirSync(p, { recursive: true });
  } catch (e) { /* ignore */ }
}
safeRm(path.join(DATA, 'storage', 'bot.lock'));
safeRm(path.join(DATA, 'bot.lock'));

function ensureSecret() {
  const f = path.join(DATA, '.secret');
  try { return fs.readFileSync(f, 'utf8').trim(); }
  catch (e) {
    const s = crypto.randomBytes(32).toString('hex');
    try { fs.writeFileSync(f, s, { mode: 0o600 }); } catch (e2) { /* ignore */ }
    return s;
  }
}

process.env.MOBILE_SECRET = ensureSecret();
try {
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'mobile.config.json'), 'utf8'));
  Object.keys(cfg).forEach(function (k) { if (process.env[k] === undefined) process.env[k] = String(cfg[k]); });
} catch (e) { /* pas de config */ }

// ---- Masquage des secrets dans les journaux ----
function sanitizeLogText(str) {
  return String(str)
    .replace(/(MOBILE_SECRET|SESSION_BACKUP_KEY|GEMINI_API_KEY|OPENAI_API_KEY|GROQ_API_KEY|OPENROUTER_API_KEY)\s*=\s*\S+/gi, '$1=***')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1***');
}

// ---- Logs : memoire (400 lignes) + fichier (2 Mo max) + interface ----
const logs = [];
const LOG_FILE = path.join(DATA, 'storage', 'logs', 'mobile.log');
let inLog = false;
function fmt(a) {
  if (typeof a === 'string') return a;
  try { return a instanceof Error ? (a.stack || a.message) : JSON.stringify(a); } catch (e) { return String(a); }
}
['log', 'info', 'warn', 'error'].forEach(function (lvl) {
  const orig = console[lvl].bind(console);
  console[lvl] = function () {
    const args = Array.prototype.slice.call(arguments);
    if (!inLog) {
      inLog = true;
      try {
        const line = '[' + new Date().toISOString().slice(11, 19) + '] ' + sanitizeLogText(args.map(fmt).join(' '));
        logs.push(line); if (logs.length > 400) logs.shift();
        try { rawSend('bot:log', { line: line }); } catch (e) { /* ignore */ }
        try {
          if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 2097152) fs.writeFileSync(LOG_FILE, '');
          fs.appendFileSync(LOG_FILE, line + '\n');
        } catch (e) { /* ignore */ }
      } catch (e) { /* ignore */ }
      inLog = false;
    }
    orig.apply(null, args);
  };
});

// ---- Historique d'evenements importants ----
const recentEvents = [];
function pushEvent(type, level, title, detail, meta) {
  const entry = {
    id: 'ev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    ts: Date.now(),
    type: String(type || 'system'),
    level: String(level || 'info'), // info | ok | warn | err
    title: String(title || ''),
    detail: String(detail || ''),
    meta: meta || null
  };
  recentEvents.unshift(entry);
  if (recentEvents.length > 60) recentEvents.length = 60;
  try { rawSend('bot:event', entry); } catch (_) {}
  return entry;
}

pushEvent('engine', 'info', 'Démarrage du moteur Node.js', 'Runtime ' + process.version + ' initialisé.');
console.log('[mobile] TextDecoder : ' + tdStatus + ' ; Intl=' + (typeof Intl));

process.on('uncaughtException', function (e) {
  const msg = (e && e.message) || String(e);
  console.error('[uncaughtException]', (e && e.stack) || e);
  pushEvent('error', 'err', 'Erreur non gérée', msg);
});
process.on('unhandledRejection', function (e) {
  const msg = (e && e.message) || String(e);
  console.error('[unhandledRejection]', (e && e.stack) || e);
  pushEvent('error', 'warn', 'Promesse rejetée', msg);
});
process.on('exit', function (code) { console.error('[mobile] process.exit reel, code=' + code); });
process.exit = function (code) {
  const where = String(new Error().stack || '').split('\n').slice(2, 6).map(function (l) { return l.trim(); }).join(' | ');
  console.error('[mobile] process.exit(' + code + ') bloque. Appelant : ' + where);
  if (runtime.snapshot().connection !== 'open') runtime.setStatus('stopped', { code: code });
};

// Garde le event loop en vie meme sans socket.
setInterval(function () { /* keepalive */ }, 2147483647);

// ---- References paresseuses ----
let engineReady = false;
let engineBootError = null;
let groupAllowlist = null;
let db = null;
let cmdHandler = null;
let handlerMod = null;
let sessionMode = null;

function lazyRefs() {
  if (!groupAllowlist) try { groupAllowlist = require('./src/lib/group-allowlist'); } catch (e) { console.error('[mobile] groupAllowlist:', e.message); }
  if (!db) try { db = require('./src/lib/database'); } catch (e) { console.error('[mobile] db:', e.message); }
  if (!cmdHandler) try { cmdHandler = require('./src/handlers/command-handler'); } catch (e) { console.error('[mobile] cmdHandler:', e.message); }
  if (!handlerMod) try { handlerMod = require('./src/handlers/handler'); } catch (e) { console.error('[mobile] handlerMod:', e.message); }
  if (!sessionMode) try { sessionMode = require('./src/lib/session-mode'); } catch (e) { console.error('[mobile] sessionMode:', e.message); }
}

function currentSessionId() {
  const s = runtime.snapshot();
  return String(s.number || '').replace(/\D/g, '') || null;
}

function getActiveSock(preferredSid) {
  try {
    const sid = String(preferredSid || currentSessionId() || '').replace(/\D/g, '');
    const sessions = runtime.getSessions ? runtime.getSessions() : [];
    const entry = sessions.find(function (s) {
      return (String(s.key) === sid || String(s.number) === sid) && s.sock;
    }) || sessions.find(function (s) { return !!s.sock; });
    if (entry && entry.sock) return { sock: entry.sock, entry: entry, sid: entry.key || sid };
    if (globalThis.__DJOUSSE_ACTIVE_SOCKETS__) {
      for (const pair of globalThis.__DJOUSSE_ACTIVE_SOCKETS__.entries()) {
        if (pair[1]) return { sock: pair[1], entry: null, sid: pair[0] };
      }
    }
  } catch (_) {}
  return { sock: null, entry: null, sid: preferredSid || currentSessionId() || 'default' };
}

function isConnClosedErr(e) {
  const m = String((e && e.message) || e || '');
  return /connection closed|connection.*closed|not connected|socket.*closed/i.test(m);
}
function sockIsLive(active) {
  if (!active || !active.sock) return false;
  try {
    const snap = runtime.snapshot();
    if (snap && snap.connection && snap.connection !== 'open') return false;
  } catch (_) {}
  try { if (active.sock.ws && active.sock.ws.readyState !== undefined && active.sock.ws.readyState !== 1) return false; } catch (_) {}
  return true;
}
function friendlyConnError(e, fallback) {
  if (isConnClosedErr(e)) return 'WhatsApp n’est pas connecté. Touchez « Démarrer » sur l’écran d’accueil, attendez la connexion, puis réessayez.';
  const m = String((e && e.message) || e || '');
  if (/rate-overlimit|rate over limit|too many requests|\b429\b/i.test(m)) return 'WhatsApp limite temporairement les requêtes. Patientez une minute puis réessayez.';
  if (/ECONNREFUSED|ETIMEDOUT|ENOTFOUND|network|socket hang up/i.test(m)) return 'Réseau indisponible. Vérifiez votre connexion Internet puis réessayez.';
  return m || fallback || 'Erreur moteur.';
}

function dirSizeStats(dirPath) {
  let bytes = 0;
  let files = 0;
  function walk(d) {
    if (!fs.existsSync(d)) return;
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (_) { return; }
    for (const e of entries) {
      const p = path.join(d, e.name);
      try {
        if (e.isDirectory()) walk(p);
        else { bytes += fs.statSync(p).size || 0; files++; }
      } catch (_) {}
    }
  }
  walk(dirPath);
  return { bytes: bytes, files: files };
}

function buildStatsPayload() {
  lazyRefs();
  const snap = runtime.snapshot();
  const sid = currentSessionId();
  let groups = { total: 0, authorized: 0, ignored: 0 };
  if (sid && groupAllowlist) {
    try { groups = groupAllowlist.summary(sid); } catch (_) {}
  }
  const commandsTotal = (cmdHandler && cmdHandler.commands) ? cmdHandler.commands.size : 0;
  const ownerList = readOwnerSettings();
  const automationsActive = ownerList.filter(function (x) { return x.enabled; }).length;
  const botMode = sessionMode ? sessionMode.getMode(sid || '') : 'public';
  return {
    engineReady: engineReady,
    engineBootError: engineBootError,
    lang: i18n.getLang(),
    status: snap.status,
    connection: snap.connection,
    number: snap.number,
    botMode: botMode,
    uptimeMs: process.uptime() * 1000,
    sessions: runtime.sessionCount ? runtime.sessionCount() : 0,
    commandsTotal: commandsTotal,
    automationsActive: automationsActive,
    groups: groups,
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch
  };
}

// ---- Messages venant de l'interface ----
function on(ev, fn) {
  const reg = channel.on || channel.addListener;
  if (typeof reg === 'function') {
    reg.call(channel, ev, fn);
  } else {
    console.error('[mobile] impossible d ecouter ' + ev + ' : channel.on absent');
  }
}

on('bot:hello', function () {
  rawSend('node:ready', { node: process.version, data: DATA, platform: process.platform, arch: process.arch, engineReady: engineReady });
  if (engineReady) {
    rawSend('bot:engineReady', { commandsTotal: (cmdHandler && cmdHandler.commands) ? cmdHandler.commands.size : 0 });
  }
  runtime.emitStatus();
  runtime.emitSessions();
  rawSend('bot:stats', buildStatsPayload());
  rawSend('bot:logs', { lines: logs });
  rawSend('events:list', { events: recentEvents });
});

on('pair:request', function (p) {
  const num = (p && p.number) || (p && p.args && p.args[0] && p.args[0].number) || (typeof p === 'string' ? p : '');
  pushEvent('pairing', 'info', 'Demande de jumelage', 'Génération du code pour +' + String(num).replace(/\D/g, ''));
  runtime.requestPairing(num);
});

on('bot:status:get', function () {
  runtime.emitStatus();
});

on('bot:stats:get', function () {
  try { rawSend('bot:stats', buildStatsPayload()); }
  catch (e) { rawSend('bot:stats', { error: e.message }); }
});

on('bot:start', async function () {
  pushEvent('control', 'info', 'Démarrage du bot demandé', 'Restauration des sessions locales...');
  try {
    if (typeof globalThis.__DJOUSSE_RESTORE_SESSIONS__ !== 'function') {
      rawSend('bot:control:result', { ok: false, action: 'start', error: 'Moteur pas encore initialisé.' });
      return;
    }
    const restored = await globalThis.__DJOUSSE_RESTORE_SESSIONS__();
    rawSend('bot:control:result', {
      ok: true,
      action: 'start',
      restored: restored.length,
      message: restored.length ? (restored.length + ' session(s) relancée(s).') : 'Aucune session enregistrée : veuillez jumeler un numéro.'
    });
    rawSend('bot:stats', buildStatsPayload());
    pushEvent('control', restored.length ? 'ok' : 'warn', 'Démarrage du bot', restored.length ? (restored.length + ' session(s) lancée(s).') : 'Aucune session liée sur cet appareil.');
  } catch (e) {
    rawSend('bot:control:result', { ok: false, action: 'start', error: e.message });
    pushEvent('control', 'err', 'Échec du démarrage', e.message);
  }
});

on('bot:stop', function () {
  pushEvent('control', 'warn', 'Arrêt du bot demandé', 'Fermeture des connexions WhatsApp (sessions conservées).');
  try {
    let stopped = 0;
    if (typeof globalThis.__DJOUSSE_PAUSE_ALL__ === 'function') {
      stopped = globalThis.__DJOUSSE_PAUSE_ALL__();
    } else {
      runtime.setStatus('stopped');
    }
    rawSend('bot:control:result', {
      ok: true,
      action: 'stop',
      stopped: stopped,
      message: 'Bot mis en pause (' + stopped + ' connexion(s) fermée(s), sessions préservées).'
    });
    rawSend('bot:stats', buildStatsPayload());
  } catch (e) {
    rawSend('bot:control:result', { ok: false, action: 'stop', error: e.message });
  }
});

on('bot:restart', async function () {
  pushEvent('control', 'info', 'Redémarrage du bot demandé', 'Reconnexion propre des sessions...');
  try {
    if (typeof globalThis.__DJOUSSE_PAUSE_ALL__ === 'function') {
      globalThis.__DJOUSSE_PAUSE_ALL__();
    }
    await new Promise(function (r) { setTimeout(r, 800); });
    if (typeof globalThis.__DJOUSSE_RESTORE_SESSIONS__ === 'function') {
      const restored = await globalThis.__DJOUSSE_RESTORE_SESSIONS__();
      rawSend('bot:control:result', {
        ok: true,
        action: 'restart',
        restored: restored.length,
        message: restored.length ? ('Bot redémarré (' + restored.length + ' session(s)).') : 'Moteur prêt (aucune session enregistrée).'
      });
    } else {
      rawSend('bot:control:result', { ok: false, action: 'restart', error: 'Fonction de restauration indisponible.' });
    }
    rawSend('bot:stats', buildStatsPayload());
  } catch (e) {
    rawSend('bot:control:result', { ok: false, action: 'restart', error: e.message });
    pushEvent('control', 'err', 'Échec du redémarrage', e.message);
  }
});

on('bot:mode:set', function (p) {
  lazyRefs();
  const mode = String((p && p.mode) || '').toLowerCase().trim();
  const sid = currentSessionId() || '';
  if (!sessionMode || (mode !== 'public' && mode !== 'self')) {
    rawSend('bot:mode:result', { ok: false, error: 'Mode invalide (public ou self).' });
    return;
  }
  try {
    sessionMode.setMode(sid, mode);
    pushEvent('config', 'info', 'Mode du bot modifié', 'Mode actif : ' + mode.toUpperCase());
    rawSend('bot:mode:result', { ok: true, mode: mode });
    rawSend('bot:stats', buildStatsPayload());
    rawSend('automations:list', buildAutomationsPayload());
  } catch (e) {
    rawSend('bot:mode:result', { ok: false, error: e.message });
  }
});

on('sessions:list', function () {
  runtime.emitSessions();
});

on('session:remove', function (p) {
  const num = String((p && p.number) || '').replace(/\D/g, '');
  if (!/^\d{6,15}$/.test(num)) {
    rawSend('pair:error', { message: 'Numéro de session invalide.' });
    return;
  }
  try {
    if (typeof globalThis.__DJOUSSE_STOP_SESSION__ === 'function') globalThis.__DJOUSSE_STOP_SESSION__(num);
    safeRmDir(path.join(DATA, 'storage', 'sessions', num));
    runtime.removeSession(num);
    pushEvent('pairing', 'warn', 'Session supprimée', '+' + num);
    rawSend('session:removed', { number: num });
    rawSend('bot:stats', buildStatsPayload());
  } catch (e) {
    rawSend('pair:error', { message: 'Suppression impossible : ' + e.message });
  }
});

on('session:reset', function () {
  try {
    if (typeof globalThis.__DJOUSSE_PAUSE_ALL__ === 'function') {
      globalThis.__DJOUSSE_PAUSE_ALL__();
    }
    ['sessions', 'auth_info_baileys', 'auth'].forEach(function (d) {
      safeRmDir(path.join(DATA, 'storage', d));
      safeRmDir(path.join(DATA, d));
    });
    fs.mkdirSync(path.join(DATA, 'storage', 'sessions'), { recursive: true });
    runtime.resetSessions();
    runtime.setStatus('needs_pairing');
    pushEvent('pairing', 'warn', 'Sessions réinitialisées', 'Toutes les sessions locales ont été supprimées.');
    rawSend('session:reset:done', {});
    rawSend('bot:stats', buildStatsPayload());
  } catch (e) {
    rawSend('pair:error', { message: 'Réinitialisation impossible : ' + e.message });
  }
});

on('bot:logs:get', function () {
  rawSend('bot:logs', { lines: logs });
});

on('events:get', function () {
  rawSend('events:list', { events: recentEvents });
});

// ---- Groupes ----
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise(function (_, reject) { setTimeout(function () { reject(new Error('timeout')); }, ms); })
  ]);
}

async function safeProfilePicture(sock, jid) {
  try {
    if (!sock || typeof sock.profilePictureUrl !== 'function') return null;
    return (await withTimeout(sock.profilePictureUrl(jid, 'image'), 8000)) || null;
  } catch (_) { return null; }
}

const avatarRefreshes = new Set();
function refreshGroupAvatars(sid, sock) {
  if (!sock || !groupAllowlist || avatarRefreshes.has(sid)) return;
  const stale = groupAllowlist.getGroups(sid).filter(function (g) {
    return !g.pictureCheckedAt || Date.now() - g.pictureCheckedAt > 24 * 3600 * 1000;
  });
  if (!stale.length) return;
  avatarRefreshes.add(sid);
  const queue = stale.slice();
  const pictures = {};
  const isOpen = function () { return !sock.ws || typeof sock.ws.isOpen !== 'boolean' || sock.ws.isOpen; };
  const worker = async function () {
    while (queue.length && isOpen()) {
      const g = queue.shift();
      pictures[g.jid] = await safeProfilePicture(sock, g.jid);
    }
  };
  Promise.all([worker(), worker(), worker(), worker()]).then(function () {
    if (groupAllowlist.setGroupPictures(sid, pictures)) {
      rawSend('groups:list', { sessionId: sid, groups: groupAllowlist.getGroups(sid), summary: groupAllowlist.summary(sid) });
    }
  }).catch(function () {}).then(function () { avatarRefreshes.delete(sid); });
}

on('groups:get', async function (p) {
  lazyRefs();
  const sid = String((p && p.sessionId) || currentSessionId() || 'default').replace(/\D/g, '') || 'default';
  if (!groupAllowlist) { rawSend('groups:list', { sessionId: sid, groups: [], error: 'Module indisponible' }); return; }
  try {
    const groups = groupAllowlist.getGroups(sid);
    rawSend('groups:list', { sessionId: sid, groups: groups, summary: groupAllowlist.summary(sid) });
    const active = getActiveSock(sid);
    if (sockIsLive(active)) refreshGroupAvatars(sid, active.sock);
  } catch (e) { rawSend('groups:list', { sessionId: sid, groups: [], error: e.message }); }
});

on('groups:sync', async function (p) {
  lazyRefs();
  const sid = String((p && p.sessionId) || currentSessionId() || 'default').replace(/\D/g, '') || 'default';
  if (!groupAllowlist) { rawSend('groups:list', { sessionId: sid, groups: [], error: 'Indisponible' }); return; }
  try {
    const active = getActiveSock(sid);
    if (!active.sock || !sockIsLive(active)) {
      const cached = groupAllowlist.getGroups(sid);
      rawSend('groups:list', { sessionId: sid, groups: cached, summary: groupAllowlist.summary(sid), synced: false, error: 'WhatsApp non connecté : affichage du cache local.' });
      return;
    }
    await groupAllowlist.syncSessionGroups(sid, active.sock);
    const groups = groupAllowlist.getGroups(sid);
    pushEvent('groups', 'ok', 'Groupes synchronisés', groups.length + ' groupe(s) récupéré(s).');
    rawSend('groups:list', { sessionId: sid, groups: groups, summary: groupAllowlist.summary(sid), synced: true });
    rawSend('bot:stats', buildStatsPayload());
    refreshGroupAvatars(sid, active.sock);
  } catch (e) {
    const cached = groupAllowlist.getGroups(sid);
    rawSend('groups:list', { sessionId: sid, groups: cached, summary: groupAllowlist.summary(sid), synced: false, error: friendlyConnError(e, 'Synchronisation impossible.') });
  }
});

on('groups:set', async function (p) {
  lazyRefs();
  const sid = String((p && p.sessionId) || currentSessionId() || 'default').replace(/\D/g, '') || 'default';
  const jid = String((p && p.jid) || (p && p.groupJid) || '').trim();
  const enabled = !!(p && p.enabled);
  if (!jid || !groupAllowlist) { rawSend('groups:set:result', { ok: false, error: 'Paramètres invalides' }); return; }
  try {
    const r = groupAllowlist.setGroupAuthorized(sid, jid, enabled);
    rawSend('groups:set:result', Object.assign({}, r, { jid: jid, enabled: enabled }));
    const groups = groupAllowlist.getGroups(sid);
    rawSend('groups:list', { sessionId: sid, groups: groups, summary: groupAllowlist.summary(sid) });
    rawSend('bot:stats', buildStatsPayload());
    pushEvent('groups', 'info', enabled ? 'Groupe autorisé' : 'Groupe ignoré', jid);
  } catch (e) { rawSend('groups:set:result', { ok: false, error: e.message }); }
});

const PROTECTION_CATALOG = [
  { key: 'antilink', label: 'Anti-lien', desc: 'Bloque les liens non autorisés (whitelist configurable).' },
  { key: 'antispam', label: 'Anti-spam', desc: 'Détecte et sanctionne les messages répétés.' },
  { key: 'antiflood', label: 'Anti-flood', desc: 'Limite les rafales rapides de messages.' },
  { key: 'antimedia', label: 'Anti-média', desc: 'Bloque les images/vidéos non sollicitées.' },
  { key: 'antisticker', label: 'Anti-sticker', desc: 'Bloque les stickers dans le groupe.' },
  { key: 'antivoice', label: 'Anti-vocal', desc: 'Bloque les notes vocales.' },
  { key: 'antitag', label: 'Anti-tag', desc: 'Limite les mentions massives.' },
  { key: 'antivirtex', label: 'Anti-virtex', desc: 'Bloque les messages géants ou malveillants.' },
  { key: 'antibadword', label: 'Anti-mot interdit', desc: 'Filtre les insultes et mots interdits.' },
  { key: 'antipoll', label: 'Anti-sondage', desc: 'Bloque la création de sondages.' },
  { key: 'anticontact', label: 'Anti-contact', desc: 'Bloque le partage de fiches contact.' },
  { key: 'antiforward', label: 'Anti-transfert', desc: 'Bloque les messages transférés.' },
  { key: 'antistatus', label: 'Anti-statut', desc: 'Bloque les mentions de statut dans le groupe.' },
  { key: 'antibot', label: 'Anti-bot', desc: 'Bloque les messages générés par d’autres bots.' },
  { key: 'antidocument', label: 'Anti-document', desc: 'Bloque les documents PDF/DOCX.' },
  { key: 'antilive', label: 'Anti-live', desc: 'Bloque les partages de localisation en direct.' },
  { key: 'antidelete', label: 'Anti-suppression', desc: 'Restaure les messages supprimés par les membres (les suppressions d\'admins ne sont jamais restaurées).' }
];

const MAXIMAL_KEYS = ['antilink', 'antispam', 'antiflood', 'antivirtex', 'antibadword', 'antitag', 'antiforward', 'antibot'];
const STANDARD_KEYS = ['antilink', 'antispam', 'antiflood', 'antivirtex'];

function computeProtectionProfile(jid) {
  lazyRefs();
  if (!db) return 'custom';
  const settings = db.getSetting('protection_' + jid, {}) || {};
  const enabledKeys = PROTECTION_CATALOG.filter(function (x) { return !!settings[x.key]; }).map(function (x) { return x.key; });
  const welcome = db.getSetting('welcome_' + jid, true) !== false;
  const goodbye = db.getSetting('goodbye_' + jid, true) !== false;
  const sameSet = function (a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) !== -1; }); };
  if (welcome && goodbye && sameSet(enabledKeys, MAXIMAL_KEYS)) return 'maximal';
  if (welcome && goodbye && sameSet(enabledKeys, STANDARD_KEYS)) return 'standard';
  if (enabledKeys.length === 0) return 'minimal';
  return 'custom';
}

function buildProtectionsList(jid) {
  lazyRefs();
  const settings = db ? (db.getSetting('protection_' + jid, {}) || {}) : {};
  const list = PROTECTION_CATALOG.map(function (item) {
    let enabled;
    if (item.key === 'antidelete') {
      enabled = db ? db.getSetting('antidelete_' + jid, settings.antidelete !== false) !== false : true;
    } else {
      enabled = Boolean(settings[item.key]);
    }
    return Object.assign({}, item, { enabled: enabled });
  });
  list.unshift({
    key: 'goodbye',
    label: "Message d'au revoir",
    desc: 'Envoie un message lorsqu’un membre quitte ou est retiré.',
    enabled: db ? db.getSetting('goodbye_' + jid, true) !== false : true,
    groupOption: true
  });
  list.unshift({
    key: 'welcome',
    label: 'Message de bienvenue',
    desc: 'Envoie un message lorsqu’un nouveau membre rejoint.',
    enabled: db ? db.getSetting('welcome_' + jid, true) !== false : true,
    groupOption: true
  });
  return list;
}

const REACTION_CATALOG = [
  { action: 'trash', label: 'Supprimer', emojiKey: 'delete_emoji', defEmoji: '🗑️' },
  { action: 'pin', label: 'Épingler', emojiKey: 'pin_emoji', defEmoji: '📌' },
  { action: 'save', label: 'Enregistrer', emojiKey: 'save_emoji', defEmoji: '⭐' },
  { action: 'warn', label: 'Avertir', emojiKey: 'warn_emoji', defEmoji: '⚠️' },
  { action: 'pardon', label: 'Pardonner', emojiKey: 'pardon_emoji', defEmoji: '❤️' },
  { action: 'lock', label: 'Verrouiller', emojiKey: 'lock_emoji', defEmoji: '🔒' },
  { action: 'unlock', label: 'Déverrouiller', emojiKey: 'unlock_emoji', defEmoji: '🔓' },
  { action: 'remind', label: 'Rappeler', emojiKey: 'remind_emoji', defEmoji: '⏰' },
  { action: 'link', label: 'Lien du groupe', emojiKey: 'link_emoji', defEmoji: '🔗' },
  { action: 'kick', label: 'Exclure (double appui)', emojiKey: 'kick_emoji', defEmoji: '🚫' },
];

function buildReactionsList(jid) {
  lazyRefs();
  return REACTION_CATALOG.map(function (item) {
    return {
      action: item.action,
      label: item.label,
      emoji: db ? (db.getSetting(item.emojiKey + '_' + jid, item.defEmoji) || item.defEmoji) : item.defEmoji,
      enabled: db ? db.getSetting('react_' + item.action + '_' + jid, true) !== false : true,
    };
  });
}

on('groups:detail', async function (p) {
  lazyRefs();
  const sid = String((p && p.sessionId) || currentSessionId() || 'default').replace(/\D/g, '') || 'default';
  const jid = String((p && p.jid) || '').trim();
  if (!jid) { rawSend('groups:detail:data', { ok: false, error: 'JID groupe manquant.' }); return; }

  try {
    const cachedList = groupAllowlist ? groupAllowlist.getGroups(sid) : [];
    const cached = cachedList.find(function (g) { return g.jid === jid; }) || { jid: jid, subject: jid, enabled: false };
    const active = getActiveSock(sid);
    let liveMeta = null;
    if (active.sock && sockIsLive(active) && typeof active.sock.groupMetadata === 'function') {
      try { liveMeta = await active.sock.groupMetadata(jid); } catch (_) { liveMeta = null; }
    }

    const botIds = active.sock
      ? [active.sock.user && active.sock.user.id, active.sock.user && active.sock.user.lid]
        .filter(Boolean)
        .map(function (x) { return String(x).split('@')[0].split(':')[0]; })
      : [];

    let participants = [];
    let admins = [];
    let botIsAdmin = !!cached.botIsAdmin;
    if (liveMeta && Array.isArray(liveMeta.participants)) {
      participants = liveMeta.participants.map(function (pt) {
        const num = String(pt.id || pt.phoneNumber || '').split('@')[0].split(':')[0];
        return {
          id: pt.id,
          number: num,
          admin: pt.admin || null
        };
      });
      admins = participants.filter(function (pt) { return pt.admin === 'admin' || pt.admin === 'superadmin'; });
      botIsAdmin = botIds.length > 0 && admins.some(function (a) {
        const aid = String(a.id || '').split('@')[0].split(':')[0];
        return botIds.indexOf(aid) !== -1;
      });
    }

    let modenuitCfg = null;
    try {
      const mn = require('./src/groupe/modenuit')._cfgs();
      if (mn && mn[jid]) modenuitCfg = mn[jid];
    } catch (_) {}

    const groupEvents = recentEvents.filter(function (ev) {
      return (ev.detail && ev.detail.indexOf(jid) !== -1) || (ev.meta && ev.meta.jid === jid);
    }).slice(0, 12);

    rawSend('groups:detail:data', {
      ok: true,
      jid: jid,
      sessionId: sid,
      live: !!liveMeta,
      connected: !!active.sock,
      subject: (liveMeta && liveMeta.subject) || cached.subject || 'Groupe',
      desc: (liveMeta && liveMeta.desc) || cached.desc || '',
      owner: (liveMeta && liveMeta.owner) || cached.owner || null,
      creation: (liveMeta && liveMeta.creation) || cached.creation || 0,
      announce: liveMeta ? Boolean(liveMeta.announce) : Boolean(cached.announce),
      restrict: liveMeta ? Boolean(liveMeta.restrict) : Boolean(cached.restrict),
      ephemeralDuration: liveMeta ? Number(liveMeta.ephemeralDuration || 0) : Number(cached.ephemeralDuration || 0),
      isCommunity: liveMeta ? Boolean(liveMeta.isCommunity) : Boolean(cached.isCommunity),
      linkedParent: (liveMeta && liveMeta.linkedParent) || cached.linkedParent || null,
      enabled: Boolean(cached.enabled),
      participantCount: participants.length || Number(cached.participantCount || 0),
      adminCount: admins.length || Number(cached.adminCount || 0),
      admins: admins.slice(0, 25),
      botIsAdmin: botIsAdmin,
      protections: buildProtectionsList(jid),
      reactions: buildReactionsList(jid),
      words: db ? (db.getSetting('badwords_' + jid, []) || []) : [],
      blacklist: db ? (db.getSetting('blacklist_' + jid, []) || []) : [],
      warns: db ? Object.entries(db.getSetting('warns_' + jid, {}) || {}).map(function (e) { return { user: e[0], count: e[1] }; }).sort(function (a, b) { return b.count - a.count; }) : [],
      warnlimit: db ? Number(db.getSetting('warnlimit_' + jid, 3) || 3) : 3,
      profile: computeProtectionProfile(jid),
      modenuit: modenuitCfg,
      events: groupEvents
    });
  } catch (e) {
    rawSend('groups:detail:data', { ok: false, jid: jid, error: friendlyConnError(e, 'Détails indisponibles.') });
  }
});

on('groups:profile:apply', function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const profile = String((p && p.profile) || '').trim().toLowerCase();
  if (!jid || !db || ['maximal', 'standard', 'minimal'].indexOf(profile) === -1) {
    rawSend('groups:profile:result', { ok: false, error: 'Paramètres ou profil invalide.' });
    return;
  }
  try {
    const next = {};
    const targetKeys = profile === 'maximal' ? MAXIMAL_KEYS : (profile === 'standard' ? STANDARD_KEYS : []);
    PROTECTION_CATALOG.forEach(function (item) {
      next[item.key] = targetKeys.indexOf(item.key) !== -1;
    });
    db.setSetting('protection_' + jid, next);
    db.setSetting('welcome_' + jid, true);
    db.setSetting('goodbye_' + jid, true);
    pushEvent('groups', 'ok', 'Profil appliqué (' + profile + ')', jid, { jid: jid });
    rawSend('groups:profile:result', { ok: true, jid: jid, profile: profile });
    rawSend('protections:list', { jid: jid, protections: buildProtectionsList(jid), profile: profile });
  } catch (e) {
    rawSend('groups:profile:result', { ok: false, error: e.message });
  }
});

on('groups:setting:set', async function (p) {
  const jid = String((p && p.jid) || '').trim();
  const setting = String((p && p.setting) || '').trim();
  const allowed = ['announcement', 'not_announcement', 'locked', 'unlocked'];
  if (!jid || allowed.indexOf(setting) === -1) {
    rawSend('groups:setting:result', { ok: false, error: 'Action de groupe invalide.' });
    return;
  }
  const active = getActiveSock(p && p.sessionId);
  if (!active.sock || !sockIsLive(active) || typeof active.sock.groupSettingUpdate !== 'function') {
    rawSend('groups:setting:result', { ok: false, error: 'WhatsApp n’est pas connecté. Touchez « Démarrer » sur l’écran d’accueil, attendez la connexion, puis réessayez.' });
    return;
  }
  try {
    await active.sock.groupSettingUpdate(jid, setting);
    pushEvent('groups', 'info', 'Paramètre groupe modifié', setting + ' sur ' + jid, { jid: jid });
    rawSend('groups:setting:result', { ok: true, jid: jid, setting: setting });
  } catch (e) {
    rawSend('groups:setting:result', { ok: false, error: isConnClosedErr(e) ? friendlyConnError(e) : 'Permission refusée ou erreur WhatsApp : ' + e.message });
  }
});

// ---- Communautes ----
on('communities:get', async function (p) {
  lazyRefs();
  const sid = String((p && p.sessionId) || currentSessionId() || 'default').replace(/\D/g, '') || 'default';
  const active = getActiveSock(sid);
  if (!active.sock || typeof active.sock.groupFetchAllParticipating !== 'function' || !sockIsLive(active)) {
    rawSend('communities:list', { connected: false, communities: [], error: null, offline: true });
    return;
  }
  try {
    let all = {};
    try { all = (await active.sock.groupFetchAllParticipating()) || {}; } catch (_) {}
    const entries = Object.entries(all || {});
    const communitiesMap = new Map();

    // Liste officielle des communautés auxquelles le compte participe.
    if (typeof active.sock.communityFetchAllParticipating === 'function') {
      try {
        const comms = (await active.sock.communityFetchAllParticipating()) || {};
        for (const cid of Object.keys(comms)) {
          const meta = comms[cid] || {};
          communitiesMap.set(cid, {
            jid: cid,
            subject: meta.subject || 'Communauté',
            desc: meta.desc || '',
            participantCount: (meta.participants && meta.participants.length) || meta.size || 0,
            linkedGroups: []
          });
        }
      } catch (_) {}
    }

    for (const pair of entries) {
      const jid = pair[0];
      const g = pair[1] || {};
      if (g.isCommunity || g.isCommunityAnnounce) {
        const parentJid = g.linkedParent || jid;
        if (!communitiesMap.has(parentJid)) {
          communitiesMap.set(parentJid, {
            jid: parentJid,
            subject: g.subject || 'Communauté',
            desc: g.desc || '',
            participantCount: (g.participants && g.participants.length) || g.size || 0,
            linkedGroups: [],
            announceJid: g.isCommunityAnnounce ? jid : null
          });
        } else if (g.isCommunity && g.subject) {
          const cur = communitiesMap.get(parentJid);
          cur.subject = g.subject;
        }
      }
    }

    for (const pair of entries) {
      const jid = pair[0];
      const g = pair[1] || {};
      if (g.linkedParent) {
        if (!communitiesMap.has(g.linkedParent)) {
          communitiesMap.set(g.linkedParent, {
            jid: g.linkedParent,
            subject: 'Communauté liée',
            desc: '',
            participantCount: 0,
            linkedGroups: []
          });
        }
        communitiesMap.get(g.linkedParent).linkedGroups.push({
          jid: jid,
          subject: g.subject || 'Sous-groupe',
          participantCount: (g.participants && g.participants.length) || g.size || 0,
          isAnnounce: Boolean(g.isCommunityAnnounce)
        });
      }
    }

    if (typeof active.sock.communityFetchLinkedGroups === 'function') {
      for (const comm of communitiesMap.values()) {
        if (comm.linkedGroups.length === 0) {
          try {
            const res = await active.sock.communityFetchLinkedGroups(comm.jid);
            if (res && Array.isArray(res.linkedGroups)) {
              comm.linkedGroups = res.linkedGroups.map(function (lg) {
                return { jid: lg.id || '', subject: lg.subject || 'Groupe', participantCount: Number(lg.size || 0) };
              });
            }
          } catch (_) {}
        }
      }
    }

    // Photos de profil des communautés (jamais bloquant : repli sur initiales).
    await Promise.all(Array.from(communitiesMap.values()).map(async function (comm) {
      comm.pictureUrl = await safeProfilePicture(active.sock, comm.jid);
    }));

    rawSend('communities:list', {
      connected: true,
      communities: Array.from(communitiesMap.values())
    });
  } catch (e) {
    if (isConnClosedErr(e)) { rawSend('communities:list', { connected: false, communities: [], error: null, offline: true }); return; }
    rawSend('communities:list', { connected: true, communities: [], error: friendlyConnError(e) });
  }
});

// ---- Chaines WhatsApp (Newsletters Baileys 7) ----
function readSavedChannels() {
  lazyRefs();
  if (!db) return [];
  const arr = db.getSetting('known_channels', []);
  return Array.isArray(arr) ? arr : [];
}
function saveChannelsList(list) {
  lazyRefs();
  if (db) db.setSetting('known_channels', list);
}

// Capture des chaînes vues par la session (chats newsletter, historique, messages).
// Cette version de Baileys n'expose pas de requête « liste des abonnements » :
// on conserve donc honnêtement ce que WhatsApp transmet à la session.
const channelCaptureSocks = new WeakSet();
function upsertKnownChannels(entries) {
  lazyRefs();
  if (!db) return false;
  const byJid = new Map();
  for (const c of readSavedChannels()) if (c && c.jid) byJid.set(c.jid, c);
  let changed = false;
  for (const raw of (entries || [])) {
    const jid = String((raw && (raw.id || raw.jid)) || '');
    if (!jid.endsWith('@newsletter')) continue;
    const prev = byJid.get(jid) || {};
    const name = String(
      (raw && (raw.name || raw.subject || raw.pushName)) ||
      (raw && raw.thread_metadata && raw.thread_metadata.name && raw.thread_metadata.name.text) ||
      prev.name || ''
    ).trim();
    const next = Object.assign({ role: 'SUBSCRIBER', muted: false }, prev, {
      jid: jid,
      name: name || prev.name || jid,
      updatedAt: Date.now()
    });
    if (!prev.jid || prev.name !== next.name) changed = true;
    byJid.set(jid, next);
  }
  if (!changed) return false;
  const list = Array.from(byJid.values()).slice(0, 50);
  saveChannelsList(list);
  rawSend('channels:list', { connected: true, supportedLookup: true, autoCapture: true, channels: list });
  return true;
}
function ensureChannelCapture(sock) {
  if (!sock || !sock.ev || channelCaptureSocks.has(sock)) return;
  channelCaptureSocks.add(sock);
  const captureChats = function (payload) {
    const chats = Array.isArray(payload) ? payload : ((payload && (payload.chats || payload.contacts)) || []);
    try { upsertKnownChannels(chats); } catch (e) { console.error('[channels] capture:', e.message); }
  };
  const captureMessages = function (update) {
    const msgs = (update && update.messages) || [];
    try { upsertKnownChannels(msgs.map(function (m) { return { id: m && m.key && m.key.remoteJid, name: m && m.pushName }; })); } catch (_) {}
  };
  try {
    sock.ev.on('chats.upsert', captureChats);
    sock.ev.on('chats.set', captureChats);
    sock.ev.on('messaging-history.set', captureChats);
    sock.ev.on('messages.upsert', captureMessages);
  } catch (e) { console.error('[channels] capture attach:', e.message); }
}
globalThis.__DJOUSSE_ON_SOCK__ = ensureChannelCapture;

let channelsRefreshing = false;
async function refreshSavedChannels(sock) {
  const list = readSavedChannels();
  if (!list.length || channelsRefreshing || !sock || typeof sock.newsletterMetadata !== 'function') return;
  channelsRefreshing = true;
  try {
    const next = [];
    for (const c of list) {
      if (!c.jid) continue;
      try {
        const meta = await withTimeout(sock.newsletterMetadata('jid', c.jid), 10000);
        const tm = (meta && meta.thread_metadata) || {};
        const vm = (meta && meta.viewer_metadata) || {};
        next.push(Object.assign({}, c, {
          name: (tm.name && tm.name.text) || c.name || c.jid,
          description: (tm.description && tm.description.text) || c.description || '',
          subscribers: Number(tm.subscribers_count || c.subscribers || 0),
          role: vm.role || c.role || 'GUEST',
          muted: String(vm.mute || '').toUpperCase() === 'ON'
        }));
      } catch (_) { next.push(c); }
    }
    saveChannelsList(next);
    const active = getActiveSock();
    rawSend('channels:list', { connected: sockIsLive(active), supportedLookup: true, autoCapture: true, channels: next });
  } finally { channelsRefreshing = false; }
}

on('channels:get', function (p) {
  const active = getActiveSock(p && p.sessionId);
  ensureChannelCapture(active.sock);
  const supportedLookup = !!(active.sock && sockIsLive(active) && typeof active.sock.newsletterMetadata === 'function');
  rawSend('channels:list', {
    connected: sockIsLive(active),
    supportedLookup: supportedLookup,
    autoCapture: true,
    channels: readSavedChannels()
  });
  if (supportedLookup) refreshSavedChannels(active.sock).catch(function () {});
});

on('channels:lookup', async function (p) {
  const rawQuery = String((p && p.query) || '').trim();
  const active = getActiveSock(p && p.sessionId);
  if (!active.sock || !sockIsLive(active) || typeof active.sock.newsletterMetadata !== 'function') {
    rawSend('channels:lookup:result', { ok: false, error: 'WhatsApp n’est pas connecté. Touchez « Démarrer » sur l’écran d’accueil, attendez la connexion, puis réessayez.' });
    return;
  }
  if (!rawQuery) {
    rawSend('channels:lookup:result', { ok: false, error: 'Entrez un lien d’invitation WhatsApp ou un JID @newsletter.' });
    return;
  }
  try {
    let type = 'invite';
    let key = rawQuery;
    if (rawQuery.endsWith('@newsletter')) {
      type = 'jid';
    } else {
      const m = rawQuery.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i);
      if (m) key = m[1];
    }
    const meta = await active.sock.newsletterMetadata(type, key);
    if (!meta || !meta.id) {
      rawSend('channels:lookup:result', { ok: false, error: 'Chaîne introuvable ou inaccessible.' });
      return;
    }
    const entry = {
      jid: meta.id,
      name: (meta.thread_metadata && meta.thread_metadata.name && meta.thread_metadata.name.text) || meta.name || meta.id,
      description: (meta.thread_metadata && meta.thread_metadata.description && meta.thread_metadata.description.text) || '',
      subscribers: Number((meta.thread_metadata && meta.thread_metadata.subscribers_count) || 0),
      role: (meta.viewer_metadata && meta.viewer_metadata.role) || 'GUEST',
      muted: Boolean(meta.viewer_metadata && meta.viewer_metadata.mute === 'ON'),
      updatedAt: Date.now()
    };
    const list = readSavedChannels().filter(function (c) { return c.jid !== entry.jid; });
    list.unshift(entry);
    if (list.length > 30) list.length = 30;
    saveChannelsList(list);
    pushEvent('channels', 'ok', 'Chaîne consultée', entry.name);
    rawSend('channels:lookup:result', { ok: true, channel: entry });
    rawSend('channels:list', { connected: true, supportedLookup: true, autoCapture: true, channels: list });
  } catch (e) {
    rawSend('channels:lookup:result', { ok: false, error: friendlyConnError(e, 'Erreur lors de la consultation.') });
  }
});

on('channels:action', async function (p) {
  const jid = String((p && p.jid) || '').trim();
  const action = String((p && p.action) || '').trim();
  if (!jid || !action) {
    rawSend('channels:action:result', { ok: false, error: 'Paramètres invalides.' });
    return;
  }
  if (action === 'removeLocal') {
    const next = readSavedChannels().filter(function (c) { return c.jid !== jid; });
    saveChannelsList(next);
    rawSend('channels:action:result', { ok: true, jid: jid, action: action });
    const active = getActiveSock(p && p.sessionId);
    rawSend('channels:list', { connected: sockIsLive(active), supportedLookup: !!(active.sock && sockIsLive(active) && active.sock.newsletterMetadata), autoCapture: true, channels: next });
    return;
  }
  const active = getActiveSock(p && p.sessionId);
  if (!active.sock || !sockIsLive(active)) {
    rawSend('channels:action:result', { ok: false, error: 'WhatsApp n’est pas connecté. Touchez « Démarrer » sur l’écran d’accueil, attendez la connexion, puis réessayez.' });
    return;
  }
  try {
    if (action === 'follow' && typeof active.sock.newsletterFollow === 'function') await active.sock.newsletterFollow(jid);
    else if (action === 'unfollow' && typeof active.sock.newsletterUnfollow === 'function') await active.sock.newsletterUnfollow(jid);
    else if (action === 'mute' && typeof active.sock.newsletterMute === 'function') await active.sock.newsletterMute(jid);
    else if (action === 'unmute' && typeof active.sock.newsletterUnmute === 'function') await active.sock.newsletterUnmute(jid);
    else throw new Error('Action non prise en charge par cette session.');

    const list = readSavedChannels().map(function (c) {
      if (c.jid !== jid) return c;
      const copy = Object.assign({}, c);
      if (action === 'follow') copy.role = 'SUBSCRIBER';
      if (action === 'unfollow') copy.role = 'GUEST';
      if (action === 'mute') copy.muted = true;
      if (action === 'unmute') copy.muted = false;
      return copy;
    });
    saveChannelsList(list);
    rawSend('channels:action:result', { ok: true, jid: jid, action: action });
    rawSend('channels:list', { connected: true, supportedLookup: true, autoCapture: true, channels: list });
  } catch (e) {
    rawSend('channels:action:result', { ok: false, error: friendlyConnError(e) });
  }
});

// ---- Mises a jour de l'application ----
const updatesDir = path.join(DATA, 'updates');
on('update:download', async function (p) {
  const url = String((p && p.url) || '').trim();
  const version = String((p && p.version) || 'latest').replace(/[^\w.-]/g, '') || 'latest';
  if (!/^https?:\/\//i.test(url)) {
    rawSend('update:download:result', { ok: false, error: 'Lien de mise à jour invalide.' });
    return;
  }
  try {
    fs.mkdirSync(updatesDir, { recursive: true });
    const file = path.join(updatesDir, 'DJOUSSE-TECH-MD-' + version + '.apk');
    const part = file + '.part';
    const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'DJOUSSE-TECH-MD' } });
    if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);
    const total = Number(res.headers.get('content-length') || 0);
    const out = fs.createWriteStream(part);
    const reader = res.body.getReader();
    let received = 0;
    let lastSent = 0;
    for (;;) {
      const step = await reader.read();
      if (step.done) break;
      received += step.value.length;
      if (!out.write(Buffer.from(step.value))) {
        await new Promise(function (resolve) { out.once('drain', resolve); });
      }
      const now = Date.now();
      if (now - lastSent > 700) {
        lastSent = now;
        rawSend('update:progress', { received: received, total: total });
      }
    }
    await new Promise(function (resolve, reject) { out.end(function (err) { err ? reject(err) : resolve(); }); });
    if (total && received !== total) throw new Error('Téléchargement incomplet (' + received + '/' + total + ' octets).');
    try { if (fs.existsSync(file)) fs.unlinkSync(file); } catch (e) {}
    fs.renameSync(part, file);
    rawSend('update:download:result', { ok: true, path: file, size: received, version: version });
    pushEvent('update', 'ok', 'Mise à jour téléchargée', 'Version ' + version + ' (' + Math.round(received / 1048576) + ' Mo).');
  } catch (e) {
    rawSend('update:download:result', { ok: false, error: friendlyConnError(e, 'Téléchargement de la mise à jour impossible.') });
  }
});
on('update:clean', function () {
  try { fs.rmSync(updatesDir, { recursive: true, force: true }); } catch (e) {}
  rawSend('update:clean:result', { ok: true });
});

// ---- Centre de Commandes ----
const BLOCKED_UI_COMMANDS = new Set(['eval', 'exec', 'shell', 'shutdown', 'stop']);

on('command:exec', async function (p) {
  lazyRefs();
  const startedAt = Date.now();
  const rawInput = String((p && p.command) || '').trim();
  const cleanName = rawInput.replace(/^[.!#]+/, '').toLowerCase();
  const argsString = String((p && p.args) || '').trim();
  let jid = String((p && p.jid) || '').trim();

  if (!cleanName) {
    rawSend('command:exec:result', { ok: false, error: 'Nom de commande manquant.', durationMs: 0 });
    return;
  }
  if (BLOCKED_UI_COMMANDS.has(cleanName)) {
    rawSend('command:exec:result', {
      ok: false,
      command: cleanName,
      error: 'Par sécurité, .' + cleanName + ' ne peut pas être exécutée depuis le terminal.',
      durationMs: Date.now() - startedAt
    });
    return;
  }
  if (!cmdHandler || !cmdHandler.find) {
    rawSend('command:exec:result', { ok: false, command: cleanName, error: 'Registre de commandes non chargé.', durationMs: Date.now() - startedAt });
    return;
  }
  const cmd = cmdHandler.find(cleanName);
  if (!cmd || typeof cmd.execute !== 'function') {
    rawSend('command:exec:result', { ok: false, command: cleanName, error: 'Commande introuvable : .' + cleanName, durationMs: Date.now() - startedAt });
    return;
  }

  const active = getActiveSock(p && p.sessionId);
  const sock = active.sock;
  if (!sock) {
    rawSend('command:exec:result', {
      ok: false,
      command: cmd.name,
      error: 'WhatsApp non connecté. Connectez un numéro avant d’exécuter des commandes.',
      durationMs: Date.now() - startedAt
    });
    return;
  }

  const sid = String((p && p.sessionId) || active.sid || currentSessionId() || '').replace(/\D/g, '');
  const botJid = (sock.user && sock.user.id) || (sid ? (sid + '@s.whatsapp.net') : '');
  if (!jid) jid = botJid;
  const isGroup = jid.endsWith('@g.us');

  if ((cmd.groupOnly || cmd.category === 'groupe' || cmd.category === 'protection') && !isGroup) {
    rawSend('command:exec:result', {
      ok: false,
      command: cmd.name,
      error: 'Cette commande nécessite de sélectionner un groupe cible.',
      durationMs: Date.now() - startedAt
    });
    return;
  }

  const args = argsString ? argsString.split(/\s+/) : [];
  const captured = [];
  const dryRun = Boolean(p && p.dryRun);
  try {
    // Proxy non destructif autour du vrai socket pour capturer la reponse affichee dans le Centre de Commandes
    const wrappedSock = Object.create(sock);
    wrappedSock.sendMessage = async function (targetJid, content, opts) {
      try {
        if (content && typeof content === 'object') {
          if (typeof content.text === 'string') captured.push(content.text);
          else if (typeof content.caption === 'string') captured.push(content.caption);
          else if (content.image) captured.push('[Image envoyée]');
          else if (content.video) captured.push('[Vidéo envoyée]');
          else if (content.audio) captured.push('[Audio envoyé]');
          else if (content.sticker) captured.push('[Sticker envoyé]');
          else if (content.document) captured.push('[Document envoyé]');
        }
      } catch (_) {}
      if (dryRun) return { key: { id: 'DRY_' + Date.now(), remoteJid: targetJid } };
      return sock.sendMessage(targetJid, content, opts);
    };

    const m = {
      key: { remoteJid: jid, fromMe: true, id: 'APP' + Date.now(), participant: botJid },
      message: { extendedTextMessage: {
        text: '.' + cmd.name + (argsString ? ' ' + argsString : ''),
      } },
      pushName: 'Console App',
    };

    const reply = function (t, extra) {
      return wrappedSock.sendMessage(jid, Object.assign({ text: t }, extra || {}), { quoted: m });
    };

    let meta = null;
    if (isGroup && typeof sock.groupMetadata === 'function') {
      try { meta = await sock.groupMetadata(jid); } catch (_) {}
    }

    const ctx = {
      sender: { jid: botJid, number: sid, ids: [botJid], isFromMe: true, isGroup: isGroup, chatJid: jid },
      msg: m,
      reply: reply,
      meta: meta,
      isAdmin: true,
      isBotAdmin: true,
      isOwner: true,
      isSessionOwner: true,
      sessionId: sid,
      mode: sessionMode ? sessionMode.getMode(sid) : 'public',
      from: jid,
      args: args,
    };

    const execTarget = (handlerMod && typeof handlerMod.makeCommandSocket === 'function')
      ? handlerMod.makeCommandSocket(wrappedSock, ctx)
      : wrappedSock;

    const res = cmd.execute(execTarget, m, jid, args, ctx);
    if (res && typeof res.then === 'function') await res;

    const durationMs = Date.now() - startedAt;
    pushEvent('command', 'ok', 'Commande exécutée : .' + cmd.name, (isGroup ? jid : 'Session locale') + ' (' + durationMs + ' ms)');
    rawSend('command:exec:result', {
      ok: true,
      command: cmd.name,
      args: argsString,
      jid: jid,
      dryRun: dryRun,
      output: captured.join('\n\n') || 'Commande exécutée sans retour texte.',
      outputs: captured,
      durationMs: durationMs,
      timestamp: Date.now()
    });
  } catch (e) {
    const durationMs = Date.now() - startedAt;
    const msg = (e && e.message) ? e.message : String(e);
    pushEvent('command', 'err', 'Erreur commande .' + cmd.name, msg);
    rawSend('command:exec:result', {
      ok: false,
      command: cmd.name,
      args: argsString,
      jid: jid,
      error: msg,
      output: captured.join('\n\n'),
      durationMs: durationMs,
      timestamp: Date.now()
    });
  }
});

on('modules:get', async function () {
  lazyRefs();
  try {
    const list = [];
    if (cmdHandler && cmdHandler.commands) {
      for (const pair of cmdHandler.commands.entries()) {
        const name = pair[0];
        const cmd = pair[1];
        if (!cmd) continue;
        list.push({
          id: name,
          name: cmd.name || name,
          aliases: Array.isArray(cmd.aliases) ? cmd.aliases : [],
          category: cmd.category || 'divers',
          description: cmd.description || ('Commande .' + name),
          usage: cmd.usage || ('.' + (cmd.name || name)),
          ownerOnly: Boolean(cmd.ownerOnly || cmd.category === 'owner'),
          adminOnly: Boolean(cmd.adminOnly),
          botAdmin: Boolean(cmd.botAdmin),
          groupOnly: Boolean(cmd.groupOnly || cmd.category === 'groupe' || cmd.category === 'protection'),
          blockedInUi: BLOCKED_UI_COMMANDS.has(String(cmd.name || name).toLowerCase()),
          enabled: true,
          status: 'available'
        });
      }
    }
    list.sort(function (a, b) { return a.name.localeCompare(b.name); });
    rawSend('modules:list', { modules: list, total: list.length });
  } catch (e) { rawSend('modules:list', { modules: [], error: e.message }); }
});

// ---- Protections ----
on('protections:get', async function (p) {
  const jid = String((p && p.jid) || '').trim();
  if (!jid) { rawSend('protections:list', { jid: jid, protections: [], error: 'JID groupe manquant' }); return; }
  try {
    rawSend('protections:list', { jid: jid, protections: buildProtectionsList(jid), profile: computeProtectionProfile(jid) });
  } catch (e) { rawSend('protections:list', { jid: jid, protections: [], error: e.message }); }
});

on('protections:set', async function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const key = String((p && p.key) || '').trim();
  const enabled = !!(p && p.enabled);
  if (!jid || !key) { rawSend('protections:set:result', { ok: false, error: 'Paramètres invalides' }); return; }
  const isGroupOption = key === 'welcome' || key === 'goodbye';
  if (!isGroupOption && !PROTECTION_CATALOG.find(function (x) { return x.key === key; })) {
    rawSend('protections:set:result', { ok: false, error: 'Protection inconnue' });
    return;
  }
  try {
    if (!db) throw new Error('Database indisponible');
    if (isGroupOption) {
      db.setSetting(key + '_' + jid, enabled);
    } else {
      const settings = db.getSetting('protection_' + jid, {}) || {};
      settings[key] = enabled;
      db.setSetting('protection_' + jid, settings);
      if (key === 'antidelete') db.setSetting('antidelete_' + jid, enabled);
    }
    rawSend('protections:set:result', { ok: true, jid: jid, key: key, enabled: enabled });
    rawSend('protections:list', { jid: jid, protections: buildProtectionsList(jid), profile: computeProtectionProfile(jid) });
    pushEvent('protection', 'info', 'Protection ' + key + (enabled ? ' activée' : ' désactivée'), jid, { jid: jid });
  } catch (e) { rawSend('protections:set:result', { ok: false, error: e.message }); }
});

on('reactions:set', async function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const action = String((p && p.action) || '').trim();
  const enabled = !!(p && p.enabled);
  if (!jid || !REACTION_CATALOG.find(function (x) { return x.action === action; })) {
    rawSend('reactions:set:result', { ok: false, error: 'Paramètres invalides' });
    return;
  }
  try {
    if (!db) throw new Error('Database indisponible');
    db.setSetting('react_' + action + '_' + jid, enabled);
    rawSend('reactions:set:result', { ok: true, jid: jid, action: action, enabled: enabled });
    pushEvent('reactions', 'info', 'Réaction ' + action + (enabled ? ' activée' : ' désactivée'), jid, { jid: jid });
  } catch (e) { rawSend('reactions:set:result', { ok: false, error: e.message }); }
});

// ---- Automatisations & Parametres Owner ----
const OWNER_SETTINGS_CATALOG = [
  { key: 'autoread', label: 'Lecture automatique', desc: 'Marque automatiquement les messages entrants comme lus.', type: 'db', group: 'presence' },
  { key: 'autotyping', label: 'Frappe automatique', desc: 'Affiche « en train d’écrire » à la réception d’un message.', type: 'db', group: 'presence' },
  { key: 'autorecording', label: 'Enregistrement vocal auto', desc: 'Affiche « enregistre un message audio ».', type: 'db', group: 'presence' },
  { key: 'alwaysonline', label: 'Toujours en ligne', desc: 'Maintient le statut WhatsApp disponible.', type: 'db', group: 'presence' },
  { key: 'anticall', label: 'Anti-appel automatique', desc: 'Rejette automatiquement les appels WhatsApp entrants.', type: 'db', group: 'security' },
  { key: 'autoReadReceipts', label: 'Accusés de lecture auto', desc: 'Configure les confirmations de lecture à la connexion.', type: 'db', group: 'presence' },
  { key: 'autoreact', label: 'Réactions commandes auto', desc: 'Réagit automatiquement avec un emoji aux commandes reçues.', type: 'db', defaultVal: true, group: 'interaction' },
  { key: 'autoview', label: 'Vue unique automatique', desc: 'Intercepte et restitue automatiquement les médias vue unique.', type: 'db', defaultVal: true, group: 'media' },
  { key: 'autostatus_view', label: 'Voir statuts auto', desc: 'Consulte automatiquement les statuts WhatsApp des contacts.', type: 'autostatus', field: 'view', group: 'status' },
  { key: 'autostatus_react', label: 'Réagir aux statuts', desc: 'Envoie automatiquement une réaction emoji aux statuts.', type: 'autostatus', field: 'react', group: 'status' }
];

function readOwnerSettings() {
  lazyRefs();
  let as = {};
  try { as = require('./src/lib/autostatus').load() || {}; } catch (_) {}
  return OWNER_SETTINGS_CATALOG.map(function (item) {
    let enabled = false;
    if (item.type === 'db') {
      const val = db ? db.getSetting(item.key, item.defaultVal !== undefined ? item.defaultVal : false) : false;
      enabled = item.defaultVal === true ? val !== false : !!val;
    } else if (item.type === 'autostatus') {
      enabled = item.field === 'view' ? as.view !== false : as.react !== false;
    }
    return { key: item.key, label: item.label, desc: item.desc, group: item.group || 'general', enabled: enabled };
  });
}

function buildAutomationsPayload() {
  lazyRefs();
  const sid = currentSessionId() || 'default';
  const settings = readOwnerSettings();
  let as = { view: true, react: true, reaction: 'random' };
  try { as = require('./src/lib/autostatus').load() || as; } catch (_) {}
  const mode = sessionMode ? sessionMode.getMode(sid) : 'public';

  let nightSchedules = [];
  try {
    const cfgs = require('./src/groupe/modenuit')._cfgs() || {};
    const groups = groupAllowlist ? groupAllowlist.getGroups(sid) : [];
    const nameOf = function (jid) {
      const g = groups.find(function (x) { return x.jid === jid; });
      return (g && g.subject) || jid;
    };
    const fmtHM = function (mins) {
      return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
    };
    nightSchedules = Object.keys(cfgs).map(function (jid) {
      const c = cfgs[jid] || {};
      return {
        jid: jid,
        subject: nameOf(jid),
        enabled: !!c.enabled,
        start: fmtHM(Number(c.start || 0)),
        end: fmtHM(Number(c.end || 0)),
        tz: c.tz || 'Africa/Douala'
      };
    });
  } catch (_) {}

  const groups = groupAllowlist ? groupAllowlist.getGroups(sid) : [];
  const welcomeCount = groups.filter(function (g) { return !db || db.getSetting('welcome_' + g.jid, true) !== false; }).length;
  const goodbyeCount = groups.filter(function (g) { return !db || db.getSetting('goodbye_' + g.jid, true) !== false; }).length;

  return {
    mode: mode,
    prefix: db ? (db.getSetting('prefix', null) || '.') : '.',
    settings: settings,
    statusReaction: as.reaction || 'random',
    nightSchedules: nightSchedules,
    groupWelcomeCount: welcomeCount,
    groupGoodbyeCount: goodbyeCount,
    totalGroups: groups.length
  };
}

on('owner:settings:get', function () {
  try { rawSend('owner:settings:list', { settings: readOwnerSettings() }); }
  catch (e) { rawSend('owner:settings:list', { settings: [], error: e.message }); }
});

on('owner:settings:set', async function (p) {
  lazyRefs();
  const key = String((p && p.key) || '').trim();
  const enabled = !!(p && p.enabled);
  const item = OWNER_SETTINGS_CATALOG.find(function (x) { return x.key === key; });
  if (!item) { rawSend('owner:settings:set:result', { ok: false, error: 'Paramètre inconnu' }); return; }
  try {
    if (item.type === 'db') {
      if (!db) throw new Error('Database indisponible');
      db.setSetting(key, enabled);
      if (key === 'alwaysonline' && enabled) {
        const active = getActiveSock();
        if (active.sock && active.sock.sendPresenceUpdate) {
          active.sock.sendPresenceUpdate('available').catch(function () {});
        }
      }
    } else if (item.type === 'autostatus') {
      const lib = require('./src/lib/autostatus');
      const cfg = lib.load() || {};
      cfg[item.field] = enabled;
      lib.save(cfg);
    }
    pushEvent('automation', 'info', item.label, enabled ? 'Activée' : 'Désactivée');
    rawSend('owner:settings:set:result', { ok: true, key: key, enabled: enabled });
    rawSend('owner:settings:list', { settings: readOwnerSettings() });
    rawSend('automations:list', buildAutomationsPayload());
    rawSend('bot:stats', buildStatsPayload());
  } catch (e) { rawSend('owner:settings:set:result', { ok: false, error: e.message }); }
});

on('automations:get', function () {
  try { rawSend('automations:list', buildAutomationsPayload()); }
  catch (e) { rawSend('automations:list', { error: e.message, settings: [] }); }
});

on('automations:set', function (p) {
  lazyRefs();
  const type = String((p && p.type) || '');
  try {
    if (type === 'status_reaction') {
      const lib = require('./src/lib/autostatus');
      const cfg = lib.load() || {};
      const val = String((p && p.value) || 'random').trim();
      if (lib.isBlockedReaction(val)) {
        rawSend('automations:set:result', { ok: false, error: 'Cet emoji est désactivé dans la configuration.' });
        return;
      }
      cfg.reaction = val === 'random' ? 'random' : lib.resolveReaction(val);
      lib.save(cfg);
      rawSend('automations:set:result', { ok: true, type: type, value: cfg.reaction });
      rawSend('automations:list', buildAutomationsPayload());
      return;
    }
    if (type === 'modenuit_toggle') {
      const jid = String((p && p.jid) || '').trim();
      const mn = require('./src/groupe/modenuit');
      const cfgs = mn._cfgs();
      if (!jid || !cfgs[jid]) {
        rawSend('automations:set:result', { ok: false, error: 'Mode nuit non configuré pour ce groupe.' });
        return;
      }
      cfgs[jid].enabled = !!(p && p.enabled);
      require('./src/jeux/commun/store').save('modenuit');
      rawSend('automations:set:result', { ok: true, type: type });
      rawSend('automations:list', buildAutomationsPayload());
      return;
    }
    rawSend('automations:set:result', { ok: false, error: 'Type d’automatisation inconnu.' });
  } catch (e) {
    rawSend('automations:set:result', { ok: false, error: e.message });
  }
});

// ---- Éditeurs de listes par groupe + actions owner avancées (depuis l'APK) ----
function gaSock(p) {
  try {
    const active = getActiveSock(p && p.sessionId);
    return active && active.sock && sockIsLive(active) ? active.sock : null;
  } catch (e) { return null; }
}
function gaNum(j) { return String(j || '').split('@')[0].split(':')[0]; }
function gaIsBotAdmin(sock, meta) {
  if (!sock || !meta || !Array.isArray(meta.participants)) return false;
  const ids = [sock.user && sock.user.id, sock.user && sock.user.lid].filter(Boolean).map(gaNum);
  return meta.participants.some((x) => (x.admin === 'admin' || x.admin === 'superadmin') && ids.indexOf(gaNum(x.id)) !== -1);
}
function gaEditResult(p, ok, error) {
  rawSend('groupedit:result', { ok: ok, jid: (p && p.jid) || '', error: error || '' });
}
function gaOwnerResult(p, type, ok, error) {
  rawSend('owner:custom:result', { ok: ok, type: type, error: error || '' });
}

on('groupwords:add', function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const word = String((p && p.word) || '').trim().toLowerCase();
  if (!jid || !word) { gaEditResult(p, false, 'Paramètres invalides'); return; }
  try {
    if (!db) throw new Error('Database indisponible');
    const list = db.getSetting('badwords_' + jid, []) || [];
    if (!list.includes(word)) { list.push(word); db.setSetting('badwords_' + jid, list); }
    gaEditResult(p, true);
  } catch (e) { gaEditResult(p, false, e.message); }
});

on('groupwords:remove', function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const word = String((p && p.word) || '').trim().toLowerCase();
  if (!jid || !word) { gaEditResult(p, false, 'Paramètres invalides'); return; }
  try {
    if (!db) throw new Error('Database indisponible');
    const list = (db.getSetting('badwords_' + jid, []) || []).filter(function (w) { return w !== word; });
    db.setSetting('badwords_' + jid, list);
    gaEditResult(p, true);
  } catch (e) { gaEditResult(p, false, e.message); }
});

on('groupblacklist:add', async function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  let target = String((p && p.target) || '').trim();
  if (!jid || !target) { gaEditResult(p, false, 'Paramètres invalides'); return; }
  try {
    if (!db) throw new Error('Database indisponible');
    const sock = gaSock(p);
    let meta = null;
    if (sock) { try { meta = await sock.groupMetadata(jid); } catch (e) {} }
    const tNum = gaNum(target);
    let canonical = target.includes('@') ? target.split(':')[0] + '@' + target.split('@')[1] : tNum + '@s.whatsapp.net';
    if (meta && Array.isArray(meta.participants)) {
      const part = meta.participants.find(function (x) { return gaNum(x.id) === tNum || gaNum(x.lid) === tNum || gaNum(x.phoneNumber) === tNum; });
      if (part) canonical = part.id;
      const botNums = sock ? [sock.user && sock.user.id, sock.user && sock.user.lid].filter(Boolean).map(gaNum) : [];
      if (botNums.indexOf(gaNum(canonical)) !== -1) throw new Error('Impossible de blacklister le bot.');
      if (part && (part.admin === 'admin' || part.admin === 'superadmin')) throw new Error('Impossible de blacklister un admin.');
    }
    const list = db.getSetting('blacklist_' + jid, []) || [];
    let kicked = false;
    if (!list.includes(canonical)) {
      list.push(canonical);
      db.setSetting('blacklist_' + jid, list);
      if (sock && meta && Array.isArray(meta.participants)) {
        const present = meta.participants.some(function (x) { return gaNum(x.id) === gaNum(canonical); });
        if (present && gaIsBotAdmin(sock, meta)) {
          try { await sock.groupParticipantsUpdate(jid, [canonical], 'remove'); kicked = true; } catch (e) {}
        }
      }
    }
    rawSend('groupedit:result', { ok: true, jid: jid, kicked: kicked });
  } catch (e) { gaEditResult(p, false, e.message); }
});

on('groupblacklist:remove', function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const target = String((p && p.target) || '').trim();
  if (!jid || !target) { gaEditResult(p, false, 'Paramètres invalides'); return; }
  try {
    if (!db) throw new Error('Database indisponible');
    const list = (db.getSetting('blacklist_' + jid, []) || []).filter(function (x) { return x !== target && gaNum(x) !== gaNum(target); });
    db.setSetting('blacklist_' + jid, list);
    gaEditResult(p, true);
  } catch (e) { gaEditResult(p, false, e.message); }
});

on('groupwarns:add', async function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const user = String((p && p.user) || '').trim();
  if (!jid || !user) { gaEditResult(p, false, 'Paramètres invalides'); return; }
  try {
    const wlib = require('./src/lib/warnings');
    const r = wlib.addWarning(jid, user);
    let kicked = false;
    if (r.kicked) {
      const sock = gaSock(p);
      let meta = null;
      if (sock) { try { meta = await sock.groupMetadata(jid); } catch (e) {} }
      if (sock && gaIsBotAdmin(sock, meta)) {
        try {
          await sock.groupParticipantsUpdate(jid, [user], 'remove');
          wlib.resetWarnings(jid, user);
          kicked = true;
        } catch (e) {}
      }
    }
    rawSend('groupedit:result', { ok: true, jid: jid, count: r.count, limit: r.limit, kicked: kicked });
  } catch (e) { gaEditResult(p, false, e.message); }
});

on('groupwarns:reset', function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const user = String((p && p.user) || '').trim();
  if (!jid || !user) { gaEditResult(p, false, 'Paramètres invalides'); return; }
  try {
    require('./src/lib/warnings').resetWarnings(jid, user);
    gaEditResult(p, true);
  } catch (e) { gaEditResult(p, false, e.message); }
});

on('warnlimit:set', function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const limit = parseInt(p && p.limit, 10);
  if (!jid || !Number.isFinite(limit) || limit < 1 || limit > 99) { gaEditResult(p, false, 'Limite invalide (1 à 99)'); return; }
  try {
    if (!db) throw new Error('Database indisponible');
    db.setSetting('warnlimit_' + jid, limit);
    gaEditResult(p, true);
  } catch (e) { gaEditResult(p, false, e.message); }
});

on('owner:setprefix', function (p) {
  lazyRefs();
  const v = String((p && p.value) || '').trim();
  if (!v) { gaOwnerResult(p, 'setprefix', false, 'Préfixe vide'); return; }
  try {
    if (!db) throw new Error('Database indisponible');
    db.setSetting('prefix', v);
    gaOwnerResult(p, 'setprefix', true);
  } catch (e) { gaOwnerResult(p, 'setprefix', false, e.message); }
});

on('owner:setbio', async function (p) {
  const sock = gaSock(p);
  if (!sock) { gaOwnerResult(p, 'setbio', false, 'Bot non connecté'); return; }
  try {
    await sock.updateProfileStatus(String((p && p.value) || ''));
    gaOwnerResult(p, 'setbio', true);
  } catch (e) { gaOwnerResult(p, 'setbio', false, e.message); }
});

on('owner:setstatus', async function (p) {
  const sock = gaSock(p);
  const text = String((p && p.value) || '').trim();
  if (!sock) { gaOwnerResult(p, 'setstatus', false, 'Bot non connecté'); return; }
  if (!text) { gaOwnerResult(p, 'setstatus', false, 'Texte vide'); return; }
  try {
    await sock.sendMessage('status@broadcast', { text: text });
    gaOwnerResult(p, 'setstatus', true);
  } catch (e) { gaOwnerResult(p, 'setstatus', false, e.message); }
});

on('owner:setpp', async function (p) {
  const sock = gaSock(p);
  if (!sock) { gaOwnerResult(p, 'setpp', false, 'Bot non connecté'); return; }
  try {
    let b64 = String((p && p.dataBase64) || '');
    const comma = b64.indexOf(',');
    if (b64.startsWith('data:') && comma !== -1) b64 = b64.slice(comma + 1);
    const buf = Buffer.from(b64, 'base64');
    if (!buf.length) { gaOwnerResult(p, 'setpp', false, 'Image vide'); return; }
    const botJid = String(sock.user.id).split(':')[0] + '@s.whatsapp.net';
    await sock.updateProfilePicture(botJid, buf);
    gaOwnerResult(p, 'setpp', true);
  } catch (e) { gaOwnerResult(p, 'setpp', false, e.message); }
});

on('owner:fullpp', async function (p) {
  const sock = gaSock(p);
  if (!sock) { gaOwnerResult(p, 'fullpp', false, 'Bot non connecté'); return; }
  try {
    const botJid = String(sock.user.id).split(':')[0] + '@s.whatsapp.net';
    const url = await sock.profilePictureUrl(botJid, 'image');
    if (!url) throw new Error('Aucune photo de profil actuelle');
    const res = await fetch(url);
    const buf = Buffer.from(await res.arrayBuffer());
    await sock.updateProfilePicture(botJid, buf);
    gaOwnerResult(p, 'fullpp', true);
  } catch (e) { gaOwnerResult(p, 'fullpp', false, e.message); }
});

on('owner:block', async function (p) {
  const sock = gaSock(p);
  let jid = String((p && p.jid) || '').trim();
  const action = (p && p.action) === 'unblock' ? 'unblock' : 'block';
  if (!sock) { gaOwnerResult(p, 'block', false, 'Bot non connecté'); return; }
  if (!jid) { gaOwnerResult(p, 'block', false, 'Numéro manquant'); return; }
  if (!jid.includes('@')) jid = gaNum(jid) + '@s.whatsapp.net';
  try {
    await sock.updateBlockStatus(jid, action);
    gaOwnerResult(p, 'block', true);
  } catch (e) { gaOwnerResult(p, 'block', false, e.message); }
});

on('owner:join', async function (p) {
  const sock = gaSock(p);
  if (!sock) { gaOwnerResult(p, 'join', false, 'Bot non connecté'); return; }
  const m = String((p && p.link) || '').match(/chat\.whatsapp\.com\/([0-9A-Za-z]+)/);
  if (!m) { gaOwnerResult(p, 'join', false, 'Lien invalide'); return; }
  try {
    await sock.groupAcceptInvite(m[1]);
    gaOwnerResult(p, 'join', true);
  } catch (e) { gaOwnerResult(p, 'join', false, e.message); }
});

on('owner:mode', async function (p) {
  lazyRefs();
  const mode = String((p && p.mode) || '').trim();
  if (mode !== 'public' && mode !== 'self') { gaOwnerResult(p, 'mode', false, 'Mode invalide'); return; }
  try {
    const sock = gaSock(p);
    if (sock) require('./src/lib/session-mode').setMode(sock, mode);
    else if (db) db.setSetting('mode', mode);
    gaOwnerResult(p, 'mode', true);
  } catch (e) { gaOwnerResult(p, 'mode', false, e.message); }
});

on('owner:broadcast', async function (p) {
  const sock = gaSock(p);
  const text = String((p && p.text) || '').trim();
  if (!sock) { gaOwnerResult(p, 'broadcast', false, 'Bot non connecté'); return; }
  if (!text) { gaOwnerResult(p, 'broadcast', false, 'Message vide'); return; }
  try {
    const groups = await sock.groupFetchAllParticipating();
    const ids = Object.keys(groups || {});
    for (const id of ids) {
      try { await sock.sendMessage(id, { text: `📢 ANNONCE DU PROPRIÉTAIRE :\n\n${text}` }); } catch (e) {}
      await new Promise(function (r) { setTimeout(r, 2000); });
    }
    gaOwnerResult(p, 'broadcast', true);
  } catch (e) { gaOwnerResult(p, 'broadcast', false, e.message); }
});

// ---- Extensions & Outils reels ----
on('extensions:get', function () {
  lazyRefs();
  const extensions = [];
  try {
    const ff = require('./lib/ffmpeg-wrapper');
    const hasNative = !!ff.getNativeBinding();
    extensions.push({
      id: 'ffmpegkit',
      name: 'FFmpegKit Natif (Android)',
      category: 'Média & Conversion',
      status: hasNative ? 'active' : 'unavailable',
      statusText: hasNative ? 'Pont natif lié' : 'Non lié sur cet environnement',
      description: 'Conversion audio/vidéo et stickers WebP/MP4 sans binaire externe.'
    });
  } catch (e) {
    extensions.push({ id: 'ffmpegkit', name: 'FFmpegKit Natif', category: 'Média', status: 'error', statusText: e.message, description: 'Module ffmpeg-wrapper indisponible.' });
  }

  try {
    require.resolve('jimp');
    extensions.push({
      id: 'jimp',
      name: 'Moteur d’image Jimp',
      category: 'Graphisme',
      status: 'active',
      statusText: 'Disponible localement',
      description: 'Traitement d’images pur JS (avatars, flou, QR, stickers) sans dépendance native C++.'
    });
  } catch (_) {}

  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
    extensions.push({
      id: 'baileys',
      name: 'Moteur WhatsApp Baileys',
      category: 'Protocole',
      status: 'active',
      statusText: (pkg.dependencies && pkg.dependencies['@whiskeysockets/baileys']) || '7.x',
      description: 'Protocole WhatsApp Multi-Device ESM chargé localement.'
    });
  } catch (_) {}

  const pronoPath = path.join(__dirname, 'plugins', 'pronostic', 'index.js');
  extensions.push({
    id: 'pronostic',
    name: 'Module Pronostics Football',
    category: 'Recherche & Sport',
    status: fs.existsSync(pronoPath) ? 'active' : 'unavailable',
    statusText: fs.existsSync(pronoPath) ? 'Plugin embarqué (.pronostic, .ticket)' : 'Absent',
    description: 'Analyse statistique locale (Poisson / cotes) utilisée par les commandes sport.'
  });

  extensions.push({
    id: 'antidelete',
    name: 'Anti-Delete & Vue Unique',
    category: 'Protection',
    status: 'active',
    statusText: 'Actif',
    description: 'Capture temporaire en mémoire/stockage privé des messages supprimés et médias vue unique.'
  });

  extensions.push({
    id: 'authsafe',
    name: 'Sauvegarde chiffrée des sessions',
    category: 'Sécurité',
    status: 'active',
    statusText: 'AES local',
    description: 'Sauvegarde automatique des identifiants WhatsApp dans le stockage privé chiffré.'
  });

  const categories = [];
  if (cmdHandler && cmdHandler.byCategory) {
    for (const pair of cmdHandler.byCategory.entries()) {
      categories.push({ name: pair[0], count: pair[1].length });
    }
    categories.sort(function (a, b) { return b.count - a.count; });
  }

  rawSend('extensions:list', { extensions: extensions, categories: categories });
});

// ---- Stockage ----
on('storage:info', function () {
  const sessions = dirSizeStats(path.join(DATA, 'storage', 'sessions'));
  const database = dirSizeStats(path.join(DATA, 'storage', 'database'));
  const backups = dirSizeStats(path.join(DATA, 'storage', 'backups'));
  const logStats = dirSizeStats(path.join(DATA, 'storage', 'logs'));
  const downloads = dirSizeStats(path.join(DATA, 'storage', 'downloads'));
  const tmp = dirSizeStats(path.join(DATA, 'tmp'));
  const vv = dirSizeStats(path.join(DATA, 'vv'));
  const antidelete = dirSizeStats(path.join(DATA, 'antidelete'));
  const totalBytes = sessions.bytes + database.bytes + backups.bytes + logStats.bytes + downloads.bytes + tmp.bytes + vv.bytes + antidelete.bytes;

  rawSend('storage:info:data', {
    dataDir: DATA,
    totalBytes: totalBytes,
    sections: [
      { key: 'sessions', label: 'Sessions WhatsApp', bytes: sessions.bytes, files: sessions.files, protected: true },
      { key: 'database', label: 'Base de configuration locale', bytes: database.bytes, files: database.files, protected: true },
      { key: 'backups', label: 'Sauvegardes chiffrées', bytes: backups.bytes, files: backups.files, protected: true },
      { key: 'logs', label: 'Journaux système', bytes: logStats.bytes, files: logStats.files, protected: false },
      { key: 'downloads', label: 'Téléchargements temporaires', bytes: downloads.bytes, files: downloads.files, protected: false },
      { key: 'tmp', label: 'Cache & médias temporaires', bytes: tmp.bytes + vv.bytes + antidelete.bytes, files: tmp.files + vv.files + antidelete.files, protected: false }
    ]
  });
});

on('storage:clearCache', function () {
  try {
    ['tmp', 'storage/downloads', 'vv', 'antidelete'].forEach(function (rel) {
      const target = path.join(DATA, rel);
      safeRmDir(target);
      fs.mkdirSync(target, { recursive: true });
    });
    try { fs.writeFileSync(LOG_FILE, ''); } catch (_) {}
    logs.length = 0;
    pushEvent('storage', 'ok', 'Cache temporaire vidé', 'Sessions et base de données préservées.');
    rawSend('storage:clearCache:result', { ok: true });
  } catch (e) {
    rawSend('storage:clearCache:result', { ok: false, error: e.message });
  }
});

// ---- Droits / Premium (paiements non actives) ----
let rights = null;
function lazyRights() { if (!rights) { try { rights = require('./src/lib/rights'); } catch (e) { rights = null; } } return rights; }

on('premium:get', function () {
  try {
    const R = lazyRights();
    const status = R ? R.getPublicStatus() : { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false, aiCredits: 0, expiresAt: null };
    rawSend('premium:status', status);
  } catch (e) { rawSend('premium:status', { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false, error: e.message }); }
});

on('rights:get', function () {
  try {
    const R = lazyRights();
    const status = R ? R.getPublicStatus() : { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false, aiCredits: 0, expiresAt: null };
    rawSend('rights:status', status);
  } catch (e) { rawSend('rights:status', { plan: 'FREE', error: e.message }); }
});

on('premium:set', function () {
  try {
    const R = lazyRights();
    const status = R ? R.getPublicStatus() : { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false };
    rawSend('premium:status', Object.assign({}, status, { note: 'payments_not_activated' }));
  } catch (e) { rawSend('premium:status', { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false, error: e.message }); }
});

// ---- Langue du bot (persistante en base locale, effectuee en activite comme au repos) ----
on('bot:language:get', function () {
  rawSend('bot:language', { lang: i18n.getLang(), available: i18n.availableLangs() });
});
on('bot:language:set', function (p) {
  const lang = String((p && p.lang) || '').toLowerCase();
  if (!i18n.setLang(lang)) {
    rawSend('bot:language:result', { ok: false, error: 'Langue non prise en charge (français ou English uniquement).' });
    return;
  }
  pushEvent('config', 'info', 'Langue du bot : ' + i18n.getLang(), 'Les prochaines réponses utiliseront cette langue, même en arrière-plan.');
  rawSend('bot:language:result', { ok: true, lang: i18n.getLang() });
  rawSend('bot:stats', buildStatsPayload());
});

// ---- Assistant DJOUSSE TECH (fournisseur distant optionnel, desactive par defaut) ----
let assistantQueue = Promise.resolve();
let assistantLastCallAt = 0;
let assistantRunning = false;
function assistantRemoteEnabled() {
  lazyRefs();
  try { return !!(db && db.getSetting('assistant_remote', false)); } catch (_) { return false; }
}
function httpsPostJson(urlStr, bodyObj, timeoutMs) {
  return new Promise(function (resolve, reject) {
    let u;
    try { u = new URL(urlStr); } catch (e) { reject(e); return; }
    const lib = u.protocol === 'http:' ? require('http') : require('https');
    const data = JSON.stringify(bodyObj);
    const req = lib.request({ method: 'POST', hostname: u.hostname, path: u.pathname + u.search, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } }, function (res) {
      let chunks = '';
      res.on('data', function (d) { chunks += d; });
      res.on('end', function () {
        if (res.statusCode >= 200 && res.statusCode < 300) resolve(chunks);
        else reject(new Error('Fournisseur IA HTTP ' + res.statusCode));
      });
    });
    req.setTimeout(timeoutMs || 25000, function () { try { req.destroy(new Error('Délai dépassé')); } catch (_) {} });
    req.on('error', reject);
    req.write(data); req.end();
  });
}
async function callAssistantRemote(prompt) {
  const tpl = process.env.TEXT_ENDPOINT || '';
  if (tpl && tpl.indexOf('{prompt}') !== -1) {
    const url = tpl.replace('{prompt}', encodeURIComponent(prompt)).replace('{seed}', String(Math.floor(Math.random() * 1e9)));
    const lib = url.indexOf('http://') === 0 ? require('http') : require('https');
    const text = await new Promise(function (resolve, reject) {
      const req = lib.get(url, function (res) {
        let chunks = '';
        res.on('data', function (d) { chunks += d; });
        res.on('end', function () { resolve(chunks); });
      });
      req.setTimeout(25000, function () { try { req.destroy(new Error('Délai dépassé')); } catch (_) {} });
      req.on('error', reject);
    });
    return String(text || '').trim().slice(0, 4000);
  }
  const wait = assistantLastCallAt + 46000 - Date.now();
  if (wait > 0) await new Promise(function (r) { setTimeout(r, wait); });
  assistantLastCallAt = Date.now();
  const raw = await httpsPostJson(tpl || 'https://text.pollinations.ai/', {
    messages: [
      { role: 'system', content: 'Tu es l’Assistant DJOUSSE TECH, intégré à l’application Android DJOUSSE TECH MD (contrôle d’un bot WhatsApp). Réponds en français clair et professionnel, par étapes courtes. Appuie-toi uniquement sur le contexte fourni (état réel du moteur). Ne prétends jamais avoir effectué une action que tu n’as pas faite. Si l’information manque, dis-le et propose comment la vérifier dans l’application.' },
      { role: 'user', content: prompt }
    ],
    model: process.env.AV_TEXT_MODEL || 'openai',
    max_tokens: 700,
    reasoning_effort: 'low'
  }, 30000);
  try {
    const j = JSON.parse(raw);
    const txt = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    return String(txt || raw || '').trim().slice(0, 4000);
  } catch (_) { return String(raw || '').trim().slice(0, 4000); }
}
on('assistant:getPrefs', function () {
  rawSend('assistant:prefs', { remoteEnabled: assistantRemoteEnabled(), remoteAvailable: true });
});
on('assistant:setPref', function (p) {
  lazyRefs();
  const enabled = !!(p && p.remoteEnabled);
  if (db) { try { db.setSetting('assistant_remote', enabled); } catch (_) {} }
  pushEvent('config', 'info', 'Assistant IA : fournisseur distant ' + (enabled ? 'activé' : 'désactivé'), enabled ? 'Vos questions seront envoyées au fournisseur configuré.' : 'Mode base de connaissances locale uniquement.');
  rawSend('assistant:prefs', { remoteEnabled: assistantRemoteEnabled(), remoteAvailable: true });
});
on('assistant:chat', function (p) {
  const message = String((p && p.message) || '').trim().slice(0, 1500);
  const ctx = (p && p.context) || {};
  if (!message) { rawSend('assistant:reply', { ok: false, error: 'Message vide.' }); return; }
  if (!assistantRemoteEnabled()) { rawSend('assistant:reply', { ok: false, remoteDisabled: true, error: 'Le fournisseur distant est désactivé. Activez-le dans Paramètres → Aide et assistance, ou utilisez le Centre d’aide.' }); return; }
  if (assistantRunning) { rawSend('assistant:reply', { ok: false, busy: true, error: 'Une réponse est déjà en cours. Attendez quelques instants (fournisseur gratuit espacé d’environ 45 s entre les appels).' }); return; }
  assistantRunning = true;
  const promptLines = ['Question de l’utilisateur : ' + message, 'Contexte réel fourni par l’application (aucune donnée personnelle, aucun numéro de téléphone) :'];
  try {
    const stats = buildStatsPayload();
    promptLines.push('- Moteur : ' + (stats.engineReady ? 'prêt' : 'en cours d’initialisation') + ' ; état : ' + stats.status + ' ; connexion WhatsApp : ' + stats.connection);
    promptLines.push('- Sessions : ' + stats.sessions + ' ; commandes chargées : ' + stats.commandsTotal + ' ; groupes autorisés : ' + (stats.groups && stats.groups.authorized) + ' ; mode du bot : ' + stats.botMode);
    promptLines.push('- Node.js : ' + stats.nodeVersion + ' ; plateforme : ' + stats.platform);
    const errs = recentEvents.filter(function (e) { return e.level === 'err' || e.level === 'warn'; }).slice(0, 5);
    promptLines.push('- Événements récents importants : ' + (errs.length ? errs.map(function (e) { return e.title + ' — ' + e.detail; }).join(' | ') : 'aucun'));
    if (ctx && ctx.device) promptLines.push('- Appareil : ' + String(ctx.device).slice(0, 120));
  } catch (_) {}
  promptLines.push('Réponds avec : 1) ce qui est confirmé par ce contexte, 2) les causes probables si pertinent, 3) les étapes de résolution dans l’application. Reste concis.');
  const prompt = promptLines.join('\n');
  assistantQueue = assistantQueue.then(function () { return callAssistantRemote(prompt); }).then(function (answer) {
    assistantRunning = false;
    if (!answer) { rawSend('assistant:reply', { ok: false, error: 'Réponse vide du fournisseur.' }); return; }
    rawSend('assistant:reply', { ok: true, answer: answer, source: 'remote' });
  }).catch(function (e) {
    assistantRunning = false;
    rawSend('assistant:reply', { ok: false, error: friendlyConnError(e, 'Fournisseur IA indisponible.') });
  });
});

globalThis.__DJOUSSE_MOBILE__ = runtime;

console.log('[mobile] envoi node:ready');
rawSend('node:ready', { node: process.version, data: DATA, platform: process.platform, arch: process.arch, engineReady: false });
runtime.setStatus('starting');

// ---- Chargement Baileys ESM & index.js ----
async function prepareBaileys() {
  const Module = require('module');
  try {
    require('@whiskeysockets/baileys');
    console.log('[mobile] Baileys charge via require (CommonJS)');
    return;
  } catch (e) {
    if (!e || e.code !== 'ERR_REQUIRE_ESM') { console.error('[mobile] Baileys illisible :', (e && e.stack) || e); throw e; }
  }
  const ns = await import('@whiskeysockets/baileys');
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === '@whiskeysockets/baileys') return ns;
    return origLoad.apply(this, arguments);
  };
  console.log('[mobile] Baileys ESM charge via import() : exports=' + Object.keys(ns).length);
}

console.log('[mobile] preparation de Baileys...');
prepareBaileys()
  .then(function () {
    console.log('[mobile] chargement de index.js...');
    return import(pathToFileURL(path.join(__dirname, 'index.js')).href);
  })
  .then(function () {
    lazyRefs();
    engineReady = true;
    const count = (cmdHandler && cmdHandler.commands) ? cmdHandler.commands.size : 0;
    console.log('[mobile] bot charge avec succes ; commandes=' + count);
    pushEvent('engine', 'ok', 'Moteur prêt', count + ' commandes chargées.');
    rawSend('bot:engineReady', { commandsTotal: count });
    rawSend('bot:stats', buildStatsPayload());
    setTimeout(function () {
      if (runtime.sessionCount() === 0 && (runtime.getStatus() === 'starting' || runtime.getStatus() === 'idle')) {
        runtime.setStatus('needs_pairing');
      }
    }, 4000);
  })
  .catch(function (e) {
    engineBootError = String((e && e.message) || e);
    console.error('[mobile] ECHEC DEMARRAGE BOT :', (e && e.stack) || e);
    pushEvent('error', 'err', 'Échec démarrage moteur', engineBootError);
    try { rawSend('bot:fatal', { message: engineBootError }); } catch (_) {}
    runtime.setStatus('crashed', { message: engineBootError });
  });

if (!realBridge && process.env.TEST_PAIR_NUMBER) {
  setTimeout(function () { runtime.requestPairing(process.env.TEST_PAIR_NUMBER); }, 5000);
}
