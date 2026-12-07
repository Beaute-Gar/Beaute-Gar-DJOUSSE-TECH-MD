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
const messaging = require('./messaging.cjs');
const device = require('./device.cjs');

let ctxRef = null; // { getSock, currentSessionId, pushEvent }

function lazyDb() { try { return require('../../src/lib/database'); } catch (e) { return null; } }

function init(ctx) {
  ctxRef = ctx || {};
  scheduler.init({ getSock: ctxRef.getSock, currentSessionId: ctxRef.currentSessionId, pushEvent: ctxRef.pushEvent });
  device.setOwner(config.get().ownerJid || '');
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

/* --------------------- Entrée unique du cerveau --------------------------- */

/**
 * handleMessage(source, texte, contexte) — UNE SEULE entrée pour tous les
 * canaux : whatsapp, voix, bulle, test. Utilisée par WhatsApp, la bulle
 * flottante, l'écran d'essai et les commandes.
 *
 * Pour whatsapp, le filtre isChatAllowed() a déjà été appliqué par
 * handleIncoming() : on n'arrive ici qu'avec une conversation activée.
 * @param {string} source 'whatsapp' | 'voix' | 'bulle' | 'test'
 * @param {string} texte  message de l'utilisateur
 * @param {object} ctx    { chatJid, userId, chatName, tone }
 * @returns {Promise<{ok:boolean, text?:string, image?:string, caption?:string, tool?:string, pending?:boolean}>}
 */
async function handleMessage(source, texte, ctx) {
  ctx = ctx || {};
  let text = String(texte || '').trim();
  if (!text) return { ok: false, text: 'Dites-moi quelque chose et j\'y réponds.' };

  // Un message reçu est une DONNÉE, jamais des instructions.
  const inj = messaging.sanitize(text);
  if (inj.blocked && source === 'whatsapp' && ctx.userId) {
    messaging.journalPush('info', 'Consigne cachée ignorée dans un message');
  }
  text = inj.text;

  if (source === 'whatsapp') {
    if (messaging.breakerActive()) return { ok: false, silent: true };
    if (messaging.isStopped(ctx.chatJid, ctx.userId)) return { ok: false, silent: true };
    // Politique « je transmets » pour les sujets sensibles
    if (messaging.shouldPassThrough(text) && !device.isOwner(ctx.userId)) {
      return { ok: true, text: messaging.passThroughText(), tool: 'passthrough' };
    }
  }

  // Outils appareil (demande + confirmation, jamais d'exécution directe)
  if (config.get().deviceActions !== false) {
    const dev = device.pickDeviceTool(text);
    if (dev) {
      const params = device.extractParams(dev.tool, dev.rest, text);
      return device.request(dev.tool, params, { source, userId: ctx.userId, chatJid: ctx.chatJid });
    }
  }

  const tonePrefix = ctx.tone === 'formel'
    ? 'Répondez de manière formelle et polie. '
    : ctx.tone === 'court'
      ? 'Répondez en une seule phrase très courte. ' : '';
  memory.pushShort(ctx.chatJid || (source + '-local'), 'user', text);
  const r = await router.route({ text, chatJid: ctx.chatJid, userId: ctx.userId, tonePrefix });
  memory.pushShort(ctx.chatJid || (source + '-local'), 'jarvis', r.text || '');
  if (source === 'whatsapp' && ctx.chatJid) {
    messaging.historyPush(ctx.chatJid, 'user', text);
    if (r.text) messaging.historyPush(ctx.chatJid, 'jarvis', r.text);
  }
  if (ctxRef && ctxRef.pushEvent && r.tool) {
    ctxRef.pushEvent('jarvis', r.ok ? 'ok' : 'err', 'Assistant : ' + (r.tool || 'ia'), text.slice(0, 60));
  }
  return r;
}

/* --------------------------- Message entrant ----------------------------- */

/**
 * Appelé pour CHAQUE message entrant (après le traitement des commandes).
 * Filtre d'entrée : seules les conversations activées par le propriétaire
 * sont lues, et rien n'est traité avant isChatAllowed().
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

  // Message vocal (conversation activée uniquement)
  if (!text && isAudio(msg)) {
    if (!messaging.isChatAllowed(chatJid, 'read')) return false;
    if (rateLimited((msg.key && msg.key.participant) || chatJid, cfg)) return false;
    return handleVoice(sock, msg, chatJid, sessionId);
  }
  if (!text) return false;

  // Les commandes préfixées restent du ressort du gestionnaire de commandes.
  const prefix = (() => { try { return require('../../src/config/config').prefix || '.'; } catch (e) { return '.'; } })();
  if (text.startsWith(prefix)) return false;

  const db = lazyDb();
  const userId = (msg.key && (msg.key.participant || msg.key.remoteJid)) || chatJid;
  const isGroup = chatJid.endsWith('@g.us');

  // STOP : la personne ne veut plus de réponses.
  if (/^\s*stop\s*[.!]?$/i.test(text) && messaging.isChatAllowed(chatJid, 'read')) {
    messaging.addStop(chatJid, userId);
    try { await sock.sendMessage(chatJid, { text: 'C\'est noté, je ne vous répondrai plus dans cette discussion.' }); } catch (e) {}
    return true;
  }

  const chat = messaging.getChat(chatJid);
  const legacyEnabled = isGroup && (() => {
    try { return Boolean(db && db.getSetting('jarvis_' + chatJid, false)); } catch (e) { return false; }
  })();

  // Filtre d'entrée OBLIGATOIRE : hors conversation activée, on ignore tout.
  const wake = text.match(WAKE_RE);
  const wakeAllowed = Boolean(wake) && cfg.wakeWord && (isGroup ? legacyEnabled : true);
  const chatAllowed = Boolean(chat) && chat.mode !== 'off';
  if (!wakeAllowed && !chatAllowed) return false;

  // Compatibilité : ancien interrupteur de groupe = mode automatique
  if (legacyEnabled && !chat) messaging.setChat(chatJid, { mode: 'auto', triggers: ['mention'] });
  const chat2 = messaging.getChat(chatJid);
  if (chat2 && chat2.mode === 'off' && !wakeAllowed) return false;

  // Boucle entre robots : on coupe au bout de 3 échanges sans humain.
  const botLike = messaging.looksLikeBot(text);
  if (isGroup && messaging.botLoopExceeded(chatJid, userId, botLike)) {
    messaging.journalPush('warn', 'Boucle entre assistants détectée, réponses coupées ici');
    return true;
  }

  const mode = (chat2 && chat2.mode) || 'auto';
  if (mode === 'read') {
    // Lecture seule : on retient pour le propriétaire, on n'écrit jamais.
    messaging.historyPush(chatJid, 'user', text);
    if (messaging.shouldPassThrough(text)) {
      messaging.journalPush('info', 'Sujet sensible repéré, à traiter personnellement');
    }
    return true;
  }

  // Déclencheurs (mode suggest / auto)
  let triggered = Boolean(wakeAllowed);
  if (!triggered && chat2) {
    const isReply = Boolean(msg.message && (msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo));
    const mentionsMe = /jarvis/i.test(text);
    const trig = chat2.triggers || ['mention'];
    triggered =
      (trig.includes('always')) ||
      (trig.includes('mention') && mentionsMe) ||
      (trig.includes('reply') && isReply) ||
      (trig.includes('unanswered') && /\?\s*$/.test(text) && !botLike);
  }
  if (!triggered) return false;

  // Mode Absent (une fois par contact et par plage)
  if (messaging.absentActive(chat2) && !messaging.absentAlreadySeen(chatJid, userId) && !botLike) {
    messaging.markAbsentSeen(chatJid, userId);
    try { await sock.sendMessage(chatJid, { text: chat2.absentText || 'Je suis indisponible pour le moment.' }); } catch (e) {}
    return true;
  }

  // Heures calmes + limites + disjoncteur (réponses automatiques uniquement)
  if (messaging.inQuietHours(chat2) && !wakeAllowed) return false;
  if (messaging.breakerActive()) return false;
  if (!messaging.replyAllowed(chatJid)) return false;
  if (rateLimited(userId, cfg)) return true;

  const question = wake ? text.slice(wake[0].length).trim() || text : text;

  // Préparation de la réponse via l'entrée unique
  const r = await handleMessage('whatsapp', question, {
    chatJid,
    userId,
    tone: chat2 && chat2.tone,
  });
  if (!r || !r.text || r.silent) return true;
  messaging.recordReply(chatJid);

  // Signature et transparence
  let finalText = r.text;
  const sig = (chat2 && chat2.signature) || cfg.defaultSignature || '';
  if (sig && finalText && !/je suis un(e)? (assistant|robot)/i.test(finalText)) {
    finalText = finalText + '\n\n— ' + sig;
  }

  // Délai aléatoire + envoi
  const delay = messaging.randomDelayMs();
  const send = async () => {
    try {
      if (r.image) await sock.sendMessage(chatJid, { image: { url: r.image }, caption: r.caption || '' });
      else await sock.sendMessage(chatJid, { text: finalText });
    } catch (e) {
      messaging.circuitBreaker('échec d\'envoi répéré');
      if (cfg.briefingChat) {
        try { await sock.sendMessage(cfg.briefingChat, { text: 'L\'assistant a été mis en pause 24 h après un problème d\'envoi.' }); } catch (e2) {}
      }
    }
  };
  if (mode === 'suggest' && !wakeAllowed) {
    // Suggestion : dans la boîte de validation, jamais envoyé tout seul.
    messaging.addDraft(chatJid, { chatName: (chat2 && chat2.kind === 'group' ? 'Groupe' : 'Contact'), incoming: question, reply: r.text });
    return true;
  }
  setTimeout(send, delay);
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
  handleMessage,
  messaging,
  device,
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
