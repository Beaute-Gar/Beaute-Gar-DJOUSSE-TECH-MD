'use strict';
const style = require('../../config/style');

module.exports = {
  name: 'invite',
  aliases: ['gclink', 'invitelink'],
  category: 'groupe',
  description: 'Envoie le lien d\'invitation du groupe',
  async execute(sock, m, from) {
    if (!from.endsWith('@g.us')) return sock.sendMessage(from, { text: style.renderError(['Commande réservée aux groupes.']) });
    try {
      const code = await sock.groupInviteCode(from);
      await sock.sendMessage(from, { text: style.renderSuccess([`Lien du groupe : https://chat.whatsapp.com/${code}`]) });
    } catch (e) {
      await sock.sendMessage(from, { text: style.renderError(['Impossible d\'obtenir le lien. Le bot doit être admin.']) });
    }
  }
};
