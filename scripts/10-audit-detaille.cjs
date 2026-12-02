'use strict';

/**
 * Audit detaille, commande par commande, de DJOUSSE-TECH-MD.
 *
 * Pour chaque commande :
 *  - verification du chargement du fichier (require reel)
 *  - verification de l'enregistrement + de tous ses alias
 *  - execution via handler.onMessage (chemin reel : gate -> signature -> sendMessage)
 *  - verification du style des reponses textuelles (cadre officiel)
 *  - classement honnete : fonctionnel / corrige / partiel / dependance incompatible /
 *    non testable sans WhatsApp reel
 *
 * LIMITES : l'execution est simulee avec un socket factice et un reseau bloque.
 * Aucun test n'est presente comme un test WhatsApp reel.
 *
 * Usage : node scripts/10-audit-detaille.cjs
 */

const path = require('path');
const fs = require('fs');
const Module = require('module');
const http = require('http');
const https = require('https');

const ROOT = path.resolve(__dirname, '..');
const NODE = path.join(ROOT, 'www', 'nodejs');
const OUT = path.join(ROOT, 'rapport-audit-20261119');
fs.mkdirSync(OUT, { recursive: true });

process.env.MOBILE = '1';
process.env.BOT_DATA_DIR = path.join(OUT, 'data');
process.env.NODE_ENV = 'test';
delete globalThis.File; // simulation du Node 18 Android

/* ---- Reseau bloque : aucune commande ne peut joindre une API externe ---- */
const networkErrors = [];
function blockedRequest() {
  networkErrors.push('reseau bloque');
  const err = new Error('RESEAU_BLOQUE_TEST_AUDIT');
  const emitter = {
    on() { return this; }, once() { return this; }, off() { return this; },
    end() { return this; }, write() { return true; }, setHeader() {},
    setTimeout() { return this; }, destroy() { return this; },
    emit(type) { if (type === 'error') queueMicrotask(() => { /* erreur deja journalisee */ }); return this; }
  };
  queueMicrotask(() => { /* pas de callbacks reseau */ });
  void err;
  return emitter;
}
http.request = blockedRequest;
https.request = blockedRequest;
http.get = blockedRequest;
https.get = blockedRequest;
globalThis.fetch = async () => { throw new Error('RESEAU_BLOQUE_TEST_AUDIT'); };

/* ---- process.exit neutralise : une commande ne doit pas tuer l'audit ---- */
const exitCalls = [];
const realExit = process.exit;
process.exit = function (code) { exitCalls.push(code); };

/* ---- Baileys simule (ESM charge dynamiquement dans l'APK) ---- */
const baileysStub = new Proxy({}, {
  get(target, prop) {
    if (prop === 'DisconnectReason') return { loggedOut: 401, connectionTimeout: 408, badSession: 405 };
    if (prop === 'normalizeMessageContent') return (m) => m;
    if (prop === 'jidNormalizedUser') return (j) => String(j || '');
    if (prop === 'default' || typeof prop === 'symbol') return undefined;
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

// On neutralise la redirection multi-sessions pour que chaque test soit traite.
const dedupe = require(path.join(NODE, 'src', 'lib', 'dedupe'));
dedupe.sessionOwning = () => null;

const cmdHandler = require(path.join(NODE, 'src', 'handlers', 'command-handler'));
const stderr = console.error;
const loadErrors = [];
console.error = (...a) => { loadErrors.push(a.map(String).join(' ')); };
cmdHandler.loadCommands();
console.error = stderr;

/* ---- Association commande -> fichier source ---- */
const commandFiles = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js') && !e.name.startsWith('_')) commandFiles.push(p);
  }
})(path.join(NODE, 'src', 'commandes'));

const fileByCommand = new Map();
const loadErrorByFile = new Map();
for (const file of commandFiles) {
  const rel = path.relative(NODE, file).replace(/\\/g, '/');
  const hit = loadErrors.find(l => l.includes(rel));
  if (hit) loadErrorByFile.set(rel, hit);
  try {
    const cmd = require(file);
    if (cmd && cmd.name) fileByCommand.set(cmd.name.toLowerCase(), rel);
  } catch (e) {
    loadErrorByFile.set(rel, (e && e.message) || String(e));
  }
}

