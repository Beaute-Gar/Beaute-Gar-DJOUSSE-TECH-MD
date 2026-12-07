'use strict';

/**
 * memory.cjs — mémoire de l'assistant.
 * - Historique court : 10 derniers échanges par discussion (en mémoire vive).
 * - Mémoire longue : faits que l'utilisateur demande explicitement de retenir
 *   (stockés dans la base locale). Rien n'est retenu sans demande explicite.
 * - Recherche : par mots-clés (les modèles de similarité ne sont pas
 *   disponibles sur le téléphone, le repli mots-clés est toujours utilisé).
 */

const config = require('./config.cjs');

const KEY = 'jarvis_memory';

let dbRef = null;
function lazyDb() {
  if (!dbRef) { try { dbRef = require('../../src/lib/database'); } catch (e) { dbRef = null; } }
  return dbRef;
}

/* --------------------------- Historique court --------------------------- */

const short = new Map(); // chatJid -> [{ role, text, ts }]

function shortHistory(chatJid) {
  return short.get(chatJid) || [];
}

function pushShort(chatJid, role, text) {
  if (!chatJid || !text) return;
  const arr = short.get(chatJid) || [];
  arr.push({ role, text: String(text).slice(0, 800), ts: Date.now() });
  while (arr.length > 10) arr.shift();
  short.set(chatJid, arr);
}

function clearShort(chatJid) {
  if (chatJid) short.delete(chatJid);
  else short.clear();
}

/* ---------------------------- Mémoire longue ---------------------------- */

function list() {
  const db = lazyDb();
  let arr = [];
  try { arr = db ? db.getSetting(KEY, []) : []; } catch (e) { arr = []; }
  return Array.isArray(arr) ? arr : [];
}

function save(arr) {
  const db = lazyDb();
  if (db) { try { db.setSetting(KEY, arr.slice(0, 200)); } catch (e) {} }
}

/** Retourne l'entrée créée. */
function add(chatJid, fact) {
  const text = String(fact || '').trim();
  if (!text) return null;
  const arr = list();
  // Doublon : on remplace.
  const existing = arr.findIndex((f) => f.text.toLowerCase() === text.toLowerCase());
  const entry = {
    id: 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
    chat: chatJid || '',
    text,
    ts: Date.now()
  };
  if (existing >= 0) arr[existing] = entry; else arr.push(entry);
  save(arr);
  return entry;
}

function forget(id) {
  const arr = list();
  const next = arr.filter((f) => f.id !== id);
  save(next);
  return next.length < arr.length;
}

function forgetAll() {
  save([]);
  return true;
}

/** Recherche par mots-clés (repli simple, sans modèle de similarité). */
function search(query, limit) {
  const words = String(query || '').toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  const arr = list();
  if (!words.length) return arr.slice(-(limit || 5));
  const scored = arr.map((f) => {
    const t = f.text.toLowerCase();
    let score = 0;
    for (const w of words) if (t.includes(w)) score++;
    return { f, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  return scored.slice(0, limit || 5).map((x) => x.f);
}

/** Contexte de mémoire pour le prompt (replié, jamais vide-verbeux). */
function contextFor(query) {
  const cfg = config.get();
  if (!cfg.tools.memory) return '';
  const facts = search(query, 5);
  if (!facts.length) return '';
  return '\n\nFaits retenus (à respecter) :\n' + facts.map((f) => '- ' + f.text).join('\n');
}

module.exports = { shortHistory, pushShort, clearShort, list, add, forget, forgetAll, search, contextFor };
