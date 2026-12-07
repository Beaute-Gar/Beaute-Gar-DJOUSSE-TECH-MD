'use strict';
const style = require('../../config/style');

module.exports = {
  name: 'qrcode',
  aliases: ['qr', 'genqr'],
  category: 'outils',
  description: 'Génère un QR Code à partir d\'un texte ou d\'un lien',
  async execute(sock, m, from, args) {
    const textToEncode = args.join(' ').trim();
    if (!textToEncode) {
      return sock.sendMessage(from, { text: style.renderError(['Veuillez fournir un texte ou un lien pour générer le QR Code.', 'Exemple : .qr https://github.com']) });
    }

    try {
      const qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(textToEncode)}`;

      const caption = style.box('GÉNÉRATEUR DE QR CODE - DJOUSSE TECH MD', [
        `📄 Contenu encodé : ${textToEncode}`,
        '✨ Scannez le QR Code ci-dessus pour y accéder.'
      ]);

      await sock.sendMessage(from, {
        image: { url: qrApiUrl },
        caption
      });
    } catch (e) {
      await sock.sendMessage(from, { text: style.renderError(['Erreur lors de la génération du QR Code : ' + e.message]) });
    }
  }
};
