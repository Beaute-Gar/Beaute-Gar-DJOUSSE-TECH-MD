'use strict';
/* Point d'entree mobile (capacitor-nodejs 1.0.0-beta.9 / Node.js Mobile 18.20.4). */
process.env.MOBILE = '1';
process.env.NODE_ENV = 'production';

/* Journalisation immediate : on ecrit sur stdout avant toute autre chose,
   pour que logcat montre quelque chose meme si un require echoue. */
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
console.log('[mobile] globalThis.crypto=' + (globalThis.crypto ? 'present' : 'ABSENT'));

/* Le Node embarque dans l'APK est compile SANS ICU : new TextDecoder('utf-8', { fatal: true })
   leve ERR_NO_ICU. whatsapp-rust-bridge (dependance de Baileys 7) fait exactement cela au
   chargement du module, ce qui empechait tout demarrage. On retire l'option fatal quand elle
   n'est pas supportee : le decodage UTF-8 reste correct, il remplace juste les octets invalides
   par U+FFFD au lieu de lever une exception. */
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

/* On journalise tous les evenements envoyes a l'interface. */
const rawSend = channel.send.bind(channel);
channel.send = function (ev, payload) {
  try {
    if (ev !== 'bot:log') {
      var shown = payload;
      if (ev === 'pair:code' && payload && payload.code) {
        shown = Object.assign({}, payload, { code: '****-****' });
      }
      console.log('[mobile] ->UI ' + ev + ' ' + JSON.stringify(shown));
    }
  } catch (e) { /* ignore */ }
  return rawSend(ev, payload);
};

const runtime = require('./mobile-runtime.cjs');
runtime.init(channel);
console.log('[mobile] mobile-runtime charge');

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

['', 'storage', 'storage/sessions', 'storage/database', 'storage/backups', 'storage/logs', 'storage/downloads', 'vv', 'antidelete'].forEach(function (d) {
  try { fs.mkdirSync(path.join(DATA, d), { recursive: true }); } catch (e) { /* ignore */ }
});

/* Couche de compatibilite centralisee :
   - TMPDIR/TMP/TEMP + os.tmpdir -> <DATA>/tmp (corrige EACCES /tmp des media Baileys)
   - File/Blob/TextDecoder -> API Web disponibles sur le Node 18 sans ICU. */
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

// ---- Logs : memoire (300 lignes) + fichier (2 Mo max) + interface ----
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
        const line = '[' + new Date().toISOString().slice(11, 19) + '] ' + args.map(fmt).join(' ');
        logs.push(line); if (logs.length > 300) logs.shift();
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

console.log('[mobile] TextDecoder : ' + tdStatus + ' ; Intl=' + (typeof Intl));

process.on('uncaughtException', function (e) { console.error('[uncaughtException]', (e && e.stack) || e); });
process.on('unhandledRejection', function (e) { console.error('[unhandledRejection]', (e && e.stack) || e); });
process.on('exit', function (code) { console.error('[mobile] process.exit reel, code=' + code); });
process.exit = function (code) {
  const where = String(new Error().stack || '').split('\n').slice(2, 6).map(function (l) { return l.trim(); }).join(' | ');
  console.error('[mobile] process.exit(' + code + ') bloque : un process.exit tuerait toute l\'appli. Appelant : ' + where);
  // Si WhatsApp est connecté, le bot tourne toujours : on ne l'affiche pas comme arrêté.
  if (runtime.snapshot().connection !== 'open') runtime.setStatus('stopped', { code: code });
};

// Garde le event loop en vie meme sans socket (sinon le moteur Node se termine).
setInterval(function () { /* keepalive */ }, 2147483647);

// ---- Messages venant de l'interface ----
function on(ev, fn) {
  const reg = channel.on || channel.addListener;
  if (typeof reg === 'function') {
    reg.call(channel, ev, fn);
    console.log('[mobile] ecoute canal : ' + ev);
  } else {
    console.error('[mobile] impossible de ecouter ' + ev + ' : channel.on absent');
  }
}

