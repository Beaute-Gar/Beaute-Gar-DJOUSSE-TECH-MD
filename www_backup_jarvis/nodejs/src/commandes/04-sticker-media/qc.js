'use strict';
const style = require('../../config/style');

module.exports = {
  name: 'qc',
  aliases: ['quotly', 'quote'],
  category: 'sticker-media',
  description: 'Crée un sticker citation (quote card)',
  async execute(sock, m, from, args) {
    const quotedText = m.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
      || m.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text || '';
    const text = (args.join(' ').trim() || quotedText).trim();
    if (!text) return sock.sendMessage(from, { text: style.renderInfo(['Usage : .qc <texte> (ou répondre à un message)']) });
    const who = m.pushName || 'Utilisateur';
    try {
      const payload = {
        type: 'quote', format: 'png', backgroundColor: '#1b1f2a', width: 512, height: 512, scale: 2,
        messages: [{ entities: [], avatar: true, from: { id: 1, name: who, photo: { url: '' } }, text: text.slice(0, 300), replyMessage: {} }]
      };
      const res = await fetch('https://bot.lyo.su/quote/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!data?.result?.image) throw new Error('Génération échouée');
      await sock.sendMessage(from, { sticker: Buffer.from(data.result.image, 'base64') });
    } catch (e) {
      await sock.sendMessage(from, { text: style.renderError(['Erreur qc : ' + e.message]) });
    }
  }
};
