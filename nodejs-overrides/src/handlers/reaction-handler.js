'use strict';

/**
 * reaction-handler.js — actions par reaction dans les groupes selectionnes.
 *
 * Declencheur : uniquement la session connectee au bot (reaction.fromMe,
 * c'est-a-dire un appareil du compte proprietaire). Les reactions des autres
 * membres (meme admins) sont ignorees.
 *
 *  - 🗑️ (defaut, delete_emoji_<chat>) : supprime le message reagit pour tout
 *    le monde ; si ce message est une reponse, c'est le message CITE qui est
 *    supprime (prioritaire). Le bot doit etre admin du groupe pour supprimer
 *    les messages des autres (sinon WhatsApp refuse : reaction ❌ en retour).
 *  - 📌 (defaut, pin_emoji_<chat>) : epingle le message reagit (24 h, comme
 *    la commande .pin).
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

let groupAllowlist = null;
let groupOwner = null;
try { groupAllowlist = require('../lib/group-allowlist'); } catch (e) {}
try { groupOwner = require('../core/group-owner'); } catch (e) {}

// Emojis "faisant autorite" : le selecteur de variation ne change pas le sens.
const canon = (emoji) => String(emoji || '').replace(/\uFE0F/g, '').trim();

async function reactSafe(sock, chatId, key, text) {
  try {
    await sock.sendMessage(chatId, { react: { text, key } });
  } catch (e) { /* best effort */ }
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
      const isTrash = emoji === trashEmoji;
      const isPin = !isTrash && emoji === pinEmoji;
      if (!isTrash && !isPin) continue;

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

      if (isTrash) {
        try {
          await sock.sendMessage(chatId, { delete: targetKey });
          await reactSafe(sock, chatId, targetKey, '✅');
          console.log('[REACT] message supprimé par réaction 🗑️:', chatId, targetKey.id);
        } catch (e) {
          await reactSafe(sock, chatId, targetKey, '❌');
          console.log('[REACT] suppression échouée (bot admin requis ?):', chatId, targetKey.id, String((e && e.message) || e).slice(0, 160));
        }
      } else {
        try {
          await sock.sendMessage(chatId, {
            pin: {
              type: 1,
              time: 86400,
              message: {
                key: {
                  id: targetKey.id,
                  remoteJid: chatId,
                  fromMe: !!targetKey.fromMe,
                  participant: targetKey.participant || undefined,
                },
              },
            },
          });
          await reactSafe(sock, chatId, targetKey, '✅');
          console.log('[REACT] message épinglé par réaction 📌:', chatId, targetKey.id);
        } catch (e) {
          await reactSafe(sock, chatId, targetKey, '❌');
          console.log('[REACT] épinglage échoué (bot admin requis ?):', chatId, targetKey.id, String((e && e.message) || e).slice(0, 160));
        }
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