on('pair:request', function (p) {
  console.log('[mobile] <-UI pair:request ' + JSON.stringify(p));
  const num = (p && p.number) || (p && p.args && p.args[0] && p.args[0].number) || (typeof p === 'string' ? p : '');
  runtime.requestPairing(num);
});
on('bot:status:get', function () {
  console.log('[mobile] <-UI bot:status:get');
  runtime.emitStatus();
});
on('sessions:list', function () {
  console.log('[mobile] <-UI sessions:list');
  runtime.emitSessions();
});
on('session:remove', function (p) {
  const num = String((p && p.number) || '').replace(/\D/g, '');
  console.log('[mobile] <-UI session:remove ' + num);
  if (!/^\d{6,15}$/.test(num)) {
    rawSend('pair:error', { message: 'Numero de session invalide.' });
    return;
  }
  try {
    // Coupe le socket AVANT de supprimer le dossier : évite la reconnexion automatique.
    if (typeof globalThis.__DJOUSSE_STOP_SESSION__ === 'function') globalThis.__DJOUSSE_STOP_SESSION__(num);
    safeRmDir(path.join(DATA, 'storage', 'sessions', num));
    runtime.removeSession(num);
    rawSend('session:removed', { number: num });
  } catch (e) {
    rawSend('pair:error', { message: 'Suppression impossible : ' + e.message });
  }
});
on('bot:logs:get', function () {
  console.log('[mobile] <-UI bot:logs:get (' + logs.length + ' lignes)');
  rawSend('bot:logs', { lines: logs });
});
on('session:reset', function () {
  console.log('[mobile] <-UI session:reset');
  try {
    ['sessions', 'auth_info_baileys', 'auth'].forEach(function (d) {
      safeRmDir(path.join(DATA, 'storage', d));
      safeRmDir(path.join(DATA, d));
    });
    fs.mkdirSync(path.join(DATA, 'storage', 'sessions'), { recursive: true });
    rawSend('session:reset:done', {});
    runtime.setStatus('needs_pairing');
  } catch (e) { rawSend('pair:error', { message: 'Reinitialisation impossible : ' + e.message }); }
});

function safeRmDir(p) {
  try {
    if (typeof fs.rmSync === 'function') fs.rmSync(p, { recursive: true, force: true });
    else if (fs.existsSync(p)) fs.rmdirSync(p, { recursive: true });
  } catch (e) { /* ignore */ }
}

// ---- API étendue pour le dashboard réel ----
let groupAllowlist = null;
let db = null;
let cmdHandler = null;
function lazyRefs() {
  if (!groupAllowlist) try { groupAllowlist = require('./src/lib/group-allowlist'); } catch (e) { console.error('[mobile] groupAllowlist:', e.message); }
  if (!db) try { db = require('./src/lib/database'); } catch (e) { console.error('[mobile] db:', e.message); }
  if (!cmdHandler) try { cmdHandler = require('./src/handlers/command-handler'); } catch (e) { console.error('[mobile] cmdHandler:', e.message); }
}

function currentSessionId() {
  const s = runtime.snapshot();
  return String(s.number || '').replace(/\D/g, '') || null;
}

on('groups:get', async function (p) {
  lazyRefs();
  const sid = String((p && p.sessionId) || currentSessionId() || 'default').replace(/\D/g, '') || 'default';
  if (!groupAllowlist) { rawSend('groups:list', { sessionId: sid, groups: [], error: 'Module indisponible' }); return; }
  try {
    const groups = groupAllowlist.getGroups(sid);
    rawSend('groups:list', { sessionId: sid, groups, summary: groupAllowlist.summary(sid) });
  } catch (e) { rawSend('groups:list', { sessionId: sid, groups: [], error: e.message }); }
});

on('groups:sync', async function (p) {
  lazyRefs();
  const sid = String((p && p.sessionId) || currentSessionId() || 'default').replace(/\D/g, '') || 'default';
  if (!groupAllowlist) { rawSend('groups:list', { sessionId: sid, groups: [], error: 'Indisponible' }); return; }
  try {
    let sock = null;
    try {
      const sessions = runtime.getSessions ? runtime.getSessions() : [];
      const entry = sessions.find(s => String(s.key) === sid || String(s.number) === sid);
      sock = entry && entry.sock;
    } catch (e) {}
    if (sock) await groupAllowlist.syncSessionGroups(sid, sock);
    const groups = groupAllowlist.getGroups(sid);
    rawSend('groups:list', { sessionId: sid, groups, summary: groupAllowlist.summary(sid), synced: true });
  } catch (e) { rawSend('groups:list', { sessionId: sid, groups: [], error: e.message }); }
});

