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

const MAX_DOWNLOAD_ATTEMPTS = 5;
const BASE_DELAY_MS = 500;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function log(tag, ...args) {
  console.log(`[${tag}]`, ...args);
}

function logError(tag, err) {
  console.error(`[${tag}]`, err);
}

function normalizeJid(value) {
  if (!value) return '';
  const raw = String(value).trim();
  if (raw.includes('@')) return raw;
  return raw.replace(/[^0-9]/g, '') + '@s.whatsapp.net';
}

function getBotNumber(sock) {
  const id = sock?.user?.id || '';
  return normalizeJid(id.split(':')[0]);
}

function getOwnerNumber() {
  return normalizeJid(config.OWNER_NUMBER || config.ownerNumber);
}

function getQuotedMessage(message, contextInfo) {
  return (
    contextInfo?.quotedMessage ||
    message?.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
    message?.message?.imageMessage?.contextInfo?.quotedMessage ||
    message?.message?.videoMessage?.contextInfo?.quotedMessage ||
    message?.message?.audioMessage?.contextInfo?.quotedMessage ||
    message?.message?.documentMessage?.contextInfo?.quotedMessage ||
    null
  );
}

function deepUnwrapViewOnce(content, depth = 6) {
  if (!content || depth <= 0) return content;
  const inner =
    content.viewOnceMessageV2?.message ||
    content.viewOnceMessage?.message ||
    content.viewOnceMessageV2Extension?.message;
  return inner ? deepUnwrapViewOnce(inner, depth - 1) : extractMessageContent(content) || content;
}

function mediaFrom(messageOrContent) {
  const raw = messageOrContent?.message ? messageOrContent.message : messageOrContent;
  const content = deepUnwrapViewOnce(raw);
  const type = content?.imageMessage
    ? 'image'
    : content?.videoMessage
    ? 'video'
    : content?.audioMessage
    ? 'audio'
    : content?.documentMessage
    ? 'document'
    : null;
  if (!type) return null;
  return {
    type,
    media: content[`${type}Message`] || null,
  };
}

function hasDownloadKeys(media) {
  return (
    media &&
    media.mediaKey &&
    media.mediaKey.length &&
    (media.directPath || media.url)
  );
}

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

async function reply(sock, message, chat, text) {
  return sock.sendMessage(chat, { text }, { quoted: message });
}

function safeClone(obj) {
  try {
    if (typeof structuredClone === 'function') return structuredClone(obj);
    return JSON.parse(JSON.stringify(obj));
  } catch (_) {
    return obj;
  }
}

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
      return await tryOnce(target);
    } catch (e) {
      logError('VV-Download', `Tentative ${attempt} (direct) : ${e.message}`);
    }

    try {
      const patched = patchViewOnce(target);
      return await tryOnce(patched);
    } catch (e) {
      logError('VV-Download', `Tentative ${attempt} (patch) : ${e.message}`);
    }

    if (typeof sock.updateMediaMessage === 'function') {
      try {
        const updated = await sock.updateMediaMessage(target);
        if (updated) return await tryOnce(updated);
      } catch (e) {
        logError('VV-Download', `Tentative ${attempt} (update) : ${e.message}`);
      }

      try {
        const updatedPatched = await sock.updateMediaMessage(patchViewOnce(target));
        if (updatedPatched) return await tryOnce(updatedPatched);
      } catch (e) {
        logError('VV-Download', `Tentative ${attempt} (update+patch) : ${e.message}`);
      }
    }

    await delay(BASE_DELAY_MS * Math.pow(2, attempt - 1));
  }
  return null;
}