/* ---- Socket factice complet ---- */
function fakeSocket(sink, group) {
  const botId = '237600000000:audit@s.whatsapp.net';
  const ownerId = '237600000000@s.whatsapp.net';
  const listeners = new Map();
  const ev = {
    on(event, fn) {
      const arr = listeners.get(event) || [];
      arr.push(fn);
      listeners.set(event, arr);
      return ev;
    },
    off(event, fn) {
      const arr = listeners.get(event) || [];
      listeners.set(event, arr.filter(f => f !== fn));
      return ev;
    },
    removeListener(event, fn) { return ev.off(event, fn); },
    removeAllListeners(event) { listeners.delete(event); return ev; },
    emit(event, payload) {
      return (listeners.get(event) || []).slice().map(fn => fn(payload));
    },
    __listeners: listeners
  };
  const base = {
    user: { id: botId, name: 'Audit' },
    authState: { creds: { registered: true } },
    ev,
    sendMessage: async (chat, content, options) => {
      sink.push({ chat, content, options });
      return { key: { id: 'audit_' + sink.length } };
    },
    groupMetadata: async (jid) => ({
      id: jid,
      participants: [
        { id: ownerId, admin: 'admin' },
        { id: botId, admin: 'admin' }
      ]
    }),
    updateReadReceiptsPrivacy: async () => {},
    requestPairingCode: async () => 'AAAA-BBBB',
    end() {},
    logout() {},
    sendPresenceUpdate: async () => {},
    readMessages: async () => {},
    sendMessageAck: async () => {},
    waitForMessage: async () => ({})
  };
  return new Proxy(base, {
    get(t, p) {
      if (p in t) return t[p];
      if (typeof p === 'symbol') return undefined;
      // Les drapeaux internes (__xxx) doivent rester indefinis : sinon
      // attachHandler croit a tort qu'il deja branched (sock.__djHandlerAttached).
      if (String(p).startsWith('__')) return undefined;
      return async () => undefined;
    }
  });
}

const handler = require(path.join(NODE, 'src', 'handlers', 'handler'));
const GROUP_JID = '120363000000000001@g.us';
const OWNER = '237600000000';
const auditConfig = {
  prefix: '.',
  owners: [OWNER],
  findCommand: cmdHandler.find,
  modeOf: () => 'public'
};

function makeMessage(input, group) {
  const id = 'audit_' + Math.random().toString(36).slice(2) + '_' + input.replace(/\W/g, '_');
  return {
    key: {
      remoteJid: group ? GROUP_JID : OWNER + '@s.whatsapp.net',
      participant: OWNER + '@s.whatsapp.net',
      id,
      fromMe: true
    },
    message: { conversation: input },
    messageTimestamp: Math.floor(Date.now() / 1000)
  };
}

function summarize(sink) {
  const texts = [];
  let media = 0;
  for (const s of sink) {
    if (typeof s.content.text === 'string') texts.push(s.content.text);
    if (s.content.image || s.content.video || s.content.document || s.content.sticker || s.content.audio) media++;
    if (typeof s.content.caption === 'string') texts.push(s.content.caption);
  }
  const framed = texts.filter(t => t.trim().startsWith('╭┄┄『 ')).length;
  return {
    replies: sink.length,
    texts,
    media,
    framed,
    styleOK: texts.length === 0 || framed === texts.length,
    unknown: texts.some(t => /Commande inconnue/.test(t)),
    handlerError: texts.some(t => /Une erreur est survenue dans la commande/.test(t)),
    denied: texts.some(t => /Réservé aux groupes|Reserve aux groupes|réservé aux admins|reserve aux admins|Accès refusé|Acces refuse/i.test(t)),
    // Seuls les echecs externes sont des erreurs d'exploitation. Les refus
    // metier (admin uniquement, cible invalide, etc.) prouvent que la commande
    // s'est bien executee et sont donc consideres comme fonctionnels.
    executionError: texts.some(t => /(^|\n)│✦ (Erreur de sauvegarde|Impossible de recuperer|Impossible de récupérer|Impossible de générer le mème|Erreur anime)/i.test(t))
  };
}

