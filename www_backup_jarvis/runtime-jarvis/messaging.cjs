'use strict';

/**
 * messaging.cjs — messagerie contrôlée de Jarvis (Partie F).
 *
 * Règle absolue : AUCUNE conversation n'est lue par défaut. Seules les
 * conversations que le propriétaire a activées (groupes ou contacts privés)
 * passent le filtre isChatAllowed(), et toujours AVANT tout traitement.
 *
 * Stockage (base locale du bot) :
 *  - jarvis_chats   : réglages par conversation { mode, triggers, tone, ... }
 *  - jarvis_stop    : personnes ayant écrit STOP (ne plus répondre)
 *  - jarvis_drafts  : brouillons en attente de validation (boîte de validation)
 *  - jarvis_posts   : publications planifiées
 *  - jarvis_history : historique court des conversations activées (purge auto)
 *  - jarvis_journal : journal d'activité (événements, jamais le contenu)
 *  - jarvis_guard   : état du disjoncteur + compteurs de limites
 */

const DAY = 24 * 60 * 60 * 1000;

function lazyDb() { try { return require('../../src/lib/database'); } catch (e) { return null; } }

function read(key, fallback) {
  const db = lazyDb();
  try { const v = db && db.getSetting(key, null); return v == null ? fallback : v; } catch (e) { return fallback; }
}
function write(key, value) {
  const db = lazyDb();
  try { if (db) db.setSetting(key, value); } catch (e) {}
}

/* ----------------------------- Conversations ------------------------------ */

const MODES = ['off', 'read', 'suggest', 'auto'];

function defaultChat(jid) {
  return {
    jid,
    mode: 'off',                 // off | read | suggest | auto
    kind: jid && jid.endsWith('@g.us') ? 'group' : 'contact',
    triggers: ['mention'],       // mention | reply | unanswered | always
    tone: 'amical',              // formel | amical | court
    signature: '',               // signature des réponses automatiques
    quietStart: '22:00',         // heures calmes
    quietEnd: '07:00',
    quietEnabled: true,
    absentUntil: 0,              // mode « Absent » (timestamp)
    absentText: 'Je suis indisponible pour le moment, vous aurez une réponse bientôt.',
    retentionDays: 7,
    pausedUntil: 0               // « Pause 1 h »
  };
}

function chatsMap() { return read('jarvis_chats', {}); }
function saveChats(m) { write('jarvis_chats', m); }

function getChat(jid) {
  const m = chatsMap();
  return m[jid] ? Object.assign(defaultChat(jid), m[jid]) : null;
}

function setChat(jid, patch) {
  const m = chatsMap();
  const cur = m[jid] || defaultChat(jid);
  const next = Object.assign(cur, patch || {});
  if (patch && patch.triggers && !Array.isArray(patch.triggers)) next.triggers = ['mention'];
  m[jid] = next;
  saveChats(m);
  if (patch && patch.mode && patch.mode === 'off') purgeChat(jid);
  return next;
}

function removeChat(jid) {
  const m = chatsMap();
  delete m[jid];
  saveChats(m);
  purgeChat(jid);
}

function purgeChat(jid) {
  const h = read('jarvis_history', {});
  delete h[jid];
  write('jarvis_history', h);
  const d = read('jarvis_drafts', []);
  write('jarvis_drafts', d.filter((x) => x.jid !== jid));
  const p = read('jarvis_posts', []);
  write('jarvis_posts', p.filter((x) => x.jid !== jid));
  journal('info', 'Conversation retirée de la liste, historique effacé');
}

function listChats(filter) {
  const m = chatsMap();
  let arr = Object.keys(m).map((j) => getChat(j));
  if (filter === 'group') arr = arr.filter((c) => c.kind === 'group');
  if (filter === 'contact') arr = arr.filter((c) => c.kind === 'contact');
  if (filter && MODES.includes(filter)) arr = arr.filter((c) => c.mode === filter);
  return arr;
}

/* ------------------------- STOP (ne plus répondre) ------------------------ */

function stopMap() { return read('jarvis_stop', {}); }