async function handleAuto(sock, message, chat, args) {
  const current = db.getSetting(`vv_auto_${chat}`) !== false;
  const action = String(args[1] || '').toLowerCase();

  if (!action) {
    return reply(
      sock,
      message,
      chat,
      style.renderInfo([
        `Anti Vue Unique Auto : ${current ? 'ACTIVÉ' : 'DÉSACTIVÉ'}`,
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
    style.renderSuccess([`Anti Vue Unique Auto : ${enabled ? 'ACTIVÉ' : 'DÉSACTIVÉ'}`])
  );
}

module.exports = {
  name: 'vv',
  aliases: ['viewonce', 'vv2', 'vv3', 'antivv'],
  category: 'sticker-media',
  description: 'Récupère et déverrouille un média envoyé en vue unique',

  async execute(sock, m, from, args = [], ctx = {}) {
    const contextInfo =
      m.message?.extendedTextMessage?.contextInfo ||
      m.message?.imageMessage?.contextInfo ||
      m.message?.videoMessage?.contextInfo ||
      m.message?.audioMessage?.contextInfo ||
      m.message?.documentMessage?.contextInfo ||
      null;

    const chat = from || m.key?.remoteJid;
    const rawArgs = Array.isArray(args) ? args : [];

    // Vérification propre des permissions du propriétaire via ctx et fallbacks
    const botNumber = getBotNumber(sock);
    const ownerNumber = getOwnerNumber();
    const actor = normalizeJid(
      m.key?.participant || m.participant || (m.key?.fromMe ? botNumber : '')
    );

    const isOwner = ctx.isOwner || ctx.isSessionOwner || actor === ownerNumber || actor.includes(ownerNumber);
    const isBot = m.key?.fromMe || actor === botNumber;

    if (!isOwner && !isBot) {
      return reply(
        sock,
        m,
        chat,
        style.renderError(['Accès refusé.', 'Cette commande est réservée au propriétaire du bot.'])
      );
    }

    if (rawArgs[0] && String(rawArgs[0]).toLowerCase() === 'auto') {
      return handleAuto(sock, m, chat, rawArgs);
    }

    const command = (rawArgs[0] || 'vv').toLowerCase().replace(/^\./, '');
    let cmd = ['vv', 'vv2', 'vv3'].includes(command) ? command : 'vv';

    const quoted = getQuotedMessage(m, contextInfo);
    if (!quoted) {
      return reply(
        sock,
        m,
        chat,
        style.renderInfo([
          'Répondez directement à une photo, vidéo, audio ou document en vue unique.',
          'Commandes disponibles :',
          '• .vv : Renvoie le média dans le chat actuel',
          '• .vv2 : Envoie le média dans votre discussion avec le bot',
          '• .vv3 : Envoie le média au numéro du propriétaire',
          '• .vv auto on|off : Active/Désactive l\'anti vue unique automatique'
        ])
      );
    }

    const content = deepUnwrapViewOnce(quoted);
    const mediaInfo = mediaFrom(content);
    if (!mediaInfo) {
      return reply(
        sock,
        m,
        chat,
        style.renderError([
          'Ce message ne contient pas de média en vue unique compatible.',
          'Formats pris en charge : image, vidéo, note vocale (audio) et document.'
        ])
      );
    }

    const stanzaId = contextInfo.stanzaId || null;
    const remoteJid = m.key?.remoteJid || chat;

    let buffer = null;
    let media = mediaInfo.media;
    let type = mediaInfo.type;

    // 1. Recherche dans le cache anti-suppression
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
        log('VV-Cache', 'Média trouvé dans le cache anti-suppression');
      }
    }

    // 2. Recherche du message original dans le cache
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

    // 3. Téléchargement direct
    if (!buffer) {
      const target = {
        key: {
          ...m.key,
          remoteJid,
          id: stanzaId || m.key?.id,
          participant: contextInfo.participant || m.key?.participant,
        },
        message: content,
      };

      if (hasDownloadKeys(media)) {
        buffer = await downloadMediaWithRetry(sock, target);
      }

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

      if (!buffer) {
        const quotedTarget = {
          key: {
            ...m.key,
            remoteJid,
            id: stanzaId || m.key?.id,
            participant: contextInfo.participant || m.key?.participant,
          },
          message: quoted,
        };
        buffer = await downloadMediaWithRetry(sock, quotedTarget);
      }
    }

    if (!buffer) {
      return reply(
        sock,
        m,
        chat,
        style.renderError(['Impossible de récupérer ce média en vue unique.', 'Le média a peut-être expiré sur les serveurs WhatsApp.'])
      );
    }

    const captionText = style.box('VIEW ONCE - DJOUSSE TECH MD', [
      '👁️ Média en vue unique récupéré avec succès !',
      `📄 Type : ${type.toUpperCase()}`,
      '🔐 Protégé et délivré par DJOUSSE TECH MD'
    ]);

    let recipient = chat;
    if (cmd === 'vv2') recipient = botNumber;
    if (cmd === 'vv3') recipient = ownerNumber;

    if (!recipient) recipient = chat;

    try {
      const sendOpts = {
        mimetype: media?.mimetype || defaultMime(type),
      };

      if (type === 'image') {
        await sock.sendMessage(recipient, { image: buffer, caption: captionText, ...sendOpts });
      } else if (type === 'video') {
        await sock.sendMessage(recipient, { video: buffer, caption: captionText, ...sendOpts });
      } else if (type === 'audio') {
        await sock.sendMessage(recipient, {
          audio: buffer,
          caption: captionText,
          ...sendOpts,
          ptt: !!media?.ptt,
        });
      } else if (type === 'document') {
        await sock.sendMessage(recipient, {
          document: buffer,
          fileName: media?.fileName || 'media_view_once',
          caption: captionText,
          ...sendOpts,
        });
      }

      try {
        await sock.sendMessage(chat, { react: { text: '👁️', key: m.key } });
      } catch (_) {}

      log('VV', `Média déverrouillé avec succès via .${cmd} -> ${recipient}`);
    } catch (err) {
      logError('VV-Send', err);
      return reply(
        sock,
        m,
        chat,
        style.renderError(['Le média a été récupéré, mais son envoi a échoué.', (err && err.message) || ''])
      );
    }
  }
};
