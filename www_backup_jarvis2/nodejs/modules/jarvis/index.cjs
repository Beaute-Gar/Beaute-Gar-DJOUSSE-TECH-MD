'use strict';

/**
 * Jarvis — assistant IA personnel de DJOUSSE TECH MD.
 * Point d'entrée unique du module. Chargé paresseusement (premier message ou
 * premier appel) : le démarrage du bot n'est pas ralenti.
 *
 * Branchement :
 *  - index.js : handleIncoming({ sock, msg, sessionId }) après le traitement
 *    des commandes (mot d'éveil « jarvis, … » + messages vocaux).
 *  - src/commandes/11-assistant/* : runTool(name, ctx) et route(ctx).
 *  - main.cjs : événements d'interface (config, test, mémoire, briefing).
 */

const config = require('./config.cjs');
const providers = require('./providers.cjs');
const memory = require('./memory.cjs');
const tools = require('./tools.cjs');
const router = require('./router.cjs');
const scheduler = require('./scheduler.cjs');
const voice = require('./voice.cjs');

let ctxRef = null; // { getSock, currentSessionId, pushEvent }

function lazyDb() { try { return require('../../src/lib/database'); } catch (e) { return null; } }

function init(ctx) {
  ctxRef = ctx || {};
  scheduler.init({ getSock: ctxRef.getSock, currentSessionId: ctxRef.currentSessionId, pushEvent: ctxRef.pushEvent });
}

/* --------------------------- Limites de débit ---------------------------- */

const hits = new Map(); // userId -> [timestamps]
let lastReplyAt = 0;

function rateLimited(userId, cfg) {
  const now = Date.now();
  if (now - lastReplyAt < cfg.minGapMs) return true;
  const arr = (hits.get(userId) || []).filter((t) => now - t < 60000);
  if (arr.length >= (cfg.maxPerMinute || 6)) { hits.set(userId, arr); return true; }
  arr.push(now);
  hits.set(userId, arr);
  return false;
}

/* ------------------------------ Extraction ------------------------------- */

function messageText(msg) {
  const m = msg && msg.message;
  if (!m) return '';
  const c = m.ephemeralMessage && m.ephemeralMessage.message ? m.ephemeralMessage.message : m;
  return String(
    c.conversation ||
    (c.extendedTextMessage && c.extendedTextMessage.text) ||
    (c.imageMessage && c.imageMessage.caption) ||
    (c.videoMessage && c.videoMessage.caption) ||
    ''
  ).trim();
}

function isAudio(msg) {
  const m = msg && (msg.message.ephemeralMessage ? msg.message.ephemeralMessage.message : msg.message);
  return Boolean(m && (m.audioMessage || (m.documentMessage && /audio/i.test(m.documentMessage.mimetype || ''))));
}

function isImage(msg) {
  const m = msg && (msg.message.ephemeralMessage ? msg.message.ephemeralMessage.message : msg.message);
  return Boolean(m && m.imageMessage);
}

const WAKE_RE = /^(?:ok\s+)?jarvis\b[\s,:;]*/i;

/* -------------------------- Message vocal entrant ------------------------ */

async function handleVoice(sock, msg, chatJid, sessionId) {
  const cfg = config.get();
  if (!cfg.enabled || !cfg.tools.voice) return false;
  const db = lazyDb();
  try {
    const dl = require('@whiskeysockets/baileys').downloadMediaMessage;
    const buffer = await dl(msg, 'buffer', {}, { logger: undefined, reuploadRequest: sock.updateMediaMessage });
    const t = await voice.transcribe(buffer, 'audio/ogg');
    if (!t.ok) {
      if (t.text) await sock.sendMessage(chatJid, { text: t.text });
      return true;
    }
    memory.pushShort(chatJid, 'user', t.text);
    const r = await router.route({ text: t.text, chatJid, userId: (msg.key && msg.key.participant) || chatJid });
    memory.pushShort(chatJid, 'jarvis', r.text || '');
    if (r.text) await sock.sendMessage(chatJid, { text: '(' + t.text + ')\n\n' + r.text });
    if (r.image) {
      try { await sock.sendMessage(chatJid, { image: { url: r.image }, caption: r.caption || '' }); } catch (_) {}
    }
    return true;
  } catch (e) {
    return false;
  }
}

/* ------------------------- Image citée pour .vision ---------------------- */

async function quotedImageBuffer(sock, msg) {
  try {
    const ctx = msg.message && msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo;
    const q = ctx && ctx.quotedMessage;
    if (!q || !q.imageMessage) return null;
    const dl = require('@whiskeysockets/baileys').downloadMediaMessage;
    const fake = { key: (ctx && ctx.stanzaId) ? { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant } : msg.key, message: q };
    const buf = await dl(fake, 'buffer', {}, { reuploadRequest: sock.updateMediaMessage });
    return { buffer: buf, mime: q.imageMessage.mimetype || 'image/jpeg' };
  } catch (e) {
    return null;
  }
}

