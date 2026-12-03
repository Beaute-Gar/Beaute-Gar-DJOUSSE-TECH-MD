'use strict';
const style = require('../../config/style');

module.exports = {
  name: 'waifu',
  aliases: ['neko'],
  category: 'fun',
  description: 'Envoie une image waifu/anime aléatoire',
  async execute(sock, m, from) {
    try {
      const res = await fetch('https://api.waifu.pics/sfw/waifu');
      const data = await res.json();
      if (!data?.url) throw new Error('API indisponible');
      await sock.sendMessage(from, { image: { url: data.url }, caption: style.renderSuccess(['Waifu aléatoire 🎴']) });
    } catch (e) {
      await sock.sendMessage(from, { text: style.renderError(['Erreur waifu : ' + e.message]) });
    }
  }
};
