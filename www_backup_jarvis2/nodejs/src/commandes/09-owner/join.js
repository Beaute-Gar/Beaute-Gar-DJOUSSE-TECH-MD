'use strict';
const style = require('../../config/style');
const config = require('../../config/config');
const { isOwner } = require('../../lib/auth');

module.exports = {
  name: 'join',
  category: 'owner',
  description: 'Fait rejoindre un groupe via lien d\'invitation',
  async execute(sock, m, from, args) {
    if (!isOwner(sock, m, config, from)) return sock.sendMessage(from, { text: style.renderError(['Réservé au propriétaire.']) });
    const link = (args[0] || '').trim();
    const match = link.match(/chat\.whatsapp\.com\/([0-9A-Za-z]+)/);
    if (!match) return sock.sendMessage(from, { text: style.renderInfo(['Usage : .join <lien WhatsApp>']) });
    try {
      const res = await sock.groupAcceptInvite(match[1]);
      await sock.sendMessage(from, { text: style.renderSuccess([`Groupe rejoint : ${res}`]) });
    } catch (e) {
      await sock.sendMessage(from, { text: style.renderError(['Erreur join : ' + e.message]) });
    }
  }
};
