'use strict';

/**
 * reaction-handler.js — actions par reaction dans les groupes selectionnes.
 *
 * Declencheur : uniquement la session connectee au bot (reaction.key.fromMe,
 * c'est-a-dire un appareil du compte proprietaire). Les reactions des autres
 * membres (meme admins) sont ignorees.
 *
 *  - 🗑️ (defaut, delete_emoji_<chat>) : supprime le message reagit pour tout
 *    le monde ; si ce message est une reponse, c'est le message CITE qui est
 *    supprime (prioritaire). Le bot doit etre admin du groupe pour supprimer
 *    les messages des autres (sinon WhatsApp refuse : reaction ❌ en retour).
 *  - 📌 (defaut, pin_emoji_<chat>) : bascule — epingle le message reagit
 *    (24 h, comme .pin) ou le desepingle s'il est deja epingle par ce biais
 *    (registre pinned_react_<chat>, meme registre alimente par .pin/.unpin).
 *  - ⭐ (defaut, save_emoji_<chat>) : enregistre le message dans le chat
 *    prive de la session (transfert du contenu si le message complet est en
 *    cache memoire, sinon resume texte du cache persistant).
 *  - ⚠️ (defaut, warn_emoji_<chat>) : donne un avertissement a l'auteur du
 *    message reagit (systeme warns_<chat> / warnlimit_<chat> des protections,
 *    expulsion automatique au seuil si le bot est admin).
 *
 * Event Baileys 7 : 'messages.reaction' ->
 *   [{ key: <cle du message cible>, reaction: { text, key: <cle de la reaction> } }]
 *
 * Actif uniquement dans les groupes autorises de l'application
 * (group-allowlist) et lisibles par le bot (group-owner), comme les autres
 * handlers. Persistance via lib/message-cache (apres redemarrage OK).
 */

const db = require('../lib/database');
const msgCache = require('../lib/message-cache');
const style = require('../config/style');

let groupAllowlist = null;
let groupOwner = null;
let getGroupMeta = null;
let phoneOf = null;
let pretty = null;
let getFullCachedMessage = null;
try { groupAllowlist = require('../lib/group-allowlist'); } catch (e) {}
try { groupOwner = require('../core/group-owner'); } catch (e) {}
try { ({ getGroupMeta } = require('../lib/helpers')); } catch (e) {}
try { ({ phoneOf, pretty } = require('../lib/phone')); } catch (e) {}
try {
  const ad = require('./antidelete-handler');
  getFullCachedMessage = (chatId, id) =>
    (ad.getCachedMessage && ad.getCachedMessage(chatId, id)) ||
    (ad.getCachedMessageAnyChat && ad.getCachedMessageAnyChat(id)) ||
    null;
} catch (e) {}

// Emojis "faisant autorite" : le selecteur de variation ne change pas le sens.
const canon = (emoji) => String(emoji || '').replace(/\uFE0F/g, '').trim();
const num = (jid) => String(jid || '').split('@')[0].split(':')[0];
const sameNum = (a, b) => num(a) !== '' && num(a) === num(b);
const idsOf = (p) => [p.id, p.lid, p.phoneNumber, p.jid].filter(Boolean);

function isBotAdminNow(sock, meta) {
  if (!meta || !Array.isArray(meta.participants)) return false;
  const ids = [sock && sock.user && sock.user.id, sock && sock.user && sock.user.lid].filter(Boolean);
  return meta.participants.some((p) => p.admin && idsOf(p).some((i) => ids.some((b) => sameNum(b, i))));
}

function ownJid(sock) {
  const id = sock && sock.user && sock.user.id;
  if (!id) return null;
  const user = String(id).split('@')[0].split(':')[0];
  const server = (String(id).split('@')[1] || 's.whatsapp.net').replace(/:\d+$/, '');
  return user ? `${user}@${server}` : null;
}

async function reactSafe(sock, chatId, key, text) {
  try {
    await sock.sendMessage(chatId, { react: { text, key } });
  } catch (e) { /* best effort */ }
}

function getPins(chatId) {
  try { return db.getSetting(`pinned_react_${chatId}`, {}) || {}; } catch (e) { return {}; }
}
function setPins(chatId, pins) {
  try { db.setSetting(`pinned_react_${chatId}`, pins); } catch (e) {}
}