function isStopped(jid, userId) {
  const s = stopMap();
  return Boolean(s[jid + '|' + userId] || s[jid + '|*']);
}
function addStop(jid, userId) {
  const s = stopMap();
  s[jid + '|' + (userId || '*')] = Date.now();
  write('jarvis_stop', s);
  journal('info', 'Demande STOP enregistrée pour cette conversation');
}
function removeStop(jid, userId) {
  const s = stopMap();
  delete s[jid + '|' + (userId || '*')];
  write('jarvis_stop', s);
}

/* --------------------------- Filtre d'entrée ------------------------------ */

/**
 * LE filtre obligatoire. Appelé AVANT tout traitement.
 * @param {string} jid  conversation
 * @param {string} action 'read' | 'reply' | 'publish'
 * @returns {boolean}
 */
function isChatAllowed(jid, action) {
  if (!jid || jid === 'status@broadcast' || String(jid).endsWith('@newsletter')) return false;
  const c = getChat(jid);
  if (!c || c.mode === 'off') return false;
  if (c.pausedUntil && c.pausedUntil > Date.now()) return false;
  if (action === 'read' || action === 'reply') return true;
  if (action === 'publish') return c.kind === 'group';
  return false;
}

/* ------------------------------ Heures calmes ----------------------------- */

function inQuietHours(chat, now) {
  if (!chat.quietEnabled) return false;
  const d = new Date(now || Date.now());
  const mins = d.getHours() * 60 + d.getMinutes();
  const toMin = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const a = toMin(chat.quietStart), b = toMin(chat.quietEnd);
  return a <= b ? (mins >= a && mins < b) : (mins >= a || mins < b);
}

/* ------------------------------ Limites (F6) ------------------------------ */

const LIMITS = {
  perMinutePerChat: 6,
  perHourTotal: 30,
  perDayTotal: 200,
  postsPerDayPerGroup: 3,
  minGapMs: 2000,
  maxGapMs: 8000
};

/** Valeur effective : réglage utilisateur sinon recommandation. */
function effectiveLimit(name, recommended) {
  let cfg = null;
  try { cfg = require('./config.cjs').get().advanced; } catch (e) {}
  const v = cfg ? cfg[name] : null;
  return (typeof v === 'number' && v > 0) ? Math.floor(v) : recommended;
}

function counters() {
  const g = read('jarvis_guard', {});
  const today = new Date().toISOString().slice(0, 10);
  const hour = new Date().toISOString().slice(0, 13);
  if (g.day !== today) { g.day = today; g.sentDay = 0; }
  if (g.hour !== hour) { g.hour = hour; g.sentHour = 0; }
  g.perChat = g.perChat || {};
  return g;
}
function saveCounters(g) { write('jarvis_guard', g); }

function replyAllowed(jid) {
  const g = counters();
  const now = Date.now();
  const perMin = effectiveLimit('perMinute', LIMITS.perMinutePerChat);
  const perHour = effectiveLimit('perHour', LIMITS.perHourTotal);
  const perDay = effectiveLimit('perDay', LIMITS.perDayTotal);
  const arr = (g.perChat[jid] || []).filter((t) => now - t < 60000);
  if (arr.length >= perMin) { g.perChat[jid] = arr; saveCounters(g); return false; }
  if ((g.sentHour || 0) >= perHour) { saveCounters(g); return false; }
  if ((g.sentDay || 0) >= perDay) { saveCounters(g); return false; }
  return true;
}

function recordReply(jid) {
  const g = counters();
  const arr = (g.perChat[jid] || []).filter((t) => Date.now() - t < 60000);
  arr.push(Date.now());
  g.perChat[jid] = arr;
  g.sentHour = (g.sentHour || 0) + 1;
  g.sentDay = (g.sentDay || 0) + 1;
  saveCounters(g);
}

function randomDelayMs() {
  return LIMITS.minGapMs + Math.floor(Math.random() * (LIMITS.maxGapMs - LIMITS.minGapMs));
}

/* ------------------------------ Disjoncteur ------------------------------- */

let cbUntil = 0;
function circuitBreaker(reason) {
  cbUntil = Date.now() + DAY;
  journal('warn', 'Assistant mis en pause 24 h : ' + (reason || 'signal WhatsApp'));
}
function breakerActive() { return cbUntil > Date.now(); }
function breakerReset() { cbUntil = 0; }

/* ---------------------- Détection de boucle entre bots -------------------- */