on('groups:set', async function (p) {
  lazyRefs();
  const sid = String((p && p.sessionId) || currentSessionId() || 'default').replace(/\D/g, '') || 'default';
  const jid = String((p && p.jid) || (p && p.groupJid) || '').trim();
  const enabled = !!(p && p.enabled);
  if (!jid || !groupAllowlist) { rawSend('groups:set:result', { ok: false, error: 'Paramètres invalides' }); return; }
  try {
    const r = groupAllowlist.setGroupAuthorized(sid, jid, enabled);
    rawSend('groups:set:result', { ...r, jid, enabled });
    const groups = groupAllowlist.getGroups(sid);
    rawSend('groups:list', { sessionId: sid, groups, summary: groupAllowlist.summary(sid) });
  } catch (e) { rawSend('groups:set:result', { ok: false, error: e.message }); }
});


on('command:exec', async function (p) {
  lazyRefs();
  const jid = String((p && p.jid) || '').trim();
  const cmdName = String((p && p.command) || '').trim().toLowerCase();
  const argsString = String((p && p.args || '')).trim();
  if (!jid || !cmdName) { rawSend('command:exec:result', { ok:false, error:'Param?tres invalides' }); return; }
  try {
    const sid = String((p && p.sessionId) || currentSessionId() || '').replace(/\D/g, '');
    let sock = null;
    try {
      const sessions = runtime.getSessions ? runtime.getSessions() : [];
      const entry = sessions.find(s => String(s.key) === sid || String(s.number) === sid) || sessions[0];
      sock = entry && entry.sock;
    } catch (_) {}
    if (!sock) { rawSend('command:exec:result', { ok:false, error:'Socket indisponible' }); return; }
    if (!cmdHandler || !cmdHandler.commands) { rawSend('command:exec:result', { ok:false, error:'Registre commandes indisponible' }); return; }
    const cmd = cmdHandler.commands.get(cmdName);
    if (!cmd || !cmd.execute) { rawSend('command:exec:result', { ok:false, error:'Commande introuvable' }); return; }
    const args = argsString ? argsString.split(/\s+/) : [];
    const botJid = sock.user?.id || (sid + '@s.whatsapp.net');
    const m = {
      key: { remoteJid: jid, fromMe: true, id: 'APP' + Date.now(), participant: botJid },
      message: { extendedTextMessage: { text: '.' + cmdName + (argsString ? ' ' + argsString : '') } },
      pushName: 'App Owner'
    };
    await cmd.execute(sock, m, jid, args);
    rawSend('command:exec:result', { ok:true, command: cmdName });
  } catch (e) {
    rawSend('command:exec:result', { ok:false, error: e && e.message ? e.message : String(e) });
  }
});

on('modules:get', async function () {
  lazyRefs();
  try {
    const list = [];
    if (cmdHandler && cmdHandler.commands) {
      for (const [name, cmd] of cmdHandler.commands.entries()) {
        if (cmd && cmd.alias) continue; // skip alias entries if stored as such
        list.push({
          id: name,
          name: name,
          category: cmd.category || 'general',
          description: cmd.description || '',
          enabled: true,
          status: 'available'
        });
      }
    }
    // dedupe by name
    const seen = new Set();
    const uniq = list.filter(c => { if (seen.has(c.name)) return false; seen.add(c.name); return true; });
    rawSend('modules:list', { modules: uniq, total: uniq.length });
  } catch (e) { rawSend('modules:list', { modules: [], error: e.message }); }
});