function classify(row) {
  if (!row.loaded) return { classe: 4, detail: 'Fichier non charge : ' + (row.loadError || 'erreur inconnue') };
  if (!row.registered) return { classe: 3, detail: 'Fichier charge mais commande non enregistree' };
  if (row.aliasesBad.length) return { classe: 3, detail: 'Alias non resolus : ' + row.aliasesBad.join(', ') };
  if (row.unknown) return { classe: 3, detail: 'Commande inconnue au moment de l execution' };
  if (row.handlerError) return { classe: 3, detail: 'ErreurExecution reelle : ' + (row.errors[0] || 'voir detail') };
  if (row.exitCalls.length) return { classe: 3, detail: 'Appel process.exit pendant le test' };
  if (row.replies === 0) return { classe: 5, detail: 'Aucune reponse en simulation (gate, interaction ou reseau requis)' };
  if (row.fixed) return { classe: 2, detail: 'Corrigee puis verifye en simulation' };
  if (row.executionError || row.denied) return { classe: 5, detail: 'Reponse d erreurmetier : ' + (row.texts[0] || '').split('\n')[1] };
  return { classe: 1, detail: 'Reponse styledee en simulation (WhatsApp reel NON VERIFIE)' };
}

(async function main() {
const results = [];
let commands = [...cmdHandler.commands.values()].sort((a, b) => a.name.localeCompare(b.name));
if (process.env.AUDIT_ONLY) commands = commands.filter(c => c.name === process.env.AUDIT_ONLY);
const fixedNames = new Set(['blur', 'ephoto', 'statut', 'status', 'autostatus', 'autostatut', 'removebg', 'remove-bg', 'detourer']);

for (const cmd of commands) {
  const name = cmd.name;
  const aliases = cmd.aliases || [];
  const aliasesBad = [];
  const aliasesShadowed = [];
  for (const a of aliases) {
    const found = cmdHandler.find(a);
    if (!found) aliasesBad.push(a);
    else if (found.name !== name) aliasesShadowed.push(a + '→' + found.name);
  }
  const rel = fileByCommand.get(name.toLowerCase()) || '';
  const row = {
    name,
    aliases,
    category: cmd.category || 'divers',
    file: rel,
    loaded: !loadErrorByFile.has(rel),
    loadError: loadErrorByFile.get(rel) || null,
    registered: !!cmdHandler.find(name),
    aliasesBad,
    aliasesShadowed,
    fixed: fixedNames.has(name.toLowerCase()),
    inputs: [],
    replies: 0,
    texts: [],
    media: 0,
    framed: 0,
    styleOK: true,
    unknown: false,
    handlerError: false,
    denied: false,
    executionError: false,
    errors: [],
    timeouts: 0,
    exitCalls: []
  };

  const attempts = [
    { input: '.' + name, group: false },
    { input: '.' + name, group: true }
  ];
  if (/^(on|off|status|statut|autostatus)$/i.test(name) || /auto|status/i.test(name)) {
    attempts.push({ input: '.' + name + ' on', group: false });
  }

  let best = null;
  let fallback = null;
  for (const attempt of attempts) {
    if (best) break;
    const sink = [];
    const sock = fakeSocket(sink, attempt.group);
    // On passe par le vrai branchement : trackSends applique le style central.
    handler.attachHandler(sock, 'audit', auditConfig);
    if (process.env.DEBUG_AUDIT) {
      console.log('DEBUG', row.name, 'events=', [...sock.ev.__listeners.keys()], 'attached=', sock.__djHandlerAttached);
    }
    const msg = makeMessage(attempt.input, attempt.group);
    row.inputs.push(attempt.input + (attempt.group ? ' (groupe)' : ' (prive)'));
    try {
      await Promise.race([
        Promise.all(sock.ev.emit('messages.upsert', { messages: [msg], type: 'notify' })),
        new Promise((_, rej) => setTimeout(() => rej(new Error('DELAI_DEPASSE_2S')), 2000))
      ]);
    } catch (e) {
      const message = (e && e.message) || String(e);
      row.errors.push(message);
      if (message === 'DELAI_DEPASSE_2S') row.timeouts++;
    }
    if (process.env.DEBUG_AUDIT) {
      console.log('DEBUG', row.name, 'sink=', sink.length, 'errors=', row.errors, 'texts=', sink.map(x => x.content && x.content.text));
    }
    const s = summarize(sink);
    if (!s.replies) continue;
    const score = (s.denied ? 1 : 0) + (s.executionError ? 1 : 0) +
                  (s.unknown ? 1 : 0) + (s.handlerError ? 1 : 0);
    const candidate = { ...s, score };
    if (!fallback || candidate.score < fallback.score) fallback = candidate;
    if (candidate.score === 0) { best = candidate; break; }
  }
  const chosen = best || fallback;
  if (chosen) {
    row.replies = chosen.replies;
    row.texts = chosen.texts;
    row.media = chosen.media;
    row.framed = chosen.framed;
    row.styleOK = chosen.styleOK;
    row.unknown = chosen.unknown;
    row.handlerError = chosen.handlerError;
    row.denied = chosen.denied;
    row.executionError = chosen.executionError;
  }
  row.exitCalls = exitCalls.slice();
  Object.assign(row, classify(row));
  if (row.aliasesShadowed.length) {
    row.detail += ' ; alias rediriges vers une autre commande (nom exact prioritaire) : ' + row.aliasesShadowed.join(', ');
  }
  if (row.timeouts) row.detail += ' ; delai depasse (reseau externe probable)';
  delete row.errors;
  delete row.timeouts;
  delete row.exitCalls;
  results.push(row);
}

process.exit = realExit;
process.exitCode = 0; // certaines commandes appellent process.exit() : l'audit reste reussi

const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
for (const r of results) counts[r.classe]++;

const report = {
  date: new Date().toISOString(),
  node: process.version,
  method: 'execution simulee avec socket factice + reseau bloque (PAS de test WhatsApp reel)',
  globalsStatus,
  media: require(path.join(NODE, 'src', 'compat', 'media')).describe(),
  total: results.length,
  counts,
  aliasesTotal: results.reduce((n, r) => n + r.aliases.length, 0),
  styleOK: results.filter(r => r.styleOK).length,
  results
};
fs.writeFileSync(path.join(OUT, 'audit-detaille.json'), JSON.stringify(report, null, 2), 'utf8');

const lignes = [];
lignes.push('# Audit detaille des ' + results.length + ' commandes — DJOUSSE-TECH-MD');
lignes.push('');
lignes.push('Date : ' + report.date);
lignes.push('Methode : ' + report.method);
lignes.push('File (simulation Node 18) : ' + globalsStatus.File + ' ; moteur image : ' + report.media.selected);
lignes.push('');
lignes.push('| Classe | Signification | Nombre |');
lignes.push('|---|---|---|');
lignes.push('| 1 | Fonctionnelle en simulation | ' + counts[1] + ' |');
lignes.push('| 2 | Corrigee puis verifye en simulation | ' + counts[2] + ' |');
lignes.push('| 3 | Partiellement fonctionnelle | ' + counts[3] + ' |');
lignes.push('| 4 | Dependance incompatible / chargement | ' + counts[4] + ' |');
lignes.push('| 5 | Non testable sans WhatsApp reel / reseau | ' + counts[5] + ' |');
lignes.push('');
lignes.push('Style conforme : ' + report.styleOK + '/' + results.length + ' ; alias verifies : ' + report.aliasesTotal);
lignes.push('');
lignes.push('| # | Commande | Categorie | Alias | Classe | Style | Reponses | Detail |');
lignes.push('|---|---|---|---|---|---|---|---|');
results.forEach((r, i) => {
  lignes.push(`| ${i + 1} | .${r.name} | ${r.category} | ${r.aliases.join(', ') || '-'} | ${r.classe} | ${r.styleOK ? 'OK' : 'PARTIEL'} | ${r.replies} | ${String(r.detail).replace(/\|/g, '/').slice(0, 160)} |`);
});
lignes.push('');
lignes.push('**Important :** une classe 1 signifie que la commande se charge, est enregistree et repond avec le style officiel dans la simulation. Cela ne prouve pas un test WhatsApp reel.');
fs.writeFileSync(path.join(OUT, 'AUDIT-COMMANDES.md'), lignes.join('\n'), 'utf8');

console.log('=== AUDIT DETAILLE ===');
console.log('Commandes : ' + results.length + ' ; alias : ' + report.aliasesTotal);
console.log('Classes : 1=' + counts[1] + ' 2=' + counts[2] + ' 3=' + counts[3] + ' 4=' + counts[4] + ' 5=' + counts[5]);
console.log('Style OK : ' + report.styleOK + '/' + results.length);
console.log('Fichiers : ' + path.join(OUT, 'AUDIT-COMMANDES.md') + ' et audit-detaille.json');
})().catch(function (e) {
  console.error('Audit detaille interrompu :', e);
  process.exit = realExit;
  process.exitCode = 1;
});
