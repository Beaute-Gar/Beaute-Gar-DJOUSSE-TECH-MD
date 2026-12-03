'use strict';
const style = require('../../config/style');

module.exports = {
  name: 'say',
  aliases: ['tts', 'parle', 'dit'],
  category: 'outils',
  description: 'Convertit un texte en synthèse vocale (audio)',
  async execute(sock, m, from, args) {
    if (!args.length) {
      return sock.sendMessage(from, { text: style.renderError(['Veuillez entrer le texte à vocaliser.', 'Exemple : .say Bonjour tout le monde']) });
    }

    let lang = 'fr';
    let textToSpeak = args.join(' ');

    if (args[0].length === 2 && ['fr', 'en', 'es', 'de', 'it', 'pt', 'ar', 'ja'].includes(args[0].toLowerCase())) {
      lang = args[0].toLowerCase();
      textToSpeak = args.slice(1).join(' ');
    }

    if (!textToSpeak.trim()) {
      return sock.sendMessage(from, { text: style.renderError(['Veuillez fournir un texte valide.']) });
    }

    try {
      const encodedText = encodeURIComponent(textToSpeak.slice(0, 200));
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodedText}&tl=${lang}&client=tw-ob`;

      await sock.sendMessage(from, {
        audio: { url: ttsUrl },
        mimetype: 'audio/mp4',
        ptt: true
      }, { quoted: m });
    } catch (e) {
      await sock.sendMessage(from, { text: style.renderError(['Erreur synthèse vocale : ' + e.message]) });
    }
  }
};
