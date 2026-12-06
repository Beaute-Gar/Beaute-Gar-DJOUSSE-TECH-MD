'use strict';
const db = require('../lib/database');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const {
  getStoredMedia,
  findStoredAnyChat,
  buildMessageFromDescriptor,
  describeMedia,
  hasDownloadKeys,
  isViewOnceMessage,
} = require('./antidelete-handler');

async function handleAutoViewOnce(sock, m) {
  if (!m || !m.message) return;
  if (!isViewOnceMessage(m)) return;

  const from = m.key && m.key.remoteJid;
  if (!from) return;

  // Auto-vv actif par défaut ; le réglage interne vv_auto_<chat> permet de
  // désactiver le renvoi automatique sans interrompre la capture du média.
  const isEnabled = db.getSetting('vv_auto_' + from) !== false;

  const info = describeMedia(m);
  if (!info.type || !info.media) {
    console.log('[AUTO-VV] vue unique illisible:', from, m.key && m.key.id);
    return;
  }

  let buffer = null;
  let stored = getStoredMedia(from, m.key.id);
  if (!stored) {
    const hit = findStoredAnyChat(m.key.id);
    stored = hit && hit.bufferData;
  }
  if (stored && stored.buffer) {
    buffer = stored.buffer;
  }

  if (!buffer && hasDownloadKeys(info.media)) {
    try {
      buffer = await downloadMediaMessage(m, 'buffer', {}, {
        reuploadRequest: typeof sock.updateMediaMessage === 'function'
          ? (target) => sock.updateMediaMessage(target)
          : undefined
      });
    } catch (e) {
      console.log('[AUTO-VV] téléchargement direct échoué:', String((e && e.message) || e).slice(0, 160));
    }
  }

  if (!buffer || !buffer.length) {
    console.log('[AUTO-VV]', isEnabled ? 'activé mais média pas encore récupérable :' : 'désactivé pour ce chat, média conservé en capture :', info.type, m.key.id,
      'mediaKey=' + (info.media.mediaKey && info.media.mediaKey.length ? 'oui' : 'ABSENT'));
    return;
  }

  if (!isEnabled) {
    console.log('[AUTO-VV] capture conservée, renvoi auto désactivé:', info.type, m.key.id, buffer.length + ' octets');
    return;
  }

  const type = info.type;
  const mimetype = info.media.mimetype || (stored && stored.mimetype);
  const caption = info.media.caption || '';
  const payload = { mimetype: mimetype || undefined };

  if (type === 'document') {
    payload.document = buffer;
    payload.fileName = info.media.fileName || 'fichier';
    payload.caption = caption ? caption + '\n\n📥 Vue unique interceptée' : '📥 Vue unique interceptée';
  } else if (type === 'audio') {
    payload.audio = buffer;
    payload.ptt = !!(stored && stored.ptt) || !!info.media.ptt;
  } else {
    payload[type] = buffer;
    payload.caption = caption
      ? caption + '\n\n📥 Vue unique interceptée'
      : '📥 Vue unique interceptée';
  }

  try {
    await sock.sendMessage(from, payload, { quoted: m });
    console.log('[AUTO-VV] vue unique renvoyée:', type, m.key.id, buffer.length + ' octets');
  } catch (e) {
    console.error('[AUTO-VV] Erreur envoi:', e.message);
  }
}

module.exports = { handleAutoViewOnce };