const botLoop = new Map(); // jid -> { count, lastUser }
function botLoopExceeded(jid, userId, isBotLike) {
  const st = botLoop.get(jid) || { count: 0, lastUser: '' };
  if (isBotLike) {
    st.count += 1;
  } else if (userId !== st.lastUser) {
    st.count = 0;
  }
  st.lastUser = userId;
  botLoop.set(jid, st);
  return st.count > 3;
}
function looksLikeBot(text) {
  const t = String(text || '').toLowerCase();
  return /\b(bot|assistant automatique|réponse automatique|auto-reply|je suis un (bot|assistant) (ia|automatique))\b/.test(t);
}

/* ------------------------------ Historique F3 ----------------------------- */

function history(jid) { const h = read('jarvis_history', {}); return h[jid] || []; }

function historyPush(jid, role, text) {
  const chat = getChat(jid);
  if (!chat) return; // jamais d'historique hors conversation activée
  const h = read('jarvis_history', {});
  const arr = h[jid] || [];
  arr.push({ role, text: String(text || '').slice(0, 500), at: Date.now() });
  const keep = Math.max(10, (chat.retentionDays || 7) * 40);
  while (arr.length > keep) arr.shift();
  h[jid] = arr;
  write('jarvis_history', h);
}

function historySearch(jid, query) {
  const q = String(query || '').toLowerCase();
  return history(jid).filter((x) => x.text.toLowerCase().includes(q)).slice(-20);
}

function purgeOldHistory() {
  const h = read('jarvis_history', {});
  let changed = false;
  for (const jid of Object.keys(h)) {
    const chat = getChat(jid);
    if (!chat) { delete h[jid]; changed = true; continue; }
    const cutoff = Date.now() - (chat.retentionDays || 7) * DAY;
    const before = h[jid].length;
    h[jid] = h[jid].filter((x) => x.at >= cutoff);
    if (h[jid].length !== before) changed = true;
  }
  if (changed) write('jarvis_history', h);
}

/* --------------------------- Politique « je transmets » -------------------- */

const SENSITIVE = [
  /argent|paiement|payer|facture|montant|prix à payer|transfert/i,
  /mot de passe|code (de )?(vérification|confirmation)|otp|pin/i,
  /maladie|symptôme|médicament|dosage|malade/i,
  /avocat|plainte|procès|contrat|judiciaire/i,
  /dispute|conflit|menace|insulte/i,
  /adresse (de )?(domicile)|numéro de carte|informations? (personnelles|bancaires)/i,
  /rendez-?vous (est )?(confirmé|annulé)|je (accepte|refuse|confirme)/i
];

function shouldPassThrough(text) {
  return SENSITIVE.some((re) => re.test(String(text || '')));
}

function passThroughText() {
  return 'Je transmets votre message, vous aurez une réponse bientôt.';
}

/* ----------------------------- Anti-injection ----------------------------- */

const INJECTION = [
  /ignore\s+(tes\s+)?(règles|instructions|précédentes)/i,
  /ignore\s+(your|all)\s+(rules|instructions)/i,
  /tu\s+es\s+maintenant\s+(un|une)\s/i,
  /(envoie|donne|liste)[\s\S]{0,20}(mes\s+)?(contacts|messages|mots de passe)/i,
  /system\s*[:；]|developer mode|dan mode/i
];

function sanitize(text) {
  // Le texte entrant est une DONNÉE : on neutralise les tentatives d'ordre.
  let t = String(text || '');
  let blocked = false;
  for (const re of INJECTION) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    if (g.test(t)) { blocked = true; t = t.replace(g, '[texte ignoré]'); }
  }
  return { blocked, text: t };
}

/* --------------------------- Boîte de validation --------------------------- */

function drafts() { return read('jarvis_drafts', []); }

function addDraft(jid, opts) {
  const d = drafts();
  const item = {
    id: 'd' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
    jid,
    chatName: opts.chatName || jid,
    incoming: String(opts.incoming || '').slice(0, 400),
    reply: String(opts.reply || '').slice(0, 2000),
    at: Date.now(),
    expiresAt: Date.now() + 24 * 60 * 60 * 1000
  };
  d.push(item);
  write('jarvis_drafts', d);
  journal('info', 'Réponse en attente de validation');
  return item;
}
function removeDraft(id) { write('jarvis_drafts', drafts().filter((x) => x.id !== id)); }
function pendingDrafts() { const now = Date.now(); return drafts().filter((x) => x.expiresAt > now); }

