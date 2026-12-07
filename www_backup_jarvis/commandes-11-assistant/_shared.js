'use strict';

/**
 * _shared.js — helpers communs des commandes de l'assistant.
 * Les fichiers commençant par « _ » ne sont pas chargés comme commandes.
 */

const jv = require('../../../modules/jarvis');

function isGroup(from) { return String(from || '').endsWith('@g.us'); }

/** L'assistant est-il actif pour cette discussion ? */
function allowedHere(from) {
  const cfg = jv.getConfig();
  if (!cfg.enabled) return { ok: false, text: 'L\'assistant est en pause. Réactivez-le dans l\'écran Jarvis de l\'application.' };
  if (!isGroup(from)) return { ok: true };
  const db = (() => { try { return require('../../../src/lib/database'); } catch (e) { return null; } })();
  let on = false;
  try { on = Boolean(db && db.getSetting('jarvis_' + from, false)); } catch (e) {}
  if (!on) {
    return { ok: false, text: 'L\'assistant n\'est pas activé dans ce groupe. Un admin peut l\'activer dans Mes Groupes → Protections → Assistant IA.' };
  }
  return { ok: true };
}

function senderId(m) {
  return (m && m.key && (m.key.participant || m.key.remoteJid)) || 'inconnu';
}

function replyError(sock, from, e) {
  return sock.sendMessage(from, { text: 'Je n\'ai pas pu terminer cette demande. Vérifiez votre connexion et réessayez.' }).catch(() => {});
}

module.exports = { jv, isGroup, allowedHere, senderId, replyError };
