'use strict';

const style = require('../../config/style');
const db = require('../../lib/database');
const config = require('../../config/config');
const {
  downloadMediaMessage,
  extractMessageContent,
} = require('@whiskeysockets/baileys');
const {
  getStoredMedia,
  getCachedMessage,
} = require('../../handlers/antidelete-handler');

// Compatibilité avec l’ancien système antivv.
if (typeof global.antivvEnabled === 'undefined') {
  global.antivvEnabled = config.ANTIVV !== false;
}

/* -------------------------------------------------------------------------- */
/*                               Configuration                               */
/* -------------------------------------------------------------------------- */
const MAX_DOWNLOAD_ATTEMPTS = 5;
const BASE_DELAY_MS = 500;

/* -------------------------------------------------------------------------- */
/*                                   Utils                                    */
/* -------------------------------------------------------------------------- */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function log(tag, ...args) {
  console.log(`[${tag}]`, ...args);
}

function logError(tag, err) {
  console.error(`[${tag}]`, err);
}

/**
 * Normalise un JID.
 */
function normalizeJid(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (raw.includes('@')) return raw;
  return raw.replace(/[^0-9]/g, '') + '@s.whatsapp.net';
}

/**
 * Retourne le JID du bot.
 */
function getBotNumber(sock) {
  const id = sock.user?.id || '';
  return normalizeJid(id.split(':')[0]);
}

/**
 * Retourne le JID du propriétaire.
 */
function getOwnerNumber() {
  return normalizeJid(config.OWNER_NUMBER);
}

/**
 * Récupère le message cité (quoted) quel que soit le type de message.
 */
function getQuotedMessage(message, contextInfo) {
  return (
    contextInfo?.quotedMessage ||
    message.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
    message.message?.imageMessage?.contextInfo?.quotedMessage ||
    message.message?.videoMessage?.contextInfo?.quotedMessage ||
    message.message?.documentMessage?.contextInfo?.quotedMessage ||
    null
  );
}

/**
 * Déplie récursivement les structures viewOnce (sans limite de profondeur fixe).
 */
function deepUnwrapViewOnce(content, depth = 6) {
  if (!content || depth <= 0) return content;
  const inner =
    content.viewOnceMessageV2?.message ||
    content.viewOnceMessage?.message ||
    content.viewOnceMessageV2Extension?.message;
  return inner ? deepUnwrapViewOnce(inner, depth - 1) : extractMessageContent(content) || content;
}

/**
 * Retourne un objet décrivant le média d'un message.
 */
function mediaFrom(messageOrContent) {
  const raw = messageOrContent?.message ? messageOrContent.message : messageOrContent;
  const content = deepUnwrapViewOnce(raw);
  const type = content.imageMessage
    ? 'image'
    : content.videoMessage
    ? 'video'
    : content.audioMessage
    ? 'audio'
    : content.documentMessage
    ? 'document'
    : null;
  if (!type) return null;
  return {
    type,
    media: content[`${type}Message`] || null,
  };
}

/**
 * Vérifie que le media possède les clés nécessaires au téléchargement.
 */
function hasDownloadKeys(media) {
  return (
    media &&
    media.mediaKey &&
    media.mediaKey.length &&
    (media.directPath || media.url)
  );
}

/**
 * Retourne un mime par défaut selon le type de média.
 */
function defaultMime(type) {
  switch (type) {
    case 'image':
      return 'image/jpeg';
    case 'video':
      return 'video/mp4';
    case 'audio':
      return 'audio/ogg';
    default:
      return 'application/octet-stream';
  }
}

/**
 * Envoie un simple texte en réponse.
 */
async function reply(sock, message, chat, text) {
  return sock.sendMessage(chat, { text }, { quoted: message });
}

/**
 * Clone un objet JSON‑sûr (fallback sur JSON si structuredClone absent).
 */
