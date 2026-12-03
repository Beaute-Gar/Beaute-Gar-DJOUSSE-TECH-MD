'use strict';
const style = require('../../config/style');
const config = require('../../config/config');
const db = require('../../lib/database');
const { formatUptime } = require('../../lib/helpers');
const path = require('path');
const fs = require('fs');

const CATEGORY_EMOJIS = {
  general: '📋 GENERAL',
  groupe: '👥 GROUPE',
  protection: '🛡️ PROTECTION',
  'sticker-media': '🎨 STICKER & MEDIA',
  outils: '🛠️ OUTILS',
  ia: '🤖 INTELLIGENCE IA',
  fun: '🎉 DIVERTISSEMENT',
  recherche: '🔎 RECHERCHE',
  owner: '👑 OWNER',
  divers: '📦 DIVERS',
  telechargement: '📥 TELECHARGEMENT',
  jeux: '🎮 JEUX'
};

module.exports = {
  name: 'menu',
  aliases: ['help', 'aide'],
  category: 'general',
  description: 'Affiche le menu des commandes',
  async execute(sock, m, from) {
    const cmdHandler = require('../../handlers/command-handler');
    const currentMode = db.getSetting('mode') || 'public';
    const sender = m.key?.participant || m.key?.remoteJid || from;
    const userTag = '@' + String(sender).split('@')[0].split(':')[0];
    const uptime = formatUptime(Date.now() - (config.startTime || Date.now()));

    let menuText = `╭┄┄『 MENU DU BOT 』┄❍\n`;
    menuText += `│✦ Nom : ${config.botName}\n`;
    menuText += `│✦ Prefix : ${config.prefix}\n`;
    menuText += `│✦ Total : ${cmdHandler.commands.size} commandes\n`;
    menuText += `│✦ Mode : ${currentMode === 'self' ? 'Privé' : 'Public'}\n`;
    menuText += `│✦ Uptime : ${uptime}\n`;
    menuText += `│✦ User : ${userTag}\n`;
    menuText += `│\n`;

    const sortedCats = [...cmdHandler.byCategory.keys()].sort();
    for (const cat of sortedCats) {
      const list = cmdHandler.byCategory.get(cat).sort((a, b) => a.name.localeCompare(b.name));
      if (list.length === 0) continue;

      const catName = CATEGORY_EMOJIS[cat] || cat.toUpperCase();
      menuText += `│『 ${catName} 』 (${list.length})\n`;
      for (const c of list) {
        menuText += `│  • ${config.prefix}${c.name}\n`;
      }
      menuText += `│\n`;
    }

    menuText += `╰┄┄┄┄┄┄┄┄┄┄┄┄⪼`;

    const imgPath = path.join(__dirname, '../../../logo.jpg');
    const mentions = [sender];
    if (fs.existsSync(imgPath)) {
      await sock.sendMessage(from, {
        image: fs.readFileSync(imgPath),
        caption: menuText,
        mentions
      }, { quoted: m });
    } else {
      await sock.sendMessage(from, { text: menuText, mentions }, { quoted: m });
    }
  }
};