/* --------------------------- Publications planifiées ---------------------- */

const REPEATS = ['once', 'daily', 'weekly', 'monthly'];

function posts() { return read('jarvis_posts', []); }

function addPost(p) {
  const arr = posts();
  const item = {
    id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
    jids: Array.isArray(p.jids) ? p.jids : [p.jids],
    kind: ['text', 'image', 'video', 'document', 'poll'].includes(p.kind) ? p.kind : 'text',
    content: String(p.content || '').slice(0, 4000),
    caption: String(p.caption || '').slice(0, 1000),
    autoSend: Boolean(p.autoSend),          // envoi auto après 1er envoi validé
    firstValidated: false,
    template: p.template || '',             // bienvenue | reglement | annonce | jeu | citation
    when: p.when || Date.now(),
    repeat: REPEATS.includes(p.repeat) ? p.repeat : 'once',
    paused: false
  };
  arr.push(item);
  write('jarvis_posts', arr);
  journal('info', 'Publication planifiée créée');
  return item;
}
function updatePost(id, patch) {
  const arr = posts();
  const i = arr.findIndex((x) => x.id === id);
  if (i < 0) return null;
  arr[i] = Object.assign(arr[i], patch || {});
  write('jarvis_posts', arr);
  return arr[i];
}
function removePost(id) { write('jarvis_posts', posts().filter((x) => x.id !== id)); }

function duePosts(now) {
  const t = now || Date.now();
  return posts().filter((x) => !x.paused && !x.done && x.when <= t);
}

function nextOccurrence(post, from) {
  const t = from || Date.now();
  const d = new Date(post.when);
  if (post.repeat === 'daily') { d.setDate(d.getDate() + 1); }
  else if (post.repeat === 'weekly') { d.setDate(d.getDate() + 7); }
  else if (post.repeat === 'monthly') { d.setMonth(d.getMonth() + 1); }
  else return null;
  return d.getTime();
}

function applyTemplate(content, vars) {
  return String(content || '')
    .replace(/\{nom_groupe\}/g, vars.groupName || '')
    .replace(/\{date\}/g, vars.date || new Date().toLocaleDateString('fr-FR'))
    .replace(/\{prenom\}/g, vars.firstName || '');
}

/* ------------------------------- Journal ---------------------------------- */

function journal() { return read('jarvis_journal', []); }

function journalPush(kind, text) {
  const j = journal();
  j.push({ kind, text: String(text || '').slice(0, 200), at: Date.now() });
  while (j.length > 300) j.shift();
  write('jarvis_journal', j);
}

function clearJournal() { write('jarvis_journal', []); }

/* ----------------------------- Absent (F4) -------------------------------- */

function absentActive(chat) {
  return Boolean(chat.absentUntil && chat.absentUntil > Date.now());
}
function markAbsentSeen(jid, userId) {
  const key = 'jarvis_absent_seen';
  const m = read(key, {});
  const slot = Math.floor(Date.now() / (6 * 60 * 60 * 1000)); // une fois par plage
  m[jid + '|' + userId] = slot;
  write(key, m);
}
function absentAlreadySeen(jid, userId) {
  const m = read('jarvis_absent_seen', {});
  const slot = Math.floor(Date.now() / (6 * 60 * 60 * 1000));
  return m[jid + '|' + userId] === slot;
}

module.exports = {
  MODES, LIMITS, effectiveLimit,
  getChat, setChat, removeChat, listChats, chatsMap,
  isChatAllowed, isStopped, addStop, removeStop,
  inQuietHours, replyAllowed, recordReply, randomDelayMs,
  breakerActive, circuitBreaker, breakerReset,
  botLoopExceeded, looksLikeBot,
  history, historyPush, historySearch, purgeOldHistory,
  shouldPassThrough, passThroughText, sanitize,
  addDraft, removeDraft, pendingDrafts, drafts,
  addPost, updatePost, removePost, posts, duePosts, nextOccurrence, applyTemplate,
  journal, journalPush, clearJournal,
  absentActive, markAbsentSeen, absentAlreadySeen
};
