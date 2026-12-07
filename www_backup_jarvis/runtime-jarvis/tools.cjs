'use strict';

/**
 * tools.cjs — registre des outils de l'assistant.
 * Chaque outil : { name, description, triggers, permissions, enabled(), run(ctx) }.
 * Un outil désactivé (interrupteur de l'écran Jarvis) n'est jamais appelé :
 * le routeur le saute et le dit poliment.
 * Outils locaux (heure, date, calculs, blagues, mémoire) : sans Internet.
 */

const config = require('./config.cjs');
const providers = require('./providers.cjs');
const memory = require('./memory.cjs');

/* ------------------------------ Utilitaires ------------------------------ */

function httpGet(url, timeoutMs, headers) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (!settled) { settled = true; try { if (ctrl) ctrl.abort(); } catch (_) {} reject(new Error('Délai dépassé')); }
    }, timeoutMs || 15000);
    fetch(url, { headers: headers || { 'user-agent': 'Mozilla/5.0 (Linux; Android 13)' }, redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(async (res) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        if (!res.ok) { reject(new Error('HTTP ' + res.status)); return; }
        resolve(await res.text());
      })
      .catch((e) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        reject(new Error((e && e.message) || 'Réseau indisponible'));
      });
  });
}

function stripHtml(s) {
  return String(s || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ------------------------------ Outils locaux ---------------------------- */

const JOKES = [
  'Pourquoi les plongeurs plongent-ils toujours en arrière ? Parce que sinon ils tombent dans le bateau.',
  'Que dit un escargot quand il croise une limace ? « Regarde, un nudiste ! »',
  'Pourquoi les poissons détestent l\'ordinateur ? À cause de la souris.',
  'Quel est le comble pour un électricien ? Ne pas être au courant.',
  'Que fait une fraise sur un cheval ? Tagada, tagada.',
  'Pourquoi les maths sont tristes ? Parce qu\'elles ont trop de problèmes.',
  'Que dit un informaticien quand il se noie ? F1 ! F1 ! F1 !'
];

function toolHeure() {
  const d = new Date();
  return 'Il est ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + '.';
}

function toolDate() {
  return 'Nous sommes le ' + new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.';
}

function toolCalcul(ctx) {
  const expr = String(ctx.args || '').replace(/,/g, '.').replace(/[^0-9+\-*/().%\s^]/g, '');
  if (!expr.trim()) return 'Donnez-moi un calcul, par exemple : 12 * (4 + 8).';
  try {
    const js = expr.replace(/\^/g, '**');
    // eslint-disable-next-line no-new-func
    const val = Function('"use strict"; return (' + js + ')')();
    if (typeof val !== 'number' || !isFinite(val)) return 'Je n\'ai pas réussi à calculer ça.';
    return expr.trim() + ' = ' + (Math.round(val * 1e6) / 1e6);
  } catch (e) {
    return 'Je n\'ai pas réussi à calculer ça. Vérifiez l\'écriture du calcul.';
  }
}

function toolBlague() {
  return JOKES[Math.floor(Math.random() * JOKES.length)];
}

function toolPresentation() {
  return 'Je suis Jarvis, l\'assistant de DJOUSSE TECH MD. Je réponds dans WhatsApp avec des commandes comme .jarvis, .meteo, .actus, .image, .traduire, .rappel, ou par discussion si vous activez l\'assistant dans un groupe. Tapez .jarvis aide pour la liste.';
}

/* --------------------------- Mémoire (locale) ---------------------------- */

function toolMemoriser(ctx) {
  if (!config.get().tools.memory) return null; // outil désactivé
  const fact = String(ctx.args || '').trim();
  if (!fact) return 'Que dois-je retenir ? Écrivez par exemple : .memoriser Mon anniversaire est le 12 mars.';
  const entry = memory.add(ctx.chatJid, fact);
  return entry ? ('C\'est noté : « ' + fact + ' ». Je m\'en souviendrai. (.oublier pour effacer)') : 'Mémoire indisponible pour le moment.';
}

function toolOublier(ctx) {
  const what = String(ctx.args || '').trim().toLowerCase();
  if (!what || what === 'tout') {
    memory.forgetAll();
    return 'J\'ai tout oublié. Ma mémoire est vide.';
  }
  const facts = memory.search(what, 1);
  if (facts.length && memory.forget(facts[0].id)) {
    return 'J\'ai oublié : « ' + facts[0].text + ' ».';
  }
  return 'Je n\'ai rien trouvé qui corresponde dans ma mémoire.';
}

/* ------------------------------ Rappels (local) -------------------------- */

let dbRef = null;
function lazyDb() { if (!dbRef) { try { dbRef = require('../../src/lib/database'); } catch (e) { dbRef = null; } } return dbRef; }

function remindersList() {
  const db = lazyDb();
  let arr = [];
  try { arr = db ? db.getSetting('jarvis_reminders', []) : []; } catch (e) { arr = []; }
  return Array.isArray(arr) ? arr : [];
}

function remindersSave(arr) { const db = lazyDb(); if (db) { try { db.setSetting('jarvis_reminders', arr.slice(0, 100)); } catch (e) {} } }

/** Analyse « dans 20 min faire X » / « à 18h30 faire X » / « demain 9h faire X ». */
function parseWhen(text) {
  const now = Date.now();
  let m = String(text).match(/^dans\s+(\d+)\s*(min|minute|minutes|m|h|heure|heures)\s*(.+)$/i);
  if (m) {
    const n = parseInt(m[1], 10);
    const unit = /^h/i.test(m[2]) ? 3600000 : 60000;
    return { at: now + n * unit, rest: m[3] };
  }
  m = String(text).match(/^(?:à|a)\s*(\d{1,2})[h:](\d{2})?\s*(.+)$/i);
  if (m) {
    const d = new Date();
    d.setHours(parseInt(m[1], 10), parseInt(m[2] || '0', 10), 0, 0);
    if (d.getTime() <= now) d.setDate(d.getDate() + 1);
    return { at: d.getTime(), rest: m[3] };
  }
  m = String(text).match(/^demain\s+(\d{1,2})[h:](\d{2})?\s*(.+)$/i);
  if (m) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(parseInt(m[1], 10), parseInt(m[2] || '0', 10), 0, 0);
    return { at: d.getTime(), rest: m[3] };
  }
  return null;
}

function toolRappel(ctx) {
  if (!config.get().tools.rappels) return null;
  const text = String(ctx.args || '').trim();
  if (!text) return 'Dites-moi quoi vous rappeler et quand. Exemple : .rappel dans 20 min sortir le gâteau du four, ou .rappel à 18h appeler Maman.';
  if (text === 'liste') {
    const arr = remindersList().filter((r) => r.chat === ctx.chatJid);
    if (!arr.length) return 'Aucun rappel prévu.';
    return 'Rappels prévus :\n' + arr.map((r) => '- ' + new Date(r.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' : ' + r.text).join('\n');
  }
  const parsed = parseWhen(text);
  if (!parsed) return 'Je n\'ai pas compris le moment. Exemples : « dans 20 min … », « à 18h30 … », « demain 9h … ».';
  const arr = remindersList();
  arr.push({ id: 'r' + Date.now().toString(36), chat: ctx.chatJid, at: parsed.at, text: parsed.rest });
  remindersSave(arr);
  const when = new Date(parsed.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return 'Rappel enregistré pour le ' + when + ' : « ' + parsed.rest + ' ».';
}

/* ------------------------------- Météo ----------------------------------- */

async function toolMeteo(ctx) {
  const where = String(ctx.args || '').trim() || config.get().briefingCity || '';
  if (!where) return 'Pour quelle ville ? Écrivez par exemple : .meteo Douala.';
  try {
    const geo = JSON.parse(await httpGet('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + encodeURIComponent(where)));
    const g = geo && geo.results && geo.results[0];
    if (!g) return 'Je ne trouve pas la ville « ' + where + ' ». Vérifiez l\'orthographe.';
    const w = JSON.parse(await httpGet('https://api.open-meteo.com/v1/forecast?current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&latitude=' + g.latitude + '&longitude=' + g.longitude));
    const c = w.current || {};
    const d = (w.daily || {});
    const codes = { 0: 'Ciel dégagé', 1: 'Peu nuageux', 2: 'Partiellement nuageux', 3: 'Couvert', 45: 'Brouillard', 48: 'Brouillard givrant', 51: 'Bruine légère', 53: 'Bruine', 55: 'Bruine forte', 61: 'Pluie légère', 63: 'Pluie', 65: 'Pluie forte', 71: 'Neige', 80: 'Averses', 81: 'Averses fortes', 82: 'Averses violentes', 95: 'Orage', 96: 'Orage et grêle' };
    const lines = [
      'Météo à ' + (g.name) + (g.country ? ' (' + g.country + ')' : '') + ' :',
      '- ' + (codes[c.weather_code] || 'Temps inconnu') + ', ' + Math.round(c.temperature_2m) + '°C',
      '- Humidité ' + Math.round(c.relative_humidity_2m) + ' %, vent ' + Math.round(c.wind_speed_10m) + ' km/h'
    ];
    if (d.time && d.time.length) {
      lines.push('- Aujourd\'hui : ' + Math.round(d.temperature_2m_min[0]) + ' à ' + Math.round(d.temperature_2m_max[0]) + '°C' + (d.precipitation_probability_max ? ', pluie ' + d.precipitation_probability_max[0] + ' %' : ''));
    }
    return lines.join('\n');
  } catch (e) {
    return null; // signalera l'indisponibilité réseau
  }
}

/* ------------------------------ Actualités ------------------------------- */

async function toolActus() {
  try {
    const xml = await httpGet('https://news.google.com/rss?hl=fr&gl=FR&ceid=FR:fr', 15000);
    const items = [];
    const re = /<item>([\s\S]*?)<\/item>/g;
    let m;
    while ((m = re.exec(xml)) && items.length < 5) {
      const title = stripHtml((m[1].match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
      if (title) items.push('• ' + title);
    }
    if (!items.length) return null;
    return 'À la une :\n' + items.join('\n');
  } catch (e) {
    return null;
  }
}

/* ------------------------------ Recherche web ---------------------------- */

async function toolRecherche(ctx) {
  const q = String(ctx.args || '').trim();
  if (!q) return 'Que dois-je chercher ? Exemple : .recherche recette ndolé.';
  try {
    const html = await httpGet('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q), 15000);
    const results = [];
    const re = /<a[^>]*class="result__a"[^>]*>([\s\S]*?)<\/a>/g;
    let m;
    while ((m = re.exec(html)) && results.length < 4) {
      const t = stripHtml(m[1]);
      if (t) results.push('• ' + t);
    }
    if (results.length) {
      return 'Résultats pour « ' + q + ' » :\n' + results.join('\n') + '\n\nDites-moi si vous voulez un résumé : .resume <lien>';
    }
    return null; // repli IA
  } catch (e) {
    return null;
  }
}

/* ------------------------------- Résumé ---------------------------------- */

async function toolResume(ctx) {
  if (!config.get().tools.resume) return null;
  const arg = String(ctx.args || '').trim();
  if (!arg) return 'Envoyez-moi un texte ou un lien à résumer. Exemple : .resume https://…';
  let source = arg;
  if (/^https?:\/\//i.test(arg)) {
    try {
      const html = await httpGet(arg, 20000);
      const title = stripHtml((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
      const body = stripHtml(html).slice(0, 6000);
      source = (title ? 'Titre : ' + title + '\n\n' : '') + body;
    } catch (e) {
      return 'Je n\'ai pas pu ouvrir ce lien. Vérifiez-le et réessayez.';
    }
  }
  const r = await providers.ask('Résume ce texte en 3 points clairs et courts, en français :\n\n' + source, { maxTokens: 300 });
  return r.text;
}

/* ------------------------------ Traduction ------------------------------- */

async function toolTraduire(ctx) {
  if (!config.get().tools.traduire) return null;
  const arg = String(ctx.args || '').trim();
  const m = arg.match(/^(fr|en|es|de|it|pt|ar|ru|zh|ja|nl)\s+([\s\S]+)$/i);
  if (!m) return 'Indiquez la langue cible puis le texte. Exemple : .traduire en Bonjour, comment vas-tu ?';
  const r = await providers.ask('Traduis ce texte en langue « ' + m[1] + ' ». Réponds UNIQUEMENT avec la traduction, sans commentaire :\n\n' + m[2], { maxTokens: 400 });
  return r.text;
}

/* ------------------------------- Image ----------------------------------- */

async function toolImage(ctx) {
  if (!config.get().tools.image) return null;
  const prompt = String(ctx.args || '').trim();
  if (!prompt) return 'Décrivez l\'image à créer. Exemple : .image un lion au coucher du soleil.';
  // Pollinations : URL directe, le client la télécharge à l'affichage.
  const url = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?width=768&height=768&nologo=true';
  return { image: url, caption: prompt.slice(0, 120) };
}

/* ------------------------------- Vision ---------------------------------- */

/** Décrit une image reçue (nécessite la clé Gemini déjà configurée dans le bot). */
async function toolVision(ctx) {
  if (!config.get().tools.vision) return null;
  if (!ctx.imageBuffer) return { ok: false, text: 'Répondez à une image avec .vision pour que je la décrive.' };
  const key = process.env.GEMINI_KEY;
  if (!key) return 'La description d\'images a besoin d\'un service d\'IA configuré. Ajoutez une clé de connexion dans l\'écran Jarvis, section Fournisseurs.';
  const model = process.env.AV_GEMINI_MODEL || 'gemini-3-flash-preview';
  const b64 = Buffer.from(ctx.imageBuffer).toString('base64');
  const body = {
    contents: [{ role: 'user', parts: [{ text: ctx.args ? ('Décris cette image en français, en 3 phrases maximum. Question éventuelle : ' + ctx.args) : 'Décris cette image en français, en 3 phrases maximum.' }, { inline_data: { mime_type: ctx.imageMime || 'image/jpeg', data: b64 } }] }],
    generationConfig: { maxOutputTokens: 300 }
  };
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body)
  });
  if (!res.ok) return 'Je n\'ai pas pu analyser cette image pour le moment. Réessayez plus tard.';
  const data = await res.json();
  const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
  const text = (parts || []).map((p) => p.text || '').join('').trim();
  return text || 'Je n\'ai rien pu dire sur cette image.';
}

/* ------------------------------ Registre --------------------------------- */

/**
 * Chaque outil : name, description (simple, affichée), triggers (mots-clés du
 * routeur), network (true = besoin d'Internet), run(ctx) → string | {image} | null.
 * null = l'outil passe la main (repli conversation).
 */
/* ------------------- Recherche approfondie, lien, écriture ---------------- */

/** Extrait le domaine d'un lien, en clair pour l'utilisateur. */
function domainOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}

async function fetchResults(query, n) {
  const html = await httpGet('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query), 15000);
  const out = [];
  const re = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html)) && out.length < n) {
    let url = m[1];
    const u = url.match(/uddg=([^&]+)/);
    if (u) { try { url = decodeURIComponent(u[1]); } catch (e2) {} }
    const title = stripHtml(m[2]);
    if (title && /^https?:\/\//.test(url)) out.push({ title, url, domain: domainOf(url) });
  }
  return out;
}

/** .approfondir — reformule la demande, croise plusieurs pages, synthétise avec sources. */
async function toolApprofondir(ctx) {
  const q = String(ctx.args || '').trim();
  if (!q) return 'Sur quoi dois-je creuser ? Exemple : .approfondir énergie solaire au Cameroun.';
  const maxPages = effectiveLimitPages();
  const variants = [q, q + ' explication simple'];
  const seen = new Set();
  const sources = [];
  for (const v of variants) {
    try { for (const r of await fetchResults(v, 5)) { if (!seen.has(r.url)) { seen.add(r.url); sources.push(r); } } } catch (e) {}
    if (sources.length >= 5) break;
  }
  if (!sources.length) return 'Je n\'ai rien trouvé de fiable sur ce sujet. Reformulez-le ou réessayez plus tard.';
  const pages = [];
  for (const s of sources.slice(0, maxPages)) {
    try {
      const html = await httpGet(s.url, 20000);
      pages.push('--- ' + s.domain + ' : ' + stripHtml(html).slice(0, 3500));
    } catch (e) {}
  }
  const date = new Date().toLocaleDateString('fr-FR');
  const prompt =
    'Tu es un assistant qui synthétise une recherche. En français simple, donne une synthèse courte ' +
    'du sujet ci-dessous en distinguant faits et opinions, signale les contradictions entre sources, ' +
    'et termine par « À vérifier : » si des points restent incertains.\n\nQuestion : ' + q +
    '\n\nExtraits de pages (consultées le ' + date + ') :\n' + pages.join('\n');
  try {
    const r = await providers.ask(prompt, { maxTokens: 700 });
    const srcLines = sources.slice(0, 5).map((s, i) => (i + 1) + '. ' + s.title.slice(0, 80) + ' — ' + s.domain).join('\n');
    return r.text + '\n\nSources (consultées le ' + date + ') :\n' + srcLines;
  } catch (e) {
    return 'Recherche faite, mais je n\'ai pas pu rédiger la synthèse (service d\'IA indisponible). Sources :\n' +
      sources.slice(0, 5).map((s) => '• ' + s.title.slice(0, 80) + ' — ' + s.domain).join('\n');
  }
}

function effectiveLimitPages() {
  try { return require('./messaging.cjs').effectiveLimit('maxPages', 3); } catch (e) { return 3; }
}

/** .verifier — vérifie un lien : domaine, chiffrement, signaux suspects. */
async function toolVerifier(ctx) {
  const url = String(ctx.args || '').trim().replace(/^https?:\/\//i, 'https://');
  if (!/^https:\/\/[^\s]+\.[^\s]+/i.test(url)) return 'Envoyez-moi un lien à vérifier. Exemple : .verifier https://exemple.com';
  const u = (() => { try { return new URL(url); } catch (e) { return null; } })();
  if (!u) return 'Ce lien ne ressemble pas à une adresse valide.';
  const flags = [];
  if (u.protocol !== 'https:') flags.push('la connexion n\'est pas chiffrée');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)) flags.push('le domaine est une adresse brute');
  if (/(bit\.ly|tinyurl|t\.co|is\.gd|goo\.gl|cutt\.ly|shorturl)/i.test(u.hostname)) flags.push('c\'est un lien raccourci qui masque la vraie destination');
  if (/(login|verify|secure|compte|password|bank|paiement)[^a-z]/i.test(u.pathname)) flags.push('il demande des informations sensibles d\'après son adresse');
  let title = '';
  try {
    const html = await httpGet(url, 15000);
    title = stripHtml((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
    if (!title) flags.push('la page est vide ou inhabituelle');
  } catch (e) {
    flags.push('la page n\'a pas répondu');
  }
  let verdict = flags.length
    ? '⚠️ Prudence : ' + flags.join(', ') + '. Ne saisissez rien de personnel sans vérifier.'
    : '✅ Rien de suspect : connexion chiffrée, page qui répond correctement.';
  return 'Vérification de ' + (u.hostname) + (title ? ' (« ' + title.slice(0, 70) + ' »)' : '') + '\n' + verdict;
}

/** .corriger — corrige l'orthographe et la grammaire d'un texte. */
async function toolCorriger(ctx) {
  const t = String(ctx.args || '').trim();
  if (!t) return 'Envoyez-moi le texte à corriger. Exemple : .corriger hier je suis allé au marché.';
  try {
    const r = await providers.ask(
      'Corrige l\'orthographe et la grammaire du texte suivant. Réponds UNIQUEMENT par le texte corrigé, sans commentaire.\n\nTexte : ' + t,
      { maxTokens: 400 });
    return r.text;
  } catch (e) {
    return 'Je n\'ai pas pu joindre le service d\'IA. Vérifiez votre connexion et réessayez.';
  }
}

/** .quiz — crée un petit quiz sur un sujet ou un texte fourni. */
async function toolQuiz(ctx) {
  const t = String(ctx.args || '').trim();
  if (!t) return 'Donnez-moi un sujet ou un texte. Exemple : .quiz le système solaire.';
  try {
    const r = await providers.ask(
      'Crée un quiz de 3 questions en français sur le sujet suivant. Format :\nQ1. …\nRéponses possibles : a) … b) … c) …\nRéponses à la fin, cachées après « Corrigé : ».\n\nSujet : ' + t,
      { maxTokens: 600 });
    return r.text;
  } catch (e) {
    return 'Je n\'ai pas pu joindre le service d\'IA. Vérifiez votre connexion et réessayez.';
  }
}

/** .itineraire — prépare un itinéraire (lien carte, sans collecte de position). */
async function toolItineraire(ctx) {
  const dest = String(ctx.args || '').trim();
  if (!dest) return 'Où voulez-vous aller ? Exemple : .itineraire marché central Douala';
  return 'Itinéraire vers « ' + dest + ' » :\nhttps://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(dest) + '\n\nOuvrez ce lien dans votre application de cartes.';
}

/** .veille — résumé des actualités sur vos sujets choisis. */
async function toolVeille(ctx) {
  let topics = [];
  try { topics = String(config.get().advanced.veilleTopics || '').split(',').map((s) => s.trim()).filter(Boolean); } catch (e) {}
  const arg = String(ctx.args || '').trim();
  if (arg) topics = arg.split(',').map((s) => s.trim()).filter(Boolean);
  if (!topics.length) {
    return 'Aucun sujet de veille choisi. Choisissez vos sujets dans Paramètres → Jarvis → Avancé, ou envoyez : .veille football, économie';
  }
  const lines = [];
  for (const topic of topics.slice(0, 3)) {
    try {
      const xml = await httpGet('https://news.google.com/rss/search?q=' + encodeURIComponent(topic) + '&hl=fr&gl=FR&ceid=FR:fr', 15000);
      const re = /<item>([\s\S]*?)<\/item>/g;
      let m, n = 0;
      while ((m = re.exec(xml)) && n < 3) {
        const title = stripHtml((m[1].match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
        if (title) { lines.push('• [' + topic + '] ' + title); n++; }
      }
    } catch (e) {}
  }
  if (!lines.length) return 'Je n\'ai rien trouvé de récent sur vos sujets pour le moment.';
  return 'Votre veille du jour :\n' + lines.join('\n');
}

const TOOLS = [
  { name: 'heure',      description: 'Dire l\'heure',                    triggers: ['quelle heure', 'l\'heure', 'il est quelle', 'heure stp', 'heure ?'], network: false, run: toolHeure },
  { name: 'date',       description: 'Donner la date du jour',           triggers: ['quel jour', 'quelle date', 'date du jour'], network: false, run: toolDate },
  { name: 'calcul',     description: 'Faire un calcul',                  triggers: ['combien font', 'calcule', 'combien fait'], network: false, run: toolCalcul },
  { name: 'blague',     description: 'Raconter une blague',              triggers: ['blague', 'fais-moi rire', 'fais moi rire'], network: false, run: toolBlague },
  { name: 'presentation', description: 'Se présenter',                   triggers: ['qui es-tu', 'qui es tu', 'présente-toi', 'presente toi', 'tu sais faire quoi', 'que sais-tu faire'], network: false, run: toolPresentation },
  { name: 'memoriser',  description: 'Retenir une information',          triggers: ['retiens', 'retient', 'note que', 'mémorise', 'memorise'], network: false, run: toolMemoriser },
  { name: 'oublier',    description: 'Oublier une information',          triggers: ['oublie', 'oublier'], network: false, run: toolOublier },
  { name: 'rappel',     description: 'Créer un rappel',                  triggers: ['rappel', 'rappelle-moi', 'rappelle moi'], network: false, run: toolRappel },
  { name: 'meteo',      description: 'Donner la météo d\'une ville',     triggers: ['météo', 'meteo', 'temps fait', 'va-t-il pleuvoir', 'va t il pleuvoir'], network: true, run: toolMeteo },
  { name: 'actus',      description: 'Lire les grandes actualités',      triggers: ['actualités', 'actualites', 'actus', 'nouvelles', 'news'], network: true, run: toolActus },
  { name: 'recherche',  description: 'Chercher sur le web',              triggers: [], network: true, run: toolRecherche },
  { name: 'resume',     description: 'Résumer un texte ou un lien',      triggers: ['résume', 'resume', 'résumé', 'resume ce', 'tldr'], network: true, run: toolResume },
  { name: 'traduire',   description: 'Traduire un texte',                triggers: ['traduis', 'traduit', 'traduire'], network: true, run: toolTraduire },
  { name: 'image',      description: 'Créer une image',                  triggers: [], network: true, run: toolImage },
  { name: 'vision',     description: 'Décrire une image reçue',          triggers: [], network: true, run: toolVision },
  { name: 'approfondir', description: 'Chercher en profondeur avec sources', triggers: ['approfondir', 'cherche bien', 'recherche approfondie'], network: true, run: toolApprofondir },
  { name: 'verifier',   description: 'Vérifier un lien',                 triggers: ['vérifie ce lien', 'verifier lien', 'ce lien est-il sûr'], network: true, run: toolVerifier },
  { name: 'corriger',   description: 'Corriger un texte',                triggers: ['corrige', 'corriger'], network: true, run: toolCorriger },
  { name: 'quiz',       description: 'Créer un quiz',                    triggers: ['quiz', 'questionnaire'], network: true, run: toolQuiz },
  { name: 'itineraire', description: 'Préparer un itinéraire',           triggers: ['itinéraire vers', 'comment aller à', 'itineraire'], network: true, run: toolItineraire },
  { name: 'veille',     description: 'Veille sur vos sujets',            triggers: ['veille'], network: true, run: toolVeille }
];

const TOOLS_MAP = new Map(TOOLS.map((t) => [t.name, t]));

/** Clé d'interrupteur dans la config (par défaut = nom de l'outil). */
function toolSwitch(name) {
  const map = { memoriser: 'memory', rappel: 'rappels', oublier: 'memory' };
  return map[name] || name;
}

function isEnabled(name) {
  const t = TOOLS_MAP.get(name);
  if (!t) return false;
  const cfg = config.get();
  return Boolean(cfg.tools[toolSwitch(name)]);
}

function listPublic() {
  return TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    network: t.network,
    switch: toolSwitch(t.name),
    enabled: isEnabled(t.name)
  }));
}

/**
 * Exécute un outil par son nom (commandes .meteo etc.).
 * @returns {Promise<{ok:boolean, text?:string, image?:string, caption?:string}>}
 */
async function runTool(name, ctx) {
  const tool = TOOLS_MAP.get(name);
  if (!tool) return { ok: false, text: 'Outil inconnu.' };
  if (!isEnabled(name)) {
    return { ok: false, text: 'Cet outil est désactivé. Activez-le dans l\'écran Jarvis de l\'application.' };
  }
  try {
    const out = await tool.run(ctx || {});
    if (out === null || out === undefined) {
      return { ok: false, text: 'Je n\'ai pas pu joindre le service nécessaire. Vérifiez votre connexion Internet et réessayez.' };
    }
    if (typeof out === 'string') return { ok: true, text: out };
    return Object.assign({ ok: true }, out);
  } catch (e) {
    return { ok: false, text: 'Je n\'ai pas pu terminer cette demande. Vérifiez votre connexion et réessayez.' };
  }
}

module.exports = { TOOLS, TOOLS_MAP, listPublic, isEnabled, toolSwitch, runTool, remindersList, remindersSave };
