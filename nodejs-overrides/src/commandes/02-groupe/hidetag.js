'use strict';
const style = require('../../config/style');
const { isGroup, getGroupMeta } = require('../../lib/helpers');

module.exports = {
  name: 'hidetag',
  aliases: ['htag'],
  category: 'groupe',
  description: 'Envoie un message en mentionnant silencieusement tous les membres du groupe',
  adminOnly: true,
  groupOnly: true,
  async execute(sock, m, from, args) {
    if (!isGroup(from)) return sock.sendMessage(from, { text: style.renderError(['Réservé aux groupes.']) });
    const meta = await getGroupMeta(sock, from);
    if (!meta || !Array.isArray(meta.participants)) {
      return sock.sendMessage(from, { text: style.renderError(['Impossible de récupérer les membres.']) });
    }

    const text = args.join(' ') || (m.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation || '');
    if (!text) {
      return sock.sendMessage(from, { text: style.renderError(['Veuillez fournir un texte à diffuser ou répondre à un message.']) });
    }

    const mentions = meta.participants.map(p => p.id).filter(Boolean);
    await sock.sendMessage(from, { text, mentions });
  }
};
