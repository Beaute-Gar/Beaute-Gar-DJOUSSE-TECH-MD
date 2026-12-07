'use strict';
const style = require('../../config/style');
const config = require('../../config/config');
const db = require('../../lib/database');
const { isOwner } = require('../../lib/auth');

module.exports = {
  name: 'autorecording',
  aliases: ['recording'],
  category: 'owner',
  description: 'Active/desactive l\'indicateur "enregistrement audio" (on/off)',
  async execute(sock, m, from, args) {
    if (!isOwner(sock, m, config, from)) return sock.sendMessage(from, { text: style.renderError(['Réservé au propriétaire.']) });
    const toggle = (args[0] || '').toLowerCase();
    if (!['on', 'off'].includes(toggle)) {
      const cur = db.getSetting('autorecording') === true ? 'on' : 'off';
      return sock.sendMessage(from, { text: style.renderInfo([`AutoRecording actuel : ${cur}`, 'Usage : .autorecording on/off']) });
    }
    db.setSetting('autorecording', toggle === 'on');
    await sock.sendMessage(from, { text: style.renderSuccess([`AutoRecording ${toggle === 'on' ? 'activé' : 'désactivé'}.`]) });
  }
};
