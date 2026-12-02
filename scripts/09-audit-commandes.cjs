'use strict';

/**
 * Audit reproductible de DJOUSSE-TECH-MD (PC / Android-simule).
 * - simule un Node 18 sans File global et sans ICU property escapes
 * - charge TOUTES les commandes via le vrai command-handler
 * - verifie noms, alias, signatures
 * - executes les commandes de test avec un socket factice (aucun reseau WhatsApp)
 *
 * Usage : node scripts/09-audit-commandes.cjs
 */

const path = require('path');
const fs = require('fs');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..');
const NODE = path.join(ROOT, 'www', 'nodejs');
const OUT = path.join(ROOT, 'rapport-audit-20261119');
fs.mkdirSync(OUT, { recursive: true });

process.env.MOBILE = '1';
process.env.BOT_DATA_DIR = path.join(OUT, 'data');
process.env.NODE_ENV = 'test';
delete globalThis.File; // simulation Node 18.20.4 Android

const baileysStub = new Proxy({}, {
  get(target, prop) {
    if (prop === 'DisconnectReason') return { loggedOut: 401, connectionTimeout: 408, badSession: 405 };
    if (prop === 'normalizeMessageContent') return (m) => m;
    if (prop === 'jidNormalizedUser') return (j) => String(j || '');
    if (prop === 'default') return undefined;
    if (typeof prop === 'symbol') return undefined;
    return function () { return {}; };
  }
});
const origLoad = Module._load;
Module._load = function (request) {
  if (request === '@whiskeysockets/baileys') return baileysStub;
  return origLoad.apply(this, arguments);
};

const compatPaths = require(path.join(NODE, 'src', 'compat', 'paths'));
const compatGlobals = require(path.join(NODE, 'src', 'compat', 'globals'));
compatPaths.init(process.env.BOT_DATA_DIR);
const globalsStatus = compatGlobals.install();

const cmdHandler = require(path.join(NODE, 'src', 'handlers', 'command-handler'));
const stderr = console.error;
const loadErrors = [];
console.error = (...a) => { loadErrors.push(a.map(String).join(' ')); };
cmdHandler.loadCommands();
console.error = stderr;

const commands = [...cmdHandler.commands.values()];
const audit = commands.map(c => ({
  name: c.name,
  aliases: c.aliases || [],
  category: c.category || 'divers',
  description: c.description || '',
  executeArity: typeof c.execute === 'function' ? c.execute.length : -1,
  hasExecute: typeof c.execute === 'function'
}));

function fakeSocket(sink) {
  return {
    user: { id: '237600000000:example@s.whatsapp.net', name: 'Audit' },
    ev: { on() {}, emit() {} },
    async sendMessage(chat, content, options) {
      sink.push({ chat, content, options });
      return { key: { id: 'audit_' + sink.length } };
    },
    async updateReadReceiptsPrivacy() {},
    async groupMetadata(jid) {
      return { id: jid, participants: [{ id: '237600000000@s.whatsapp.net', admin: 'admin' }] };
    },
    requestPairingCode: async () => 'AAAA-BBBB'
  };
}

const msg = {
  key: { remoteJid: '237600000000@s.whatsapp.net', id: 'm1' },
  message: { conversation: '' },
  messageTimestamp: Math.floor(Date.now() / 1000)
};
const ctx = { sender: { jid: '237600000000@s.whatsapp.net', number: '237600000000' }, reply() {}, from: msg.key.remoteJid, args: [] };

const tests = [
  { name: 'menu', args: [] },
  { name: 'uptime', args: [] },
  { name: 'meme', args: [] },
  { name: 'antisticker', args: ['on'], group: true },
  { name: 'statut', args: [] },
  { name: 'statut', args: ['on'] }
];

const pending = [];
for (const t of tests) {
  const cmd = cmdHandler.find(t.name);
  const sink = [];
  const sock = fakeSocket(sink);
  const testMsg = t.group
    ? Object.assign({}, msg, { key: Object.assign({}, msg.key, { remoteJid: '120363000000000001@g.us', participant: '237600000000@s.whatsapp.net' }) })
    : msg;
  const from = t.group ? testMsg.key.remoteJid : ctx.from;
  const hybrid = Object.assign(Object.create(sock), {
    sock, msg: testMsg, m: testMsg, sender: ctx.sender, from: from, args: t.args, reply() {}, meta: null
  });
  const entry = { command: t.name, args: t.args, found: !!cmd, error: null, replies: [] };
  if (!cmd) {
    entry.error = 'COMMANDE INCONNUE';
  } else {
    try {
      const res = cmd.execute(hybrid, testMsg, from, t.args, ctx);
      if (res && typeof res.then === 'function') pending.push(awaitResult(res, entry, sink));
      else collect(entry, sink);
    } catch (e) {
      entry.error = (e && e.message) || String(e);
    }
  }
  audit.tests = audit.tests || [];
  audit.tests.push(entry);
}

