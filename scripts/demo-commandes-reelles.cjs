'use strict';

const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const NODE = path.join(ROOT, 'www', 'nodejs');

process.env.MOBILE = '1';
process.env.BOT_DATA_DIR = path.join(ROOT, 'rapport-audit-20261119', 'data');
delete globalThis.File;

const paths = require(path.join(NODE, 'src', 'config', 'paths'));
const compatPaths = require(path.join(NODE, 'src', 'compat', 'paths'));
compatPaths.init(process.env.BOT_DATA_DIR);
const compatGlobals = require(path.join(NODE, 'src', 'compat', 'globals'));
compatGlobals.install();

const cmdHandler = require(path.join(NODE, 'src', 'handlers', 'command-handler'));
cmdHandler.loadCommands();

const fakeSock = {
  user: { id: '237699000000:0@s.whatsapp.net', name: 'DJ BOT' },
  store: {
    contacts: {
      '237699000000@s.whatsapp.net': { notify: 'Djousse Uriel' },
      '237677112233@s.whatsapp.net': { notify: 'Paul Biya' }
    }
  },
  groupMetadata: async (jid) => ({
    id: jid,
    subject: 'DJOUSSE TECH VIP 🚀',
    creation: 1700000000,
    desc: 'Groupe officiel d entraide et technologie.',
    participants: [
      { id: '237699000000@s.whatsapp.net', admin: 'superadmin' },
      { id: '237677112233@s.whatsapp.net', admin: 'admin' },
      { id: '237655998877@s.whatsapp.net', admin: null }
    ]
  }),
  sendMessage: async (chat, content) => {
    const txt = content.text || content.caption || (content.image ? '[IMAGE ENVOYÉE PAR LE BOT]' : JSON.stringify(content));
    console.log(txt);
    return { key: { id: 'msg_' + Date.now() } };
  }
};

async function run(cmdName, args = [], isGroup = false) {
  const cmd = cmdHandler.find(cmdName);
  if (!cmd) {
    console.log('COMMANDE INTROUVABLE :', cmdName);
    return;
  }
  const from = isGroup ? '120363000000000001@g.us' : '237699000000@s.whatsapp.net';
  const m = {
    key: { remoteJid: from, participant: '237699000000@s.whatsapp.net', id: 'm_' + cmdName },
    message: {
      extendedTextMessage: {
        text: '.' + cmdName + (args.length ? ' ' + args.join(' ') : ''),
        contextInfo: {
          mentionedJid: isGroup ? ['237677112233@s.whatsapp.net'] : []
        }
      }
    }
  };

  console.log('\n======================================================');
  console.log(`>>> COMMANDE REELLE EXECUTEE : .${cmdName} ${args.join(' ')}`);
  console.log('======================================================');
  try {
    await cmd.execute(fakeSock, m, from, args, {
      config: { botName: 'DJOUSSE TECH MD', startTime: Date.now() - 3600000 * 3 },
      style: require(path.join(NODE, 'src', 'config', 'style'))
    });
  } catch (err) {
    console.error('Erreur :', err.message);
  }
}

(async () => {
  // 1. Général
  await run('alive');
  await run('ping');
  await run('uptime');
  await run('device');
  await run('profil', [], true);

  // 2. Groupe
  await run('groupinfo', [], true);
  await run('admins', [], true);
  await run('members', [], true);

  // 3. Sécurité / Protection
  await run('antilink', ['on'], true);
  await run('warn', ['@237677112233'], true);

  // 4. Outils & Calcul
  await run('calc', ['25', '*', '4', '+', '50']);
  await run('base64', ['encode', 'Djousse', 'Tech']);
  await run('uuid');

  // 5. Fun & Jeux
  await run('8ball', ['Vais-je', 'reussir', 'mon', 'projet', '?']);
  await run('coin');
  await run('dice');
  await run('roast', ['@237677112233'], true);

  // 6. Erreurs et Aides (sans arguments)
  await run('kick'); // Erreur car aucun membre mentionné
  await run('translate'); // Guide d'usage
})();
