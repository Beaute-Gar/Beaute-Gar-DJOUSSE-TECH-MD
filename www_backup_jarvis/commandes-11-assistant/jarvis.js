'use strict';
const { jv, allowedHere, replyError } = require('./_shared');

module.exports = {
  name: 'jarvis',
  aliases: ['assistant'],
  category: 'assistant',
  description: 'Pose une question à votre assistant Jarvis',
  async execute(sock, m, from, args) {
    const gate = allowedHere(from);
    if (!gate.ok) return sock.sendMessage(from, { text: gate.text }).catch(() => {});

    const q = (args || []).join(' ').trim();
    if (!q || /^aide$|^help$/i.test(q)) {
      return sock.sendMessage(from, { text: jv.helpText() }).catch(() => {});
    }
    try {
      await sock.sendPresenceUpdate('composing', from);
      const r = await jv.route({ text: q, chatJid: from, userId: (m.key && m.key.participant) || from });
      if (r.image) {
        await sock.sendMessage(from, { image: { url: r.image }, caption: r.caption || q.slice(0, 100) });
      } else {
        await sock.sendMessage(from, { text: r.text || 'Je n\'ai pas de réponse pour le moment.' });
      }
    } catch (e) {
      return replyError(sock, from, e);
    }
  }
};
