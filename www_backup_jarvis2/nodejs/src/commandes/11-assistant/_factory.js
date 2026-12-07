'use strict';
const { jv, allowedHere, senderId, replyError } = require('./_shared');

function makeToolCommand(name, usage, argJoin) {
  return async function execute(sock, m, from, args) {
    const gate = allowedHere(from);
    if (!gate.ok) return sock.sendMessage(from, { text: gate.text }).catch(() => {});
    try {
      await sock.sendPresenceUpdate('composing', from);
      const out = await jv.runTool(name, {
        args: argJoin ? (args || []).join(' ') : args,
        chatJid: from,
        userId: senderId(m),
        sock
      });
      if (!out || !out.ok) {
        return sock.sendMessage(from, { text: (out && out.text) || 'Je n\'ai pas pu terminer cette demande.' }).catch(() => {});
      }
      if (out.image) {
        await sock.sendMessage(from, { image: { url: out.image }, caption: out.caption || '' });
      } else {
        await sock.sendMessage(from, { text: out.text });
      }
    } catch (e) {
      return replyError(sock, from, e);
    }
  };
}

function desc(t) { return t; }

module.exports = {
  makeToolCommand,
  // Liste des outils exposés en commande, avec leur description simple.
  DESCRIPTIONS: {
    recherche: 'Chercher une information sur le web',
    image: 'Créer une image à partir d\'une description',
    vision: 'Décrire une image reçue (répondez à l\'image)',
    resume: 'Résumer un texte ou un lien',
    traduire: 'Traduire un texte dans une langue',
    meteo: 'Connaître la météo d\'une ville',
    actus: 'Lire les grandes actualités du jour',
    rappel: 'Vous rappeler quelque chose à une heure donnée',
    briefing: 'Recevoir votre résumé du jour',
    memoriser: 'Faire retenir une information à votre assistant',
    oublier: 'Effacer ce que votre assistant a retenu'
  },
  USAGE_HINT: { vision: 'Répondez à une image avec .vision', rappel: '.rappel dans 20 min <quoi> ou .rappel à 18h <quoi>' }
};
