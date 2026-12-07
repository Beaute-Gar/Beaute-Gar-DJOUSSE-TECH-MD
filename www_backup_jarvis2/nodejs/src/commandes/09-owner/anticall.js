'use strict';
const style = require('../../config/style');
const config = require('../../config/config');
const db = require('../../lib/database');
const { isOwner } = require('../../lib/auth');

module.exports = {
  name: 'anticall',
  category: 'owner',
  description: 'Rejette automatiquement les appels entrants (on/off)',
  async execute(sock, m, from, args) {
    if (!isOwner(sock, m, config, from)) return sock.sendMessage(from, { text: style.renderError(['Réservé au propriétaire.']) });
    const toggle = (args[0] || '').toLowerCase();
    if (!['on', 'off'].includes(toggle)) {
      const cur = db.getSetting('anticall') === true ? 'on' : 'off';
      return sock.sendMessage(from, { text: style.renderInfo([`Anticall actuel : ${cur}`, 'Usage : .anticall on/off']) });
    }
    db.setSetting('anticall', toggle === 'on');
    await sock.sendMessage(from, { text: style.renderSuccess([`Anticall ${toggle === 'on' ? 'activé' : 'désactivé'}.`]) });
  }
};