async function handleTrash(sock, chatId, targetKey) {
  await sock.sendMessage(chatId, { delete: targetKey });
  const pins = getPins(chatId);
  if (pins[targetKey.id]) { delete pins[targetKey.id]; setPins(chatId, pins); }
  await reactSafe(sock, chatId, targetKey, '✅');
  console.log('[REACT] message supprimé par réaction 🗑️:', chatId, targetKey.id);
}

async function handlePinToggle(sock, chatId, targetKey) {
  const pins = getPins(chatId);
  const now = Date.now();
  const pinned = (pins[targetKey.id] || 0) > now;
  const pinKey = {
    id: targetKey.id,
    remoteJid: chatId,
    fromMe: !!targetKey.fromMe,
    participant: targetKey.participant || undefined,
  };
  if (pinned) {
    await sock.sendMessage(chatId, { pin: { type: 2, time: 0, message: { key: pinKey } } });
    delete pins[targetKey.id];
    setPins(chatId, pins);
    await reactSafe(sock, chatId, targetKey, '✅');
    console.log('[REACT] message désépinglé par réaction 📌:', chatId, targetKey.id);
  } else {
    await sock.sendMessage(chatId, { pin: { type: 1, time: 86400, message: { key: pinKey } } });
    pins[targetKey.id] = now + 86400000;
    setPins(chatId, pins);
    await reactSafe(sock, chatId, targetKey, '✅');
    console.log('[REACT] message épinglé par réaction 📌:', chatId, targetKey.id);
  }
}

async function handleSave(sock, chatId, targetKey, reactedEntry) {
  const selfJid = ownJid(sock);
  if (!selfJid) throw new Error('session locale introuvable');
  let full = null;
  try { full = getFullCachedMessage && getFullCachedMessage(chatId, targetKey.id); } catch (e) {}
  if (full && full.message) {
    await sock.sendMessage(selfJid, { forward: full, force: true });
    await reactSafe(sock, chatId, targetKey, '✅');
    console.log('[REACT] message enregistré (transfert complet):', chatId, targetKey.id);
    return;
  }
  const author = (reactedEntry && reactedEntry.sender) || targetKey.participant || '-';
  const text = (reactedEntry && reactedEntry.text) || '(media, contenu complet indisponible)';
  await sock.sendMessage(selfJid, {
    text: `⭐ Message enregistré\nDiscussion : ${chatId}\nAuteur : ${author}\nTexte : ${text}\nID : ${targetKey.id}`,
  });
  await reactSafe(sock, chatId, targetKey, '✅');
  console.log('[REACT] message enregistré (texte seul, cache mémoire absent):', chatId, targetKey.id);
}

async function handleWarn(sock, chatId, targetKey) {
  const sender = targetKey.participant;
  if (!sender) throw new Error('auteur introuvable');
  let meta = null;
  try { meta = getGroupMeta ? await getGroupMeta(sock, chatId) : null; } catch (e) {}
  const botAdmin = isBotAdminNow(sock, meta);
  let label = sender;
  try {
    const phone = phoneOf && meta ? phoneOf(sock, meta, sender) : null;
    label = (pretty ? pretty(phone || sender) : null) || sender;
  } catch (e) {}
  const violation = 'réaction ⚠️ du propriétaire';

  const warns = db.getSetting(`warns_${chatId}`, {});
  warns[sender] = (warns[sender] || 0) + 1;
  db.setSetting(`warns_${chatId}`, warns);
  const limit = db.getSetting(`warnlimit_${chatId}`, 3);

  if (warns[sender] >= limit) {
    if (botAdmin) {
      try {
        await sock.groupParticipantsUpdate(chatId, [sender], 'remove');
        delete warns[sender];
        db.setSetting(`warns_${chatId}`, warns);
        await sock.sendMessage(chatId, {
          text: style.tWarn('moderation.removed_after_warnings', { member: label, limit, violation }),
          mentions: [sender],
        });
        console.log('[REACT] ⚠️ auteur expulsé après avertissements:', chatId, sender);
        return;
      } catch (e) {
        await sock.sendMessage(chatId, { text: style.tError('moderation.removal_failed') });
        throw e;
      }
    }
    await sock.sendMessage(chatId, {
      text: style.tWarn('moderation.warn_limit_no_admin', { member: label, count: warns[sender], limit }),
      mentions: [sender],
    });
    await reactSafe(sock, chatId, targetKey, '✅');
    return;
  }

  await sock.sendMessage(chatId, {
    text: style.tWarn('moderation.warning_count', { member: label, violation, count: warns[sender], limit }),
    mentions: [sender],
  });
  await reactSafe(sock, chatId, targetKey, '✅');
  console.log('[REACT] ⚠️ avertissement donné:', chatId, sender, warns[sender] + '/' + limit);
}

