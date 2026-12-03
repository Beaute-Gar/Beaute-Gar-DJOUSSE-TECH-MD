'use strict';
const style = require('../../config/style');
const config = require('../../config/config');
const db = require('../../lib/database');
const { isOwner } = require('../../lib/auth');

module.exports = {
  name: 'alwaysonline',
  aliases: ['online'],
  category: 'owner',
  description: 'Garde la présence du bot en ligne (on/off)',
  async execute(sock, m, from, args) {
    if (!isOwner(sock, m, config, from)) return sock.sendMessage(from, { text: style.renderError(['Réservé au propriétaire.']) });
    const toggle = (args[0] || '').toLowerCase();
    if (!['on', 'off'].includes(toggle)) {
      const cur = db.getSetting('alwaysonline') === true ? 'on' : 'off';
      return sock.sendMessage(from, { text: style.renderInfo([`AlwaysOnline actuel : ${cur}`, 'Usage : .alwaysonline on/off']) });
    }
    db.setSetting('alwaysonline', toggle === 'on');
    if (toggle === 'on') await sock.sendPresenceUpdate('available').catch(() => {});
    await sock.sendMessage(from, { text: style.renderSuccess([`AlwaysOnline ${toggle === 'on' ? 'activé' : 'désactivé'}.`]) });
  }
};