const PROTECTION_CATALOG = [
  { key:'antilink', label:'Anti-lien', desc:'Bloque les liens (whitelist configurable).' },
  { key:'antispam', label:'Anti-spam', desc:'Détecte les messages répétés.' },
  { key:'antiflood', label:'Anti-flood', desc:'Limite les rafales de messages.' },
  { key:'antimedia', label:'Anti-média', desc:'Bloque médias non sollicités.' },
  { key:'antisticker', label:'Anti-sticker', desc:'Bloque les stickers.' },
  { key:'antivoice', label:'Anti-vocal', desc:'Bloque les notes vocales.' },
  { key:'antitag', label:'Anti-tag', desc:'Limite les mentions massives.' },
  { key:'antivirtex', label:'Anti-virtex', desc:'Bloque messages suspects/corrompus.' },
  { key:'antibadword', label:'Anti-mot interdit', desc:'Filtre mots interdits.' },
  { key:'antipoll', label:'Anti-sondage', desc:'Bloque les sondages.' },
  { key:'anticontact', label:'Anti-contact', desc:'Bloque le partage de contacts.' },
  { key:'antiforward', label:'Anti-transfert', desc:'Bloque les messages transférés.' },
  { key:'antistatus', label:'Anti-statut', desc:'Bloque les statuts de groupe.' },
  { key:'antibot', label:'Anti-bot', desc:'Bloque certains messages bot/API.' },
  { key:'antidocument', label:'Anti-document', desc:'Bloque les documents.' },
  { key:'antilive', label:'Anti-live', desc:'Bloque les invitations live.' }
];

on('protections:get', async function (p) {
    lazyRefs();
    const jid = String((p && p.jid) || '').trim();
    if (!jid) { rawSend('protections:list', { jid, protections: [], error: 'JID groupe manquant' }); return; }
    try {
      const settings = db ? db.getSetting(`protection_${jid}`, {}) : {};
      const list = PROTECTION_CATALOG.map(item => ({ ...item, enabled: Boolean(settings[item.key]) }));
      list.unshift({ key:'welcome', label:'Message de bienvenue', desc:'Envoie un message quand un membre rejoint.', enabled: db ? db.getSetting(`welcome_${jid}`, true) !== false : true, groupOption:true });
      list.unshift({ key:'goodbye', label:"Message d'au revoir", desc:'Envoie un message quand un membre quitte/est retire.', enabled: db ? db.getSetting(`goodbye_${jid}`, true) !== false : true, groupOption:true });
      rawSend('protections:list', { jid, protections: list });
    } catch (e) { rawSend('protections:list', { jid, protections: [], error: e.message }); }
  });

on('protections:set', async function (p) {
    lazyRefs();
    const jid = String((p && p.jid) || '').trim();
    const key = String((p && p.key) || '').trim();
    const enabled = !!(p && p.enabled);
    if (!jid || !key) { rawSend('protections:set:result', { ok:false, error:'Param?tres invalides' }); return; }
    const isGroupOption = key === 'welcome' || key === 'goodbye';
    if (!isGroupOption && !PROTECTION_CATALOG.find(x => x.key === key)) { rawSend('protections:set:result', { ok:false, error:'Protection inconnue' }); return; }
    try {
      if (!db) throw new Error('Database indisponible');
      if (isGroupOption) {
        db.setSetting(`${key}_${jid}`, enabled);
      } else {
        const settings = db.getSetting(`protection_${jid}`, {});
        settings[key] = enabled;
        db.setSetting(`protection_${jid}`, settings);
      }
      rawSend('protections:set:result', { ok:true, jid, key, enabled });
      const settings = db.getSetting(`protection_${jid}`, {});
      const list = PROTECTION_CATALOG.map(item => ({ ...item, enabled: Boolean(settings[item.key]) }));
      list.unshift({ key:'welcome', label:'Message de bienvenue', desc:'Envoie un message quand un membre rejoint.', enabled: db.getSetting(`welcome_${jid}`, true) !== false, groupOption:true });
      list.unshift({ key:'goodbye', label:"Message d'au revoir", desc:'Envoie un message quand un membre quitte/est retire.', enabled: db.getSetting(`goodbye_${jid}`, true) !== false, groupOption:true });
      rawSend('protections:list', { jid, protections: list });
    } catch (e) { rawSend('protections:set:result', { ok:false, error: e.message }); }
  });