async function handleReactionUpdates(sock, updates, sessionName) {
  for (const entry of updates || []) {
    try {
      const targetKeyIn = entry && entry.key;
      const reaction = entry && entry.reaction;
      if (!targetKeyIn || !targetKeyIn.id || !reaction) continue;

      const emoji = canon(reaction.text);
      if (!emoji) continue; // retrait de reaction : ignore

      const chatId = targetKeyIn.remoteJid;
      if (!chatId || !chatId.endsWith('@g.us')) continue; // groupes uniquement

      // Session connectee au bot uniquement (reaction.key.fromMe).
      const reactionKey = reaction.key || {};
      if (!reactionKey.fromMe) continue;

      // Groupes selectionnes dans l'application uniquement.
      if (sessionName && groupAllowlist) {
        let authorized = false;
        try { authorized = groupAllowlist.isGroupAuthorized(sessionName, chatId); } catch (e) {}
        if (!authorized) continue;
      }
      if (groupOwner) {
        try { if (!groupOwner.canRead(sock, chatId)) continue; } catch (e) {}
      }

      const trashEmoji = canon(db.getSetting(`delete_emoji_${chatId}`, '🗑️'));
      const pinEmoji = canon(db.getSetting(`pin_emoji_${chatId}`, '📌'));
      const saveEmoji = canon(db.getSetting(`save_emoji_${chatId}`, '⭐'));
      const warnEmoji = canon(db.getSetting(`warn_emoji_${chatId}`, '⚠️'));
      const action =
        emoji === trashEmoji ? 'trash' :
        emoji === pinEmoji ? 'pin' :
        emoji === saveEmoji ? 'save' :
        emoji === warnEmoji ? 'warn' : null;
      if (!action) continue;

      // Cible : le message cite en priorite si le message reagit est une reponse.
      const reactedEntry = msgCache.get(chatId, targetKeyIn.id);
      let targetKey = null;
      const quotedId = reactedEntry && reactedEntry.quotedId;
      if (quotedId) {
        const quotedEntry = msgCache.get(chatId, quotedId);
        if (quotedEntry && quotedEntry.key) targetKey = quotedEntry.key;
      }
      if (!targetKey && reactedEntry && reactedEntry.key) targetKey = reactedEntry.key;
      if (!targetKey) {
        targetKey = {
          remoteJid: chatId,
          id: targetKeyIn.id,
          fromMe: !!targetKeyIn.fromMe,
          participant: targetKeyIn.participant || reactionKey.participant || undefined,
        };
      }

      try {
        if (action === 'trash') await handleTrash(sock, chatId, targetKey);
        else if (action === 'pin') await handlePinToggle(sock, chatId, targetKey);
        else if (action === 'save') await handleSave(sock, chatId, targetKey, reactedEntry);
        else await handleWarn(sock, chatId, targetKey);
      } catch (e) {
        await reactSafe(sock, chatId, targetKey, '❌');
        console.log('[REACT] action ' + action + ' échouée:', chatId, targetKey.id, String((e && e.message) || e).slice(0, 160));
      }
    } catch (e) {
      console.error('[REACT] erreur de traitement de reaction :', (e && e.message) || e);
    }
  }
}

function attachReactionHandler(sock, sessionName) {
  if (!sock || sock.__djReactionAttached) return;
  sock.__djReactionAttached = true;
  sock.ev.on('messages.reaction', (updates) => {
    handleReactionUpdates(sock, updates, sessionName).catch((e) =>
      console.error('[REACT] erreur:', (e && e.message) || e));
  });
}

module.exports = { handleReactionUpdates, attachReactionHandler };
