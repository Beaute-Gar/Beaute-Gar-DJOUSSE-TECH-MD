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

// Phase 20 : Gestion intelligente des groupes et Allowlist
const groupAllowlist = require('./src/lib/group-allowlist');
on('groups:list', function (p) {
  const sessionId = (p && p.sessionId) || 'default';
  const list = groupAllowlist.getGroups(sessionId);
  rawSend('groups:list', { sessionId, groups: list });
});

on('groups:sync', async function (p) {
  const sessionId = (p && p.sessionId) || 'default';
  let sock = null;
  try {
    const mainBot = require('./index');
    if (mainBot && typeof mainBot.getSocket === 'function') {
      sock = mainBot.getSocket(sessionId);
    }
  } catch (_) {}
  const list = await groupAllowlist.syncSessionGroups(sessionId, sock);
  rawSend('groups:synced', { sessionId, groups: list });
});

on('groups:set', function (p) {
  const { sessionId = 'default', groupJid, enabled } = p || {};
  groupAllowlist.setGroupAuthorized(sessionId, groupJid, enabled);
  rawSend('groups:updated', { sessionId, groupJid, enabled });
});

on('modules:group:set', function (p) {
  const { sessionId = 'default', moduleId, groupJid, enabled } = p || {};
  groupAllowlist.setModuleAuthorizedForGroup(sessionId, moduleId, groupJid, enabled);
  rawSend('modules:group:updated', { sessionId, moduleId, groupJid, enabled });
});

function safeRmDir(p) {
  try {
    if (typeof fs.rmSync === 'function') fs.rmSync(p, { recursive: true, force: true });
    else if (fs.existsSync(p)) fs.rmdirSync(p, { recursive: true });
  } catch (e) { /* ignore */ }
}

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
  const ns = await import('@whiskeysockets/baileys');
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
    console.error('[mobile] ECHEC chargement du bot :', (e && e.stack) || e);
    runtime.setStatus('crashed', { message: String((e && e.message) || e) });
  });

// Test sur PC : $env:TEST_PAIR_NUMBER="237..." puis node main.cjs
if (!realBridge && process.env.TEST_PAIR_NUMBER) {
  setTimeout(function () { runtime.requestPairing(process.env.TEST_PAIR_NUMBER); }, 5000);
}
