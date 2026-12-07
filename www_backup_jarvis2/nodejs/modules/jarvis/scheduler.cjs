'use strict';

/**
 * scheduler.cjs — briefing du matin et livraison des rappels.
 * Un seul minuteur paresseux (30 s), démarré à la première utilisation du
 * module : le démarrage du bot reste inchangé.
 * Le briefing est composé avec les outils (météo, actualités, rappels du jour)
 * puis envoyé au propriétaire. Jamais deux fois par jour (date mémorisée).
 */

const config = require('./config.cjs');
const tools = require('./tools.cjs');
const memory = require('./memory.cjs');

let dbRef = null;
function lazyDb() { if (!dbRef) { try { dbRef = require('../../src/lib/database'); } catch (e) { dbRef = null; } } return dbRef; }

let timer = null;
let ctxRef = null; // { getSock, currentSessionId, pushEvent }

function init(ctx) {
  ctxRef = ctx;
  if (timer) return;
  timer = setInterval(() => { tick().catch(() => {}); }, 30000);
  if (timer && typeof timer.unref === 'function') { try { timer.unref(); } catch (_) {} }
}

function ownerJid() {
  try { return require('../../src/config/config').ownerNumber || ''; } catch (e) { return ''; }
}

function briefingChat() {
  const cfg = config.get();
  return cfg.briefingChat || ownerJid();
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function inWindow(cfg) {
  if (!cfg.tools.briefing) return false;
  const m = String(cfg.briefingTime || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return false;
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const target = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  return minutes >= target && minutes < target + 30;
}

async function composeBriefing(city) {
  const parts = ['Bonjour ! Voici votre briefing du jour.'];
  if (city) {
    const meteo = await tools.runTool('meteo', { args: city });
    if (meteo && meteo.ok) parts.push(String(meteo.text));
  }
  const actus = await tools.runTool('actus', {});
  if (actus && actus.ok) parts.push(String(actus.text));
  const today = remindersListForToday();
  if (today.length) {
    parts.push('Vos rappels du jour :\n' + today.map((r) => '- ' + r.text).join('\n'));
  }
  if (parts.length === 1) parts.push('Rien de spécial aujourd\'hui. Bonne journée !');
  return parts.join('\n\n');
}

function remindersListForToday() {
  const arr = tools.remindersList().filter((r) => {
    const d = new Date(r.at);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  });
  return arr;
}

async function tick() {
  const cfg = config.get();
  const db = lazyDb();

  // Rappels arrivés à échéance
  const arr = tools.remindersList();
  const now = Date.now();
  const due = arr.filter((r) => r.at <= now);
  if (due.length) {
    tools.remindersSave(arr.filter((r) => r.at > now));
    for (const r of due) {
      await deliver(r.chat, 'Rappel : ' + r.text);
    }
  }

  // Briefing du matin
  if (inWindow(cfg)) {
    let last = '';
    try { last = db ? db.getSetting('jarvis_briefing_last', '') : ''; } catch (e) {}
    if (last !== todayKey()) {
      if (db) { try { db.setSetting('jarvis_briefing_last', todayKey()); } catch (e) {} }
      const text = await composeBriefing(cfg.briefingCity);
      const ok = await deliver(briefingChat(), text);
      if (ctxRef && ctxRef.pushEvent) {
        ctxRef.pushEvent('jarvis', ok ? 'ok' : 'err', ok ? 'Briefing du matin envoyé' : 'Briefing impossible (pas de connexion)', text.slice(0, 60));
      }
    }
  }
}

async function deliver(chatJid, text) {
  if (!chatJid || !text) return false;
  try {
    const getSock = ctxRef && ctxRef.getSock;
    const sid = ctxRef && ctxRef.currentSessionId ? ctxRef.currentSessionId() : 'default';
    const active = getSock ? getSock(sid) : null;
    const sock = active && (active.sock || active);
    if (!sock || typeof sock.sendMessage !== 'function') return false;
    await sock.sendMessage(chatJid, { text });
    return true;
  } catch (e) {
    return false;
  }
}

/** Bouton « Envoyer un essai » de l'écran Jarvis. */
async function testBriefing() {
  const cfg = config.get();
  const text = await composeBriefing(cfg.briefingCity);
  const target = briefingChat() || 'Votre discussion WhatsApp';
  const ok = await deliver(briefingChat(), text);
  return { ok, text, target: target ? 'dans votre discussion WhatsApp' : 'destinataire à confirmer' };
}

module.exports = { init, tick, composeBriefing, testBriefing, ownerJid, briefingChat };
