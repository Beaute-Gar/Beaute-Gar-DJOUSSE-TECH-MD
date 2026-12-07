'use strict';
const { jv, allowedHere, replyError } = require('./_shared');

module.exports = {
  name: 'briefing',
  category: 'assistant',
  description: 'Recevoir votre résumé du jour (météo, actualités, rappels)',
  async execute(sock, m, from, args) {
    const gate = allowedHere(from);
    if (!gate.ok) return sock.sendMessage(from, { text: gate.text }).catch(() => {});
    try {
      await sock.sendPresenceUpdate('composing', from);
      const sub = (args || []).join(' ').trim().toLowerCase();
      if (sub === 'on' || sub === 'activer') {
        jv.setConfig({ tools: Object.assign({}, jv.getConfig().tools, { briefing: true }), briefingChat: from });
        return sock.sendMessage(from, { text: 'Briefing du matin activé pour cette discussion. Vous pouvez choisir l\'heure dans l\'écran Jarvis.' }).catch(() => {});
      }
      if (sub === 'off' || sub === 'desactiver' || sub === 'désactiver') {
        jv.setConfig({ tools: Object.assign({}, jv.getConfig().tools, { briefing: false }) });
        return sock.sendMessage(from, { text: 'Briefing du matin désactivé.' }).catch(() => {});
      }
      const cfg = jv.getConfig();
      const text = await jv.scheduler.composeBriefing(cfg.briefingCity);
      await sock.sendMessage(from, { text });
    } catch (e) {
      return replyError(sock, from, e);
    }
  }
};