function collect(entry, sink) {
  entry.replies = sink.map(s => ({
    chat: s.chat,
    text: typeof s.content.text === 'string' ? s.content.text : null,
    hasImage: !!s.content.image,
    hasCaption: !!s.content.caption,
    framed: typeof s.content.text === 'string' ? s.content.text.startsWith('╭┄┄『 ') : (typeof s.content.caption === 'string' && s.content.caption.startsWith('╭┄┄『 '))
  }));
}
async function awaitResult(p, entry, sink) {
  try { await p; collect(entry, sink); }
  catch (e) { entry.error = (e && e.message) || String(e); }
}

/* Test du chemin reel : handler.onMessage() -> findCommand() -> execute().
   C'est precisement cette chaine qui produisait l'erreur
   `sock.sendMessage is not a function` (menu.js:53 via handler.js:119). */
async function runHandlerTests() {
  const handler = require(path.join(NODE, 'src', 'handlers', 'handler'));
  // Le bot PC expose onMessage() ; l'APK expose handleMessage().
  const inputs = ['.menu', '.menu all', '.vv', '.uptime', '.meme', '.antisticker on', '.statut', '.statut on', '.inconnu'];
  const out = [];
  for (const input of inputs) {
    const sink = [];
    const sock = fakeSocket(sink);
    const hmsg = Object.assign({}, msg, {
      key: Object.assign({}, msg.key, { id: 'h_' + input.replace(/\W/g, '_') }),
      message: { conversation: input }
    });
    const entry = { input, error: null, replies: [] };
    try {
      if (handler.onMessage) {
        await handler.onMessage(sock, 'audit', hmsg, {
          prefix: '.', owners: ['237600000000'], findCommand: cmdHandler.find, modeOf: () => 'public'
        });
      } else {
        await handler.handleMessage(sock, hmsg);
      }
      collect(entry, sink);
    } catch (e) {
      entry.error = (e && e.message) || String(e);
    }
    out.push(entry);
  }
  return out;
}

Promise.all(pending).then(function () {
  return runHandlerTests();
}).then(function (handlerTests) {
const result = {
  date: new Date().toISOString(),
  node: process.version,
  globalsStatus,
  media: require(path.join(NODE, 'src', 'compat', 'media')).describe(),
  commandFilesScanned: (function count(dir) {
    let n = 0;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) n += count(p);
      else if (e.name.endsWith('.js') && !e.name.startsWith('_')) n++;
    }
    return n;
  })(path.join(NODE, 'src', 'commandes')),
  loadedCommands: cmdHandler.commands.size,
  loadErrors,
  aliasesTotal: audit.reduce((n, c) => n + c.aliases.length, 0),
  commands: audit,
  tests: audit.tests,
  handlerTests: handlerTests
};
delete audit.tests;

fs.writeFileSync(path.join(OUT, 'audit-results.json'), JSON.stringify(result, null, 2), 'utf8');
console.log('=== AUDIT ===');
console.log('Node simule : File=' + globalsStatus.File + ' ; moteur image=' + result.media.selected);
console.log('Fichiers de commandes scans : ' + result.commandFilesScanned);
console.log('Commandes chargees : ' + result.loadedCommands);
console.log('Alias enregistres : ' + result.aliasesTotal);
console.log('Erreurs de chargement : ' + loadErrors.length);
loadErrors.forEach(e => console.log('  - ' + e.split('\n')[0]));
console.log('--- tests ---');
for (const t of result.tests) {
  console.log(`${t.command} ${t.args.join(' ')} | ${t.error ? 'ERREUR: ' + t.error : 'OK'} | reponses=${t.replies.length} cadre=${t.replies.some(r => r.framed)}`);
}
console.log('--- handler.onMessage (chemin reel) ---');
for (const t of result.handlerTests) {
  console.log(`${t.input} | ${t.error ? 'ERREUR: ' + t.error : 'OK'} | reponses=${t.replies.length} cadre=${t.replies.some(r => r.framed)}`);
}
console.log('Rapport JSON : ' + path.join(OUT, 'audit-results.json'));
}).catch(function (e) {
  console.error('Audit interrompu :', e);
  process.exitCode = 1;
});
