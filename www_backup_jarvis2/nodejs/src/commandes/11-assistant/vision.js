'use strict';
const { jv, allowedHere, senderId, replyError } = require('./_shared');

module.exports = {
  name: 'vision',
  category: 'assistant',
  description: 'Décrire une image reçue (répondez à l\'image)',
  async execute(sock, m, from, args) {
    const gate = allowedHere(from);
    if (!gate.ok) return sock.sendMessage(from, { text: gate.text }).catch(() => {});
    try {
      await sock.sendPresenceUpdate('composing', from);
      // L'image citée (réponse à une image) ou l'image du message lui-même.
      const img = (await jv.quotedImageBuffer(sock, m)) || (await jv.currentImageBuffer(sock, m));
      const out = await jv.runTool('vision', {
        args: (args || []).join(' '),
        chatJid: from,
        userId: senderId(m),
        imageBuffer: img ? img.buffer : null,
        imageMime: img ? img.mime : null
      });
      if (!out || !out.ok) {
        return sock.sendMessage(from, { text: (out && out.text) || 'Répondez à une image avec .vision pour que je la décrive.' }).catch(() => {});
      }
      await sock.sendMessage(from, { text: out.text });
    } catch (e) {
      return replyError(sock, from, e);
    }
  }
};
