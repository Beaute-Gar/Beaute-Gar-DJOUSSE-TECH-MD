'use strict';

/**
 * config.cjs — réglages de l'assistant Jarvis.
 * Stockés dans la base locale du bot (db.setSetting('jarvis_config')).
 * Aucune clé n'est journalisée : l'interface ne reçoit que les 4 derniers
 * caractères (maskedKey) et le remplacement complet se fait côté runtime.
 */

const DEFAULTS = {
  enabled: true,            // interrupteur général de l'assistant
  wakeWord: true,           // « jarvis, … » dans les discussions
  tools: {
    heure: true,
    date: true,
    calcul: true,
    blague: true,
    presentation: true,
    recherche: true,
    search: true,           // recherche d'informations
    image: true,            // génération d'images
    vision: true,           // description d'images reçues
    voice: false,           // transcription des messages vocaux
    memory: true,           // mémoire longue (faits demandés)
    briefing: false,        // briefing du matin
    meteo: true,
    actus: true,
    traduire: true,
    resume: true,
    rappels: true,
    fun: true,              // blagues, présentation
    approfondir: true,
    verifier: true,
    corriger: true,
    quiz: true,
    itineraire: true,
    veille: true
  },
  // Fournisseurs personnels (optionnels). Chaîne de repli :
  // 1) IA déjà configurée dans le bot, 2) endpoint compatible OpenAI,
  // 3) serveur local distant (Ollama).
  providerUrl: '',          // ex. https://api.groq.com/openai/v1/chat/completions
  providerModel: '',
  providerKey: '',          // jamais renvoyée telle quelle à l'interface
  ollamaUrl: '',            // ex. http://192.168.1.20:11434
  ollamaModel: 'llama3.2',
  maxPerMinute: 6,          // limite de messages par minute et par personne
  minGapMs: 2500,           // délai minimum entre deux réponses
  briefingTime: '08:00',
  briefingChat: '',         // discussion destinataire (défaut : propriétaire)
  briefingCity: '',
  // Bulle flottante (désactivée par défaut : consentement explicite)
  bubbleEnabled: false,
  bubbleLogo: 'djousse',    // 'jarvis' | 'djousse'
  bubbleSize: 56,           // 44–96 dp
  bubbleOpacity: 100,       // 40–100 %
  bubbleHideFullscreen: true,
  bubbleWakeMode: 'push',   // 'push' (micro au toucher) | 'wakeword' (écoute locale)
  bubbleLang: 'fr-FR',
  // Actions sur le téléphone (désactivées par défaut)
  deviceActions: false,
  deviceAsk: {},            // { action: 'always' | 'auto' } — sensible = toujours
  // Propriétaire (numéro autorisé à demander des actions depuis WhatsApp)
  ownerJid: '',
  // Signature par défaut des réponses automatiques
  defaultSignature: 'Réponse de l\'assistant',
  // Paramètres → Jarvis → Avancé. null = valeur recommandée.
  // Seul le DISJONCTEUR reste toujours actif (non désactivable).
  advanced: {
    perMinute: null,      // réponses/min par conversation (recommandé 6)
    perHour: null,        // réponses/h (recommandé 30)
    perDay: null,         // réponses/jour (recommandé 200)
    postsPerDay: null,    // publications/jour par groupe (recommandé 3)
    maxFileMB: null,      // taille max des fichiers analysés
    maxPages: null,       // pages max en recherche approfondie
    historyDays: null,    // conservation de l'historique (recommandé 7)
    veilleTopics: ''      // sujets de veille, séparés par des virgules
  }
};

let dbRef = null;

function lazyDb() {
  if (!dbRef) {
    try { dbRef = require('../../src/lib/database'); } catch (e) { dbRef = null; }
  }
  return dbRef;
}

function get() {
  const db = lazyDb();
  let saved = null;
  try { saved = db ? db.getSetting('jarvis_config', null) : null; } catch (e) { saved = null; }
  const cfg = Object.assign({}, DEFAULTS, saved || {});
  cfg.tools = Object.assign({}, DEFAULTS.tools, (saved && saved.tools) || {});
  cfg.advanced = Object.assign({}, DEFAULTS.advanced, (saved && saved.advanced) || {});
  return cfg;
}

function set(patch) {
  const db = lazyDb();
  const cur = get();
  const next = Object.assign({}, cur, patch || {});
  if (patch && patch.tools) next.tools = Object.assign({}, cur.tools, patch.tools);
  if (patch && patch.advanced) next.advanced = Object.assign({}, cur.advanced, patch.advanced);
  // On ne stocke jamais une clé vide par-dessus une clé existante si le
  // champ arrive vide (l'interface masque la clé et renvoie souvent '').
  if (patch && typeof patch.providerKey === 'string' && !patch.providerKey.trim()) {
    next.providerKey = cur.providerKey;
  }
  if (db) { try { db.setSetting('jarvis_config', next); } catch (e) {} }
  return next;
}

function maskKey(key) {
  const k = String(key || '');
  if (!k) return '';
  return k.length <= 4 ? '••••' : '••••' + k.slice(-4);
}

/** Vue sûre de la config pour l'interface (clé masquée). */
function publicView() {
  const cfg = get();
  return Object.assign({}, cfg, {
    providerKey: '',
    maskedKey: maskKey(cfg.providerKey),
    hasKey: Boolean(cfg.providerKey)
  });
}

/** Retire les 4 derniers caractères : comparaison côté interface. */
function keyTailMatches(tail) {
  const k = String(get().providerKey || '');
  return Boolean(k) && tail === k.slice(-4);
}

module.exports = { get, set, publicView, maskKey, DEFAULTS };