const OWNER_SETTINGS_CATALOG = [
  { key:'autoread', label:'Lecture auto', desc:'Marque automatiquement les messages comme lus.', type:'db' },
  { key:'autotyping', label:'Frappe auto', desc:'Affiche "en train d\'?crire" automatiquement.', type:'db' },
  { key:'autorecording', label:'Enregistrement auto', desc:'Affiche "enregistrement audio" automatiquement.', type:'db' },
  { key:'anticall', label:'Anti-appel', desc:'Rejette automatiquement les appels entrants.', type:'db' },
  { key:'autoReadReceipts', label:'Accus?s de lecture auto', desc:'Envoie les accus?s de lecture automatiquement.', type:'db' },
  { key:'autostatus_view', label:'Voir statuts auto', desc:'Voit automatiquement les statuts WhatsApp.', type:'autostatus', field:'view' },
  { key:'autostatus_react', label:'R?agir aux statuts', desc:'R?agit automatiquement aux statuts WhatsApp.', type:'autostatus', field:'react' }
];

function readOwnerSettings() {
  lazyRefs();
  let as = {};
  try { as = require('./src/lib/autostatus').load() || {}; } catch (_) {}
  return OWNER_SETTINGS_CATALOG.map(item => {
    let enabled = false;
    if (item.type === 'db') enabled = !!(db && db.getSetting(item.key, false));
    else if (item.type === 'autostatus') enabled = item.field === 'view' ? as.view !== false : as.react !== false;
    return { key:item.key, label:item.label, desc:item.desc, enabled };
  });
}

on('owner:settings:get', async function () {
  try { rawSend('owner:settings:list', { settings: readOwnerSettings() }); }
  catch (e) { rawSend('owner:settings:list', { settings: [], error: e.message }); }
});

on('owner:settings:set', async function (p) {
  lazyRefs();
  const key = String((p && p.key) || '').trim();
  const enabled = !!(p && p.enabled);
  const item = OWNER_SETTINGS_CATALOG.find(x => x.key === key);
  if (!item) { rawSend('owner:settings:set:result', { ok:false, error:'Param?tre inconnu' }); return; }
  try {
    if (item.type === 'db') {
      if (!db) throw new Error('Database indisponible');
      db.setSetting(key, enabled);
    } else if (item.type === 'autostatus') {
      const lib = require('./src/lib/autostatus');
      const cfg = lib.load() || {};
      cfg[item.field] = enabled;
      lib.save(cfg);
    }
    rawSend('owner:settings:set:result', { ok:true, key, enabled });
    rawSend('owner:settings:list', { settings: readOwnerSettings() });
  } catch (e) { rawSend('owner:settings:set:result', { ok:false, error: e.message }); }
});

let rights = null;
function lazyRights() { if (!rights) { try { rights = require('./src/lib/rights'); } catch (e) { rights = null; } } return rights; }

on('premium:get', async function () {
  lazyRefs();
  try {
    const R = lazyRights();
    const status = R ? R.getPublicStatus() : { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false, aiCredits: 0, expiresAt: null };
    rawSend('premium:status', status);
  } catch (e) { rawSend('premium:status', { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false, error: e.message }); }
});

on('rights:get', async function () {
  lazyRefs();
  try {
    const R = lazyRights();
    const status = R ? R.getPublicStatus() : { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false, aiCredits: 0, expiresAt: null };
    rawSend('rights:status', status);
  } catch (e) { rawSend('rights:status', { plan: 'FREE', error: e.message }); }
});

on('premium:set', async function (p) {
  lazyRefs();
  try {
    // Paiements réels non activés: on ne peut pas accorder un plan payant via l'UI/bridge.
    const R = lazyRights();
    const status = R ? R.getPublicStatus() : { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false };
    rawSend('premium:status', { ...status, note: 'payments_not_activated' });
  } catch (e) { rawSend('premium:status', { plan: 'FREE', active: true, paymentsActivated: false, billingEnabled: false, error: e.message }); }
});