function safeClone(obj) {
  try {
    if (typeof structuredClone === 'function') return structuredClone(obj);
    return JSON.parse(JSON.stringify(obj));
  } catch (_) {
    return obj;
  }
}

/**
 * Désactive le flag viewOnce d’un message sans altérer l’original.
 */
function patchViewOnce(target) {
  try {
    const clone = safeClone(target);
    const msg = clone?.message || clone;
    const inner =
      msg.viewOnceMessageV2?.message ||
      msg.viewOnceMessage?.message ||
      msg.viewOnceMessageV2Extension?.message ||
      msg;
    if (inner?.imageMessage) inner.imageMessage.viewOnce = false;
    if (inner?.videoMessage) inner.videoMessage.viewOnce = false;
    if (inner?.audioMessage) inner.audioMessage.viewOnce = false;
    return clone;
  } catch (_) {
    return target;
  }
}

/**
 * Télécharge le média avec plusieurs stratégies de secours et retries.
 */
async function downloadMediaWithRetry(sock, target) {
  const tryOnce = async (msg) => {
    return downloadMediaMessage(msg, 'buffer', {}, {
      reuploadRequest:
        typeof sock.updateMediaMessage === 'function'
          ? (m) => sock.updateMediaMessage(m)
          : undefined,
    });
  };

  for (let attempt = 1; attempt <= MAX_DOWNLOAD_ATTEMPTS; attempt++) {
    try {
      // 1. Essai direct
      return await tryOnce(target);
    } catch (e) {
      logError('VV-Download', `Tentative ${attempt} (direct) échouée: ${e.message}`);
    }

    try {
      // 2. Patch viewOnce
      const patched = patchViewOnce(target);
      return await tryOnce(patched);
    } catch (e) {
      logError('VV-Download', `Tentative ${attempt} (patch) échouée: ${e.message}`);
    }

    // 3. Utilisation de updateMediaMessage si disponible
    if (typeof sock.updateMediaMessage === 'function') {
      try {
        const updated = await sock.updateMediaMessage(target);
        if (updated) return await tryOnce(updated);
      } catch (e) {
        logError('VV-Download', `Tentative ${attempt} (update) échouée: ${e.message}`);
      }

      try {
        const updatedPatched = await sock.updateMediaMessage(patchViewOnce(target));
        if (updatedPatched) return await tryOnce(updatedPatched);
      } catch (e) {
        logError('VV-Download', `Tentative ${attempt} (update+patch) échouée: ${e.message}`);
      }
    }

    // 4. Attente exponentielle avant nouveau cycle
    await delay(BASE_DELAY_MS * Math.pow(2, attempt - 1));
  }
  return null;
}

/**
 * Gestion du mode auto‑vue‑once.
 */
