'use strict';

/* Vérification ciblée des 3 correctifs Android de la passe 19/11/2026 :
   1. redirection réelle des écritures /tmp vers le stockage privé
   2. style appliqué à TOUS les envois (y compris événements hors commandes)
   3. handleProtection effectivement appelé/réactif sur un sticker interdit   */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const Module = require('module');

const ROOT = path.resolve(__dirname, '..');
const NODE = path.join(ROOT, 'www', 'nodejs');
const TEST = path.join(ROOT, 'rapport-audit-20261119', 'data-fix2');
fs.mkdirSync(TEST, { recursive: true });

process.env.MOBILE = '1';
process.env.BOT_DATA_DIR = TEST;
delete globalThis.File;

const baileysStub = new Proxy({}, {
  get(t, p) {
    if (p === 'DisconnectReason') return { loggedOut: 401 };
    if (p === 'default') return function () { return {}; };
    if (typeof p === 'symbol') return undefined;
    return function () { return {}; };
  }
});
const origLoad = Module._load;
Module._load = function (request) {
  if (request === '@whiskeysockets/baileys') return baileysStub;
  return origLoad.apply(this, arguments);
};

function probe(label, fn) {
  return Promise.resolve().then(fn).then(() => {
    console.log('OK   ' + label);
    return true;
  }).catch((e) => {
    console.error('KO   ' + label + ' : ' + ((e && e.message) || e));
    return false;
  });
}

(async function main() {
  let ok = true;

  /* ---- 1. /tmp ---- */
  const compat = require(path.join(NODE, 'src', 'compat', 'paths'));
  const info = compat.init(TEST);
  ok = (await probe('redirection /tmp -> ' + info.tmpdir, () => {
    const legacy = '/tmp/djo-verif-fix2-enc';
    fs.writeFileSync(legacy, 'CONTENU_TEST');
    const redirected = path.join(info.tmpdir, 'djo-verif-fix2-enc');
    assert.ok(fs.existsSync(redirected), 'fichier absent du dossier prive');
    assert.strictEqual(fs.readFileSync(redirected, 'utf8'), 'CONTENU_TEST');
    assert.strictEqual(info.fsRedirected, true, 'redirection fs non activee');
    fs.unlinkSync(legacy);
  })) && ok;

  /* ---- 2. style global ---- */
  const handler = require(path.join(NODE, 'src', 'handlers', 'handler'));
  ok = (await probe('style applique a un envoi hors commande', async () => {
    const sent = [];
    const sock = {
      sendMessage: async (chat, content) => {
        sent.push(content);
        return { key: { id: 'test_' + sent.length } };
      }
    };
    handler.installOutboundStyle(sock);
    await sock.sendMessage('chat@g.us', { text: 'Message evenementiel brut' });
    assert.ok(sent[0].text.trim().startsWith('╭┄┄『 '), 'texte non cadre : ' + sent[0].text);
  })) && ok;

  /* ---- 3. protections ---- */
  ok = (await probe('antisticker : suppression + avertissement', async () => {
    const db = require(path.join(NODE, 'src', 'lib', 'database'));
    const group = '120363000000000099@g.us';
    const sender = '237699000001@s.whatsapp.net';
    const botId = '237699000099:99@s.whatsapp.net';
    db.setSetting('protection_' + group, { antisticker: true });
    db.setSetting('warnlimit_' + group, 3);
    db.setSetting('warns_' + group, {});

    const sent = [];
    const base = {
      user: { id: botId },
      sendMessage: async (chat, content) => {
        sent.push(content);
        return { key: { id: 'p_' + sent.length } };
      },
      groupMetadata: async () => ({
        id: group,
        participants: [
          { id: sender, notify: 'Membre test' },
          { id: botId, admin: 'admin' }
        ]
      })
    };
    const sock = new Proxy(base, {
      get(t, p) {
        if (p in t) return t[p];
        if (typeof p === 'symbol') return undefined;
        if (String(p).startsWith('__')) return undefined;
        return async () => undefined;
      }
    });
    handler.installOutboundStyle(sock);
    const { handleProtection } = require(path.join(NODE, 'src', 'handlers', 'protection-handler'));
    const handled = await handleProtection(sock, {
      key: { remoteJid: group, participant: sender, id: 'sticker_test' },
      message: { stickerMessage: { height: 1, width: 1 } }
    });
    assert.strictEqual(handled, true, 'protection non declenchee');
    assert.ok(sent.some(c => c.delete), 'aucune suppression du sticker');
    assert.ok(sent.some(c => typeof c.text === 'string' && /Sticker interdit/.test(c.text)), 'aucun avertissement');
    assert.ok(sent.filter(c => typeof c.text === 'string').every(c => c.text.trim().startsWith('╭')), 'avertissement non style');
  })) && ok;

  console.log(ok ? '\nRESULTAT : 3/3 CORRECTIFS VÉRIFIÉS' : '\nRESULTAT : ÉCHEC');
  process.exitCode = ok ? 0 : 1;
})().catch((e) => {
  console.error('Test interrompu :', e);
  process.exitCode = 1;
});