on('bot:stats:get', async function () {
  lazyRefs();
  try {
    const snap = runtime.snapshot();
    const sid = currentSessionId();
    let groups = { total: 0, authorized: 0, ignored: 0 };
    if (sid && groupAllowlist) try { groups = groupAllowlist.summary(sid); } catch (e) {}
    let commandsTotal = 0;
    if (cmdHandler && cmdHandler.commands) commandsTotal = cmdHandler.commands.size || 0;
    rawSend('bot:stats', {
      status: snap.status,
      connection: snap.connection,
      number: snap.number,
      uptimeMs: process.uptime() * 1000,
      sessions: runtime.sessionCount ? runtime.sessionCount() : 0,
      commandsTotal,
      groups,
      nodeVersion: process.version,
      platform: process.platform
    });
  } catch (e) { rawSend('bot:stats', { error: e.message }); }
});

globalThis.__DJOUSSE_MOBILE__ = runtime;

console.log('[mobile] envoi node:ready');
rawSend('node:ready', { node: process.version, data: DATA, platform: process.platform, arch: process.arch });
runtime.setStatus('starting');

/* Auto-test FFmpegKit declenche uniquement par un fichier marqueur :
   <BOT_DATA_DIR>/ffmpeg-selftest. Sert a valider le pont natif sur un
   vrai telephone sans envoyer de commande WhatsApp. */
function maybeFfmpegSelfTest() {
  const marker = path.join(DATA, 'ffmpeg-selftest');
  if (!fs.existsSync(marker)) return;

  let args = ['-version'];
  try {
    const raw = fs.readFileSync(marker, 'utf8').trim();
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) args = parsed;
    }
  } catch (e) {
    console.error('[ffmpeg-selftest] args invalides : ' + e.message);
  }
  try { fs.unlinkSync(marker); } catch (e) { /* ignore */ }

  const safeArgs = args.map(function (a) { return String(a).replace(/__DATA__/g, DATA); });

  setTimeout(async function () {
    try {
      const ff = require('./lib/ffmpeg-wrapper');
      console.log('[ffmpeg-selftest] binding=' + (ff.getNativeBinding() ? 'oui' : 'non'));
      console.log('[ffmpeg-selftest] args=' + JSON.stringify(safeArgs));
      const out = await ff.runFfmpeg(safeArgs, 120000);
      console.log('[ffmpeg-selftest] OK ' + String(out).split('\n').slice(0, 6).join(' | '));
    } catch (e) {
      console.error('[ffmpeg-selftest] KO ' + ((e && e.stack) || e));
    }
  }, 2000);
}
maybeFfmpegSelfTest();

/* Auto-test YouTube, declenche par <BOT_DATA_DIR>/yt-selftest.
   Permet de verifier .play (module + telechargement + conversion) sur Android
   sans envoyer de message WhatsApp. */
function maybeYtSelfTest() {
  const marker = path.join(DATA, 'yt-selftest');
  if (!fs.existsSync(marker)) return;

  let target = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  try {
    const raw = fs.readFileSync(marker, 'utf8').trim();
    if (raw) target = raw;
  } catch (e) { /* valeur par defaut */ }
  try { fs.unlinkSync(marker); } catch (e) { /* ignore */ }

  setTimeout(async function () {
    try {
      const yt = require('./src/lib/yt-download');
      console.log('[yt-selftest] cible=' + target);
      const result = await yt.ytAudio(target);
      console.log('[yt-selftest] OK title=' + result.title +
        ' mime=' + result.mimetype +
        ' ext=' + result.ext +
        ' size=' + (result.buffer && result.buffer.length));
    } catch (e) {
      console.error('[yt-selftest] KO ' + ((e && e.stack) || e));
    }
  }, 3000);
}
maybeYtSelfTest();

/* Auto-test .ytmp4, declenche par <BOT_DATA_DIR>/yt-video-selftest.
   Verifie le telechargement video, le muxage puis la conversion H.264 exacte
   utilisee par la commande .ytmp4, sans envoyer de message WhatsApp. */