async function currentImageBuffer(sock, msg) {
  try {
    if (!isImage(msg)) return null;
    const dl = require('@whiskeysockets/baileys').downloadMediaMessage;
    const buf = await dl(msg, 'buffer', {}, { reuploadRequest: sock.updateMediaMessage });
    const m = msg.message.imageMessage || {};
    return { buffer: buf, mime: m.mimetype || 'image/jpeg' };
  } catch (e) {
    return null;
  }
}

/* --------------------------- Message entrant ----------------------------- */

/**
 * Appelé pour CHAQUE message entrant (après le traitement des commandes).
 * @returns {Promise<boolean>} true si Jarvis a pris en charge le message.
 */
async function handleIncoming(opts) {
  const sock = opts && opts.sock;
  const msg = opts && opts.msg;
  const sessionId = opts && opts.sessionId;
  if (!sock || !msg || !msg.message) return false;
  if (msg.key && msg.key.fromMe) return false;
  const chatJid = msg.key && msg.key.remoteJid;
  if (!chatJid || chatJid === 'status@broadcast') return false;
  if (chatJid.endsWith('@newsletter')) return false;

  const cfg = config.get();
  if (!cfg.enabled) return false;

  const text = messageText(msg);

  // Message vocal
  if (!text && isAudio(msg)) {
    if (rateLimited((msg.key && msg.key.participant) || chatJid, cfg)) return false;
    return handleVoice(sock, msg, chatJid, sessionId);
  }
  if (!text) return false;

  // Les commandes préfixées restent du ressort du gestionnaire de commandes.
  const prefix = (() => { try { return require('../../src/config/config').prefix || '.'; } catch (e) { return '.'; } })();
  if (text.startsWith(prefix)) return false;

  // Mot d'éveil obligatoire hors commandes
  const m = text.match(WAKE_RE);
  if (!m) return false;
  if (!cfg.wakeWord) return false;

  const db = lazyDb();
  const isGroup = chatJid.endsWith('@g.us');

  if (isGroup) {
    // Désactivé par défaut dans chaque groupe : interrupteur "Assistant IA".
    let enabledHere = false;
    try { enabledHere = Boolean(db && db.getSetting('jarvis_' + chatJid, false)); } catch (e) {}
    if (!enabledHere) return false;
  }

  const userId = (msg.key && (msg.key.participant || msg.key.remoteJid)) || chatJid;
  if (rateLimited(userId, cfg)) {
    // Silence poli : on ne spamme pas en cas de limite.
    return true;
  }
  lastReplyAt = Date.now();

  const question = text.slice(m[0].length).trim() || text;
  memory.pushShort(chatJid, 'user', question);
  const r = await router.route({ text: question, chatJid, userId });
  memory.pushShort(chatJid, 'jarvis', r.text || '');

  try {
    if (r.image) {
      await sock.sendMessage(chatJid, { image: { url: r.image }, caption: r.caption || '' });
    } else if (r.text) {
      await sock.sendMessage(chatJid, { text: r.text });
    }
  } catch (e) { /* envoi impossible */ }

  if (ctxRef && ctxRef.pushEvent && r.tool) {
    ctxRef.pushEvent('jarvis', r.ok ? 'ok' : 'err', 'Assistant : ' + (r.tool || 'ia'), (question || '').slice(0, 60));
  }
  return true;
}

/* ------------------------- Aide (liste des outils) ----------------------- */

function helpText() {
  const enabled = (n) => tools.isEnabled(n);
  const lines = [
    'Voici ce que je sais faire :',
    enabled('heure') ? '- .jarvis quelle heure est-il' : null,
    enabled('meteo') ? '- .meteo <ville> — la météo' : null,
    enabled('actus') ? '- .actus — les grandes actualités' : null,
    enabled('recherche') ? '- .recherche <sujet> — chercher sur le web' : null,
    enabled('image') ? '- .image <description> — créer une image' : null,
    enabled('vision') ? '- .vision (en réponse à une image) — la décrire' : null,
    enabled('resume') ? '- .resume <texte ou lien> — faire un résumé' : null,
    enabled('traduire') ? '- .traduire <langue> <texte> — traduire' : null,
    enabled('rappels') ? '- .rappel <quand> <quoi> — vous rappeler quelque chose' : null,
    enabled('memory') ? '- .memoriser <info> — retenir une info ; .oublier pour effacer' : null,
    '- .briefing — votre résumé du jour',
    '- Ou « jarvis, … » dans un groupe où l\'assistant est activé'
  ].filter(Boolean);
  lines.push('Activez-moi groupe par groupe dans Mes Groupes → Protections.');
  return lines.join('\n');
}

module.exports = {
  init,
  handleIncoming,
  route: router.route,
  runTool: tools.runTool,
  helpText,
  quotedImageBuffer,
  currentImageBuffer,
  getConfig: () => config.get(),
  setConfig: (p) => config.set(p),
  publicView: () => config.publicView(),
  testProvider: providers.testProvider,
  averageLatency: providers.averageLatency,
  memoryList: () => memory.list(),
  memoryAdd: memory.add,
  memoryForget: memory.forget,
  memoryForgetAll: memory.forgetAll,
  toolsList: tools.listPublic,
  scheduler
};
