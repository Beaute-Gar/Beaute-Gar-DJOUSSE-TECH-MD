'use strict';

const style = require('../../config/style');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const {
  getStoredMedia,
  findStoredAnyChat,
  getCachedMessage,
  captureViewOnce,
  isViewOnceMessage,
  describeMedia,
  patchForDownload
} = require('../../handlers/antidelete-handler');

module.exports = {
  name: 'vv',
  aliases: ['rvo', 'viewonce', 'vvphoto', 'vvvideo'],
  category: 'sticker-media',
  description: 'Récupère et déverrouille une photo ou vidéo à vue unique',

  async execute(sock, m, from) {
    const contextInfo = m.message?.extendedTextMessage?.contextInfo;
    const quotedMsg = contextInfo?.quotedMessage;
    const quotedId = contextInfo?.stanzaId;

    // 1. Déterminer le message cible (message cité ou le message lui-même)
    let targetMessage = null;
    let targetId = null;

    if (quotedMsg && quotedId) {
      targetId = quotedId;
      // Préférer le message original en cache : il porte le vrai timestamp
      // (indispensable au reçu de retry) et les clés si elles sont arrivées.
      // Le quotedMessage seul est souvent un stub sans clé ni timestamp.
      const cachedOrig = getCachedMessage(from, quotedId);
      if (cachedOrig && cachedOrig.message) {
        targetMessage = cachedOrig;
      } else {
        targetMessage = {
          key: {
            remoteJid: from,
            id: quotedId,
            participant: contextInfo.participant
          },
          message: quotedMsg
        };
      }
    } else if (isViewOnceMessage(m)) {
      targetId = m.key?.id;
      targetMessage = m;
    }

    if (!targetMessage) {
      return sock.sendMessage(from, {
        text: style.tError('Citez (répondez à) un message à vue unique avec .vv pour le déverrouiller.')
      }, { quoted: m });
    }

    try {
      // Indicateur visuel de traitement
      await sock.sendMessage(from, { react: { text: '⏳', key: m.key } });

      let buffer = null;
      let mimetype = null;
      let type = null;
      let caption = '';

      // A. Recherche préalable dans le cache / stockage automatique antidelete
      let stored = getStoredMedia(from, targetId);
      if (!stored && targetId) {
        const hit = findStoredAnyChat(targetId);
        stored = hit && hit.bufferData;
      }

      if (stored && stored.buffer) {
        buffer = stored.buffer;
        mimetype = stored.mimetype;
        type = stored.type;
        caption = stored.caption || '';
      }

      // B. Si absent du cache, tenter la capture directe via captureViewOnce
      if (!buffer) {
        const captured = await captureViewOnce(sock, targetMessage);
        if (captured && captured.buffer) {
          buffer = captured.buffer;
          mimetype = captured.mimetype;
          type = captured.type;
          caption = captured.caption || '';
        }
      }

      // B2. Attente active de la réexpédition : quand l'expéditeur est le
      // téléphone principal (Android), la clé peut n'arriver que plusieurs
      // secondes (voire après plusieurs tours PDO/retry) après le .vv.
      // On sonde le stockage partagé en relançant la capture par tours.
      for (let round = 1; round <= 5 && (!buffer || !buffer.length); round++) {
        await new Promise((resolve) => setTimeout(resolve, 10000));
        let againStored = getStoredMedia(from, targetId);
        if (!againStored && targetId) {
          const hit2 = findStoredAnyChat(targetId);
          againStored = hit2 && hit2.bufferData;
        }
        if (againStored && againStored.buffer) {
          buffer = againStored.buffer;
          mimetype = againStored.mimetype;
          type = againStored.type;
          caption = againStored.caption || '';
          break;
        }
        const recaptured = await captureViewOnce(sock, targetMessage);
        if (recaptured && recaptured.buffer) {
          buffer = recaptured.buffer;
          mimetype = recaptured.mimetype;
          type = recaptured.type;
          caption = recaptured.caption || '';
          break;
        }
        console.log('[VV-CMD] attente round ' + round + '/5 : média pas encore récupérable pour', targetId);
      }

      // C. Tentative secours de téléchargement direct avec patchForDownload
      if (!buffer) {
        const info = describeMedia(targetMessage);
        if (info && info.type && info.media) {
          type = info.type;
          mimetype = info.media.mimetype;
          caption = info.media.caption || '';

          try {
            const patched = patchForDownload(targetMessage);
            buffer = await downloadMediaMessage(patched, 'buffer', {}, {
              reuploadRequest: typeof sock.updateMediaMessage === 'function'
                ? (msg) => sock.updateMediaMessage(msg)
                : undefined
            });
          } catch (e) {
            console.log('[VV-CMD] Téléchargement direct échoué:', e && e.message);
          }
        }
      }

      // Si le média n'est pas encore téléchargeable (placeholder en cours)
      if (!buffer || !buffer.length) {
        await sock.sendMessage(from, { react: { text: '❌', key: m.key } });
        return sock.sendMessage(from, {
          text: style.tError('Impossible de récupérer ce média à vue unique pour le moment (la clé n\'a pas encore été réémise par WhatsApp).')
        }, { quoted: m });
      }

      // Construction de la réponse selon le type de média
      const payload = {};
      const finalCaption = caption ? `${caption}\n\n📥 *Vue unique déverrouillée*` : '📥 *Vue unique déverrouillée*';

      if (type === 'video') {
        payload.video = buffer;
        payload.mimetype = mimetype || 'video/mp4';
        payload.caption = finalCaption;
      } else if (type === 'audio') {
        payload.audio = buffer;
        payload.mimetype = mimetype || 'audio/ogg; codecs=opus';
        payload.ptt = true;
      } else if (type === 'document') {
        payload.document = buffer;
        payload.mimetype = mimetype || 'application/octet-stream';
        payload.caption = finalCaption;
      } else {
        payload.image = buffer;
        payload.mimetype = mimetype || 'image/jpeg';
        payload.caption = finalCaption;
      }

      await sock.sendMessage(from, payload, { quoted: m });
      await sock.sendMessage(from, { react: { text: '✅', key: m.key } });

    } catch (err) {
      console.error('[VV-CMD ERROR]', err);
      await sock.sendMessage(from, { react: { text: '❌', key: m.key } });
      await sock.sendMessage(from, {
        text: style.tError(`Erreur lors de la récupération : ${err.message}`)
      }, { quoted: m });
    }
  }
};