function maybeYtVideoSelfTest() {
  const marker = path.join(DATA, 'yt-video-selftest');
  if (!fs.existsSync(marker)) return;

  let target = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  try {
    const raw = fs.readFileSync(marker, 'utf8').trim();
    if (raw) target = raw;
  } catch (e) { /* valeur par defaut */ }
  try { fs.unlinkSync(marker); } catch (e) { /* ignore */ }

  setTimeout(async function () {
    const inPath = path.join(DATA, 'ytv-selftest-in.mp4');
    const outPath = path.join(DATA, 'ytv-selftest-out.mp4');
    try {
      const yt = require('./src/lib/yt-download');
      const ff = require('./lib/ffmpeg-wrapper');
      console.log('[yt-video-selftest] cible=' + target);
      const result = await yt.ytVideo(target);
      fs.writeFileSync(inPath, result.buffer);

      await ff.runFfmpeg([
        '-y',
        '-i', inPath,
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-movflags', '+faststart',
        outPath
      ], 180000);

      const converted = fs.readFileSync(outPath);
      console.log('[yt-video-selftest] OK title=' + result.title +
        ' mime=' + result.mimetype +
        ' source=' + (result.buffer && result.buffer.length) +
        ' mp4=' + converted.length);
    } catch (e) {
      console.error('[yt-video-selftest] KO ' + ((e && e.stack) || e));
    } finally {
      try { if (fs.existsSync(inPath)) fs.unlinkSync(inPath); } catch (e) {}
      try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch (e) {}
    }
  }, 3000);
}
maybeYtVideoSelfTest();

// ---- Baileys 7 est un module ESM : require() echoue sur Node 18 (ERR_REQUIRE_ESM) ----
// On le charge avec import() puis on le sert a tous les require('@whiskeysockets/baileys') du bot.
async function prepareBaileys() {
  const Module = require('module');
  try {
    require('@whiskeysockets/baileys');
    console.log('[mobile] Baileys charge via require (CommonJS)');
    return;
  } catch (e) {
    console.log('[mobile] require(Baileys) a echoue : code=' + (e && e.code) + ' message=' + ((e && e.message) || e));
    if (!e || e.code !== 'ERR_REQUIRE_ESM') { console.error('[mobile] Baileys illisible :', (e && e.stack) || e); throw e; }
  }
  console.log('[mobile] import() de Baileys en cours...');
  let ns;
  try {
    ns = await import('@whiskeysockets/baileys');
  } catch (ie) {
    console.error('[mobile] import(Baileys) a echoue :', (ie && ie.stack) || ie);
    throw ie;
  }
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === '@whiskeysockets/baileys') return ns;
    return origLoad.apply(this, arguments);
  };
  console.log('[mobile] Baileys ESM charge via import() : default=' + (typeof ns.default) + ' exports=' + Object.keys(ns).length);
}

// ---- Demarrage du bot ----
console.log('[mobile] preparation de Baileys...');
prepareBaileys()
  .then(function () {
    console.log('[mobile] chargement de index.js...');
    return import(pathToFileURL(path.join(__dirname, 'index.js')).href);
  })
  .then(function () {
    console.log('[mobile] bot charge avec succes ; startSession=' + (typeof globalThis.__DJOUSSE_START_SESSION__));
    setTimeout(function () {
      if (runtime.sessionCount() === 0 && (runtime.getStatus() === 'starting' || runtime.getStatus() === 'idle')) {
        runtime.setStatus('needs_pairing');
      }
    }, 4000);
  })
  .catch(function (e) {
    console.error('[mobile] ECHEC DEMARRAGE BOT :', (e && e.stack) || e);
    try { rawSend('bot:fatal', { message: String((e && e.message) || e) }); } catch (_) {}
  })
  .catch(function (e) {
    console.error('[mobile] ECHEC chargement du bot :', (e && e.stack) || e);
    runtime.setStatus('crashed', { message: String((e && e.message) || e) });
  });

// Test sur PC : $env:TEST_PAIR_NUMBER="237..." puis node main.cjs
if (!realBridge && process.env.TEST_PAIR_NUMBER) {
  setTimeout(function () { runtime.requestPairing(process.env.TEST_PAIR_NUMBER); }, 5000);
}
