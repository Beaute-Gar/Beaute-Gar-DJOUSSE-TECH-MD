'use strict';
const style = require('../../config/style');

module.exports = {
  name: 'couplepp',
  aliases: ['couple', 'ppcouple'],
  category: 'fun',
  description: 'Envoie deux photos de couple aléatoires',
  async execute(sock, m, from) {
    try {
      const [r1, r2] = await Promise.all([fetch('https://api.waifu.pics/sfw/shinobu'), fetch('https://api.waifu.pics/sfw/waifu')]);
      const d1 = await r1.json(); const d2 = await r2.json();
      if (!d1?.url || !d2?.url) throw new Error('API indisponible');
      await sock.sendMessage(from, { image: { url: d1.url }, caption: style.renderSuccess(['Couple 1/2']) });
      await sock.sendMessage(from, { image: { url: d2.url }, caption: style.renderSuccess(['Couple 2/2']) });
    } catch (e) {
      await sock.sendMessage(from, { text: style.renderError(['Erreur couplepp : ' + e.message]) });
    }
  }
};