async function handleAuto(sock, message, chat, args) {
  const current = db.getSetting(`vv_auto_${chat}`) !== false;
  const action = String(args[1] || '').toLowerCase();

  if (!action) {
    return reply(
      sock,
      message,
      chat,
      style.renderInfo([
        `Auto‑vue unique : ${current ? 'ON' : 'OFF'}`,
        'Utilisation : .vv auto on ou .vv auto off',
      ])
    );
  }

  if (!['on', 'off', 'oui', 'non'].includes(action)) {
    return reply(
      sock,
      message,
      chat,
      style.renderError([
        'Commande invalide.',
        'Utilisation : .vv auto on|off',
      ])
    );
  }

  const enabled = action === 'on' || action === 'oui';
  db.setSetting(`vv_auto_${chat}`, enabled);
  return reply(
    sock,
    message,
    chat,
    style.renderSuccess([`Auto‑vue unique : ${enabled ? 'ON' : 'OFF'}`])
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Export                                   */
/* -------------------------------------------------------------------------- */
module.exports = {
  commands: ['vv', 'vv2', 'vv3', 'viewonce'],
  description: 'Récupère un média envoyé en vue unique',
  permission: 'owner',
  group: true,
  private: true,

  name: 'vv',
  aliases: ['viewonce', 'vv2', 'vv3'],
  category: 'sticker-media',

  async execute(sock, m, from, args = []) {
    const contextInfo =
      m.message?.extendedTextMessage?.contextInfo ||
      m.message?.imageMessage?.contextInfo ||
      m.message?.videoMessage?.contextInfo ||
      m.message?.audioMessage?.contextInfo ||
      m.message?.documentMessage?.contextInfo ||
      null;

    return this.run(sock, m, args, {
      sender: from || m.key?.remoteJid,
      contextInfo,
    });
  },

  async run(sock, message, args = [], options = {}) {
    const chat = options.sender || message.key?.remoteJid;
    const contextInfo = options.contextInfo || {};

    const prefix = config.PREFIX || '.';
    const rawArgs = Array.isArray(args) ? args : [];

    const command = String(rawArgs.command || rawArgs[0] || '')
      .replace(prefix, '')
      .toLowerCase();

    const body = String(message.body || message.text || '');
    const detectedCommand = body.startsWith(prefix)
      ? body.slice(prefix.length).trim().split(/\s+/)[0].toLowerCase()
      : '';

    let cmd = ['vv', 'vv2', 'vv3', 'viewonce'].includes(command)
      ? command === 'viewonce'
        ? 'vv'
        : command
      : detectedCommand === 'viewonce'
      ? 'vv'
      : detectedCommand;

    if (!['vv', 'vv2', 'vv3'].includes(cmd)) cmd = 'vv';

    const botNumber = getBotNumber(sock);
    const ownerNumber = getOwnerNumber();

    const actor = normalizeJid(
      message.key?.participant ||
        message.participant ||
        (message.key?.fromMe ? botNumber : '')
    );

    const isOwner = actor === ownerNumber;
    const isBot = !!message.key?.fromMe || actor === botNumber;

    if (!isOwner && !isBot) {
      return reply(
        sock,
        message,
        chat,
        style.renderError(['Accès refusé.', 'Cette commande est réservée au propriétaire du bot.'])
      );
    }

    // Mode auto‑vv
    if (rawArgs[0] && String(rawArgs[0]).toLowerCase() === 'auto') {
      return handleAuto(sock, message, chat, rawArgs);
    }

    const quoted = getQuotedMessage(message, contextInfo);
    if (!quoted) {
      return reply(
        sock,
        message,
        chat,
        style.renderInfo([
          'Répondez directement à une photo, vidéo, audio ou document en vue unique.',
          `Commande : ${prefix}${cmd}`,
        ])
      );
    }

    const content = deepUnwrapViewOnce(quoted);
    const mediaInfo = mediaFrom(content);
    if (!mediaInfo) {
      return reply(
        sock,
        message,
        chat,
        style.renderError([
          'Ce message ne contient pas de média compatible.',
          'Formats pris en charge : image, vidéo, audio et document.',
        ])
      );
    }

    const stanzaId = contextInfo.stanzaId || null;
    const remoteJid = message.key?.remoteJid || chat;

    let buffer = null;
    let media = mediaInfo.media;
    let type = mediaInfo.type;

    // 1️⃣ Recherche dans le cache anti‑suppression
    if (stanzaId) {
      const stored = getStoredMedia(remoteJid, stanzaId);
      if (stored?.buffer) {
        buffer = stored.buffer;
        type = stored.type || type;
        media = {
          ...media,
          mimetype: stored.mimetype || media?.mimetype,
          caption: stored.caption || media?.caption,
          ptt: stored.ptt ?? media?.ptt,
        };
        log('VV-Cache', 'Média trouvé dans le cache anti‑suppression');
      }
    }

    // 2️⃣ Recherche du message original dans le cache
    if (!buffer && stanzaId) {
      const cached = getCachedMessage(remoteJid, stanzaId);
      if (cached) {
        const cachedInfo = mediaFrom(cached);
        if (cachedInfo?.media && hasDownloadKeys(cachedInfo.media)) {
          type = cachedInfo.type;
          media = cachedInfo.media;
          buffer = await downloadMediaWithRetry(sock, cached);
          if (buffer) log('VV-Cache', 'Média récupéré depuis le cache de messages');
        }
      }
    }

    // 3️⃣ Tentative de téléchargement direct (cible construite)
    if (!buffer) {
      const target = {
        key: {
          ...message.key,
          remoteJid,
          id: stanzaId || message.key?.id,
          participant: contextInfo.participant || message.key?.participant,
        },
        message: content,
      };

      if (hasDownloadKeys(media)) {
        buffer = await downloadMediaWithRetry(sock, target);
      }

      // 4️⃣ Fallback : updateMediaMessage + re‑download
      if (!buffer && typeof sock.updateMediaMessage === 'function') {
        try {
          const updated = await sock.updateMediaMessage(target);
          if (updated) {
            const updatedInfo = mediaFrom(updated);
            if (updatedInfo?.media) {
              type = updatedInfo.type;
              media = updatedInfo.media;
              buffer = await downloadMediaWithRetry(sock, updated);
            }
          }
        } catch (e) {
          logError('VV-Update', e);
        }
      }

      // 5️⃣ Dernier essai : télécharger le quoted brut
      if (!buffer) {
        const quotedTarget = {
          key: {
            ...message.key,
            remoteJid,
            id: stanzaId || message.key?.id,
            participant: contextInfo.participant || message.key?.participant,
          },
          message: quoted,
        };
        buffer = await downloadMediaWithRetry(sock, quotedTarget);
      }
    }

    if (!buffer) {
      logError('VV', {
        hasKeys: hasDownloadKeys(media),
        type,
        stanzaId,
        remoteJid,
      });
      return reply(
        sock,
        message,
        chat,
        style.renderError(['Impossible de récupérer ce média en vue unique.'])
      );
    }

    const caption = '_DOWNLOAD VIEW ONCE BY DJOUSSE‑TECH_';
    let recipient = chat;
    if (cmd === 'vv2') recipient = botNumber;
    if (cmd === 'vv3') recipient = ownerNumber;

    if (!recipient) {
      return reply(
        sock,
        message,
        chat,
        style.renderError(['Destinataire introuvable. Vérifiez la configuration du propriétaire.'])
      );
    }

    try {
      const sendOpts = {
        caption,
        mimetype: media?.mimetype || defaultMime(type),
      };

      if (type === 'image') {
        await sock.sendMessage(recipient, { image: buffer, ...sendOpts });
      } else if (type === 'video') {
        await sock.sendMessage(recipient, { video: buffer, ...sendOpts });
      } else if (type === 'audio') {
        await sock.sendMessage(recipient, {
          audio: buffer,
          ...sendOpts,
          ptt: !!media?.ptt,
        });
      } else if (type === 'document') {
        await sock.sendMessage(recipient, {
          document: buffer,
          fileName: media?.fileName || 'media',
          ...sendOpts,
        });
      } else {
        return reply(
          sock,
          message,
          chat,
          style.renderError(['Type de média non pris en charge.'])
        );
      }

      // Réaction de confirmation (non bloquante)
      try {
        await sock.sendMessage(chat, { react: { text: '✅', key: message.key } });
      } catch (_) {}

      log(
        'VV',
        `Média envoyé via ${cmd} → ${recipient} (${type}, ${buffer.length} octets)`
      );
    } catch (err) {
      logError('VV‑Send', err);
      return reply(
        sock,
        message,
        chat,
        style.renderError([
          'Le média a été récupéré, mais son envoi a échoué.',
          'Vérifiez votre connexion WhatsApp et réessayez.',
        ])
      );
    }
  },
};
