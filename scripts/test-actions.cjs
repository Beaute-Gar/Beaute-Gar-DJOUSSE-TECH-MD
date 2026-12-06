'use strict';
/**
 * test-actions.cjs - verifie l'EFFET REEL des commandes et protections dans
 * un environnement isole (aucune session WhatsApp reelle) :
 *  - commandes de groupe : l'etat simule du groupe change reellement
 *    (membre expulse, promu, rétrograde, groupe muet, sujet change...),
 *  - protections : le message fautif est supprime, l'avertissement est
 *    enregistre, l'expulsion a lieu quand la limite est atteinte,
 *  - likes de statuts : emoji choisi, jamais le coeur vert, respect on/off.
 * Usage : node scripts/test-actions.cjs
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BOT = path.join(ROOT, 'www', 'nodejs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dj-actions-'));
process.env.BOT_DATA_DIR = tmp;
process.env.MOBILE = '1';
process.env.AV_AI = 'off';
process.env.NODE_ENV = 'production';
process.env.OWNER_NUMBER = '237600000001';
process.chdir(BOT);

const db = require(path.join(BOT, 'src/lib/database'));

const OWNER = '237600000001@s.whatsapp.net';
const BOTID = '237600000099@s.whatsapp.net';
const MEMBER = '237600000002@s.whatsapp.net';
const MEMBER2 = '237600000003@s.whatsapp.net';
const MEMBER3 = '237600000004@s.whatsapp.net';
const MEMBER4 = '237600000005@s.whatsapp.net';
const GROUP = '120363000000000001@g.us';

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail: detail || '' });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  [' + detail + ']' : ''));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- faux socket avec etat reel ---------------- */
function makeState(over = {}) {
  return {
    participants: [
      { id: OWNER, admin: 'superadmin' },
      { id: BOTID, admin: 'admin' },
      { id: MEMBER, admin: null },
      { id: MEMBER2, admin: null },
      { id: MEMBER3, admin: null }
    ],
    subject: 'Groupe de test',
    desc: 'Description initiale',
    announce: false,
    ...over
  };
}

function makeSock(state, calls) {
  const meta = () => ({
    id: GROUP,
    subject: state.subject,
    desc: state.desc,
    announce: state.announce,
    participants: state.participants.map((p) => ({ ...p }))
  });
  return {
    user: { id: BOTID, lid: '111111@s.whatsapp.net' },
    ws: { readyState: 1 },
    sendMessage: async (jid, content, opts) => {
      calls.push({ m: 'sendMessage', jid, content, opts });
      return { key: { id: 'SENT' + calls.length, remoteJid: jid } };
    },
    sendPresenceUpdate: async () => {},
    groupMetadata: async () => meta(),
    groupParticipantsUpdate: async (jid, participants, action) => {
      calls.push({ m: 'groupParticipantsUpdate', jid, participants, action });
      for (const p of participants) {
        if (action === 'remove') state.participants = state.participants.filter((x) => x.id !== p);
        if (action === 'promote') { const x = state.participants.find((y) => y.id === p); if (x) x.admin = 'admin'; }
        if (action === 'demote') { const x = state.participants.find((y) => y.id === p); if (x) x.admin = null; }
      }
      return participants.map((p) => ({ status: '200', jid: p }));
    },
    groupSettingUpdate: async (jid, setting) => {
      calls.push({ m: 'groupSettingUpdate', jid, setting });
      state.announce = setting === 'announcement';
    },
    groupUpdateSubject: async (jid, subject) => { calls.push({ m: 'groupUpdateSubject', jid, subject }); state.subject = subject; },
    groupUpdateDescription: async (jid, desc) => { calls.push({ m: 'groupUpdateDescription', jid, desc }); state.desc = desc; },
    groupInviteCode: async () => { calls.push({ m: 'groupInviteCode' }); return 'INVITE123'; },
    groupRevokeInvite: async () => { calls.push({ m: 'groupRevokeInvite' }); return 'NEW456'; },
    groupLeave: async (jid) => { calls.push({ m: 'groupLeave', jid }); },
    profilePictureUrl: async () => null
  };
}

let seq = 0;
function msg(from, sender, text, opts = {}) {
  seq++;
  const base = {
    key: { remoteJid: from, participant: sender, fromMe: false, id: 'MSG' + seq },
    pushName: 'Testeur',
    messageTimestamp: Math.floor(Date.now() / 1000)
  };
  if (opts.quoted || (opts.mentions && opts.mentions.length)) {
    base.message = {
      extendedTextMessage: {
        text,
        contextInfo: {
          mentionedJid: opts.mentions || [],
          quotedMessage: opts.quoted || undefined,
          stanzaId: opts.stanzaId || (opts.quoted ? 'QUOTED1' : undefined),
          participant: opts.quotedParticipant || MEMBER
        }
      }
    };
  } else if (opts.content) {
    base.message = opts.content;
  } else {
    base.message = { conversation: text };
  }
  return base;
}

function ctxFor(sender) {
  return {
    sender: { jid: sender, number: sender.split('@')[0], chatJid: GROUP, ids: [sender], isGroup: true },
    isAdmin: true, isBotAdmin: true, isOwner: true, isSessionOwner: true,
    sessionId: '237600000001', mode: 'public', meta: null
  };
}

async function runCommand(rel, sock, m, from, args) {
  const cmd = require(path.join(BOT, rel));
  return cmd.execute(sock, m, from, args, ctxFor(m.key.participant));
}

async function groupTests() {
  console.log('\n== Commandes de groupe : effets reels ==');

  // kick
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    await runCommand('src/commandes/02-groupe/kick.js', sock, msg(GROUP, OWNER, '.kick', { mentions: [MEMBER] }), GROUP, ['@237600000002']);
    check('kick : membre retire du groupe', !state.participants.some((p) => p.id === MEMBER));
    check('kick : confirmation envoyee', calls.some((c) => c.m === 'sendMessage' && c.content.mentions && c.content.mentions.includes(MEMBER)));
  }
  // promote / demote
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    await runCommand('src/commandes/02-groupe/promote.js', sock, msg(GROUP, OWNER, '.promote', { mentions: [MEMBER] }), GROUP, ['@237600000002']);
    check('promote : membre devenu admin', state.participants.find((p) => p.id === MEMBER).admin === 'admin');
    await runCommand('src/commandes/02-groupe/demote.js', sock, msg(GROUP, OWNER, '.demote', { mentions: [MEMBER] }), GROUP, ['@237600000002']);
    check('demote : membre redevenu simple', state.participants.find((p) => p.id === MEMBER).admin === null);
  }
  // mute / unmute
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    await runCommand('src/commandes/02-groupe/mute.js', sock, msg(GROUP, OWNER, '.mute'), GROUP, []);
    check('mute : groupe passe en annonce seule', state.announce === true);
    await runCommand('src/commandes/02-groupe/unmute.js', sock, msg(GROUP, OWNER, '.unmute'), GROUP, []);
    check('unmute : groupe rouvert', state.announce === false);
  }
  // link / revoke / invite
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    await runCommand('src/commandes/02-groupe/link.js', sock, msg(GROUP, OWNER, '.link'), GROUP, []);
    check('link : code d invitation recupere et envoye', calls.some((c) => c.m === 'groupInviteCode') && calls.some((c) => c.m === 'sendMessage' && String(c.content.text).includes('INVITE123')));
    await runCommand('src/commandes/02-groupe/revoke.js', sock, msg(GROUP, OWNER, '.revoke'), GROUP, []);
    check('revoke : nouveau lien genere', calls.some((c) => c.m === 'groupRevokeInvite') && calls.some((c) => c.m === 'sendMessage' && String(c.content.text).includes('NEW456')));
    await runCommand('src/commandes/02-groupe/invite.js', sock, msg(GROUP, OWNER, '.invite'), GROUP, []);
    check('invite : lien renvoye', calls.filter((c) => c.m === 'groupInviteCode').length >= 2);
  }
  // setname / setdesc
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    await runCommand('src/commandes/02-groupe/setname.js', sock, msg(GROUP, OWNER, '.setname Nouveau Nom'), GROUP, ['Nouveau', 'Nom']);
    check('setname : sujet du groupe change', state.subject === 'Nouveau Nom');
    await runCommand('src/commandes/02-groupe/setdesc.js', sock, msg(GROUP, OWNER, '.setdesc Nouvelle description'), GROUP, ['Nouvelle', 'description']);
    check('setdesc : description changee', state.desc === 'Nouvelle description');
  }
  // poll
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    await runCommand('src/commandes/02-groupe/poll.js', sock, msg(GROUP, OWNER, '.poll Question|Oui|Non'), GROUP, ['Question|Oui|Non']);
    const poll = calls.find((c) => c.m === 'sendMessage' && c.content.poll);
    check('poll : sondage envoye avec question et options', poll && poll.content.poll.name === 'Question' && poll.content.poll.values.join(',') === 'Oui,Non');
  }
  // tagall / hidetag / tagadmin
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    await runCommand('src/commandes/02-groupe/tagall.js', sock, msg(GROUP, OWNER, '.tagall Coucou'), GROUP, ['Coucou']);
    const tag = calls.find((c) => c.m === 'sendMessage' && c.content.mentions);
    check('tagall : tous les membres mentionnes', tag && tag.content.mentions.length === state.participants.length);
    calls.length = 0;
    await runCommand('src/commandes/02-groupe/hidetag.js', sock, msg(GROUP, OWNER, '.hidetag Message cache'), GROUP, ['Message', 'cache']);
    const hidden = calls.find((c) => c.m === 'sendMessage' && c.content.mentions);
    check('hidetag : mentions sans texte visible des numeros', hidden && String(hidden.content.text).includes('Message cache') && hidden.content.mentions.length === state.participants.length);
    calls.length = 0;
    await runCommand('src/commandes/02-groupe/tagadmin.js', sock, msg(GROUP, OWNER, '.tagadmin'), GROUP, []);
    const tagAdmin = calls.find((c) => c.m === 'sendMessage' && c.content.mentions);
    const admins = state.participants.filter((p) => p.admin).length;
    check('tagadmin : seuls les admins mentionnes', tagAdmin && tagAdmin.content.mentions.length === admins);
  }
  // leave (action differee)
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    await runCommand('src/commandes/02-groupe/leave.js', sock, msg(GROUP, OWNER, '.leave'), GROUP, []);
    await sleep(1800);
    check('leave : groupe quitte apres confirmation', calls.some((c) => c.m === 'groupLeave'));
  }
  // pin / unpin
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    const quoted = { conversation: 'message a epingler' };
    await runCommand('src/commandes/02-groupe/pin.js', sock, msg(GROUP, OWNER, '.pin', { quoted, stanzaId: 'QPIN' }), GROUP, []);
    check('pin : message epingle envoye', calls.some((c) => c.m === 'sendMessage' && c.content.pin));
    calls.length = 0;
    await runCommand('src/commandes/02-groupe/unpin.js', sock, msg(GROUP, OWNER, '.unpin', { quoted, stanzaId: 'QPIN' }), GROUP, []);
    check('unpin : desepinglage envoye', calls.some((c) => c.m === 'sendMessage' && c.content.pin));
  }
}

async function protectionTests() {
  console.log('\n== Protections : operations reelles sur le groupe ==');
  const protection = require(path.join(BOT, 'src/handlers/protection-handler'));
  const proto = () => ({ id: GROUP, subject: 'Groupe test', participants: makeState().participants.map((p) => ({ ...p })) });

  // antilink avec bot admin : suppression + avertissement
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    sock.groupMetadata = async () => proto();
    db.setSetting('protection_' + GROUP, { antilink: true });
    db.setSetting('warns_' + GROUP, {});
    const handled = await protection.handleProtection(sock, msg(GROUP, MEMBER, 'https://example.com'));
    check('antilink : message traite', handled === true);
    check('antilink : message fautif supprime', calls.some((c) => c.m === 'sendMessage' && c.content.delete));
    check('antilink : avertissement enregistre', (db.getSetting('warns_' + GROUP, {})[MEMBER] || 0) === 1);
    db.setSetting('protection_' + GROUP, {});
  }

  // antibadword
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    sock.groupMetadata = async () => proto();
    db.setSetting('protection_' + GROUP, { antibadword: true });
    db.setSetting('warns_' + GROUP, {});
    const handled = await protection.handleProtection(sock, msg(GROUP, MEMBER, 'fuck you tous'));
    check('antibadword : insulte detectee', handled === true);
    check('antibadword : message supprime', calls.some((c) => c.m === 'sendMessage' && c.content.delete));
    db.setSetting('protection_' + GROUP, {});
  }

  // blacklist : expulsion immediate
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    sock.groupMetadata = async () => proto();
    db.setSetting('blacklist_' + GROUP, [MEMBER]);
    const handled = await protection.handleProtection(sock, msg(GROUP, MEMBER, 'bonjour'));
    check('blacklist : message traite', handled === true);
    check('blacklist : membre expulse', calls.some((c) => c.m === 'groupParticipantsUpdate' && c.action === 'remove' && c.participants.includes(MEMBER)));
    db.setSetting('blacklist_' + GROUP, []);
  }

  // limite d'avertissements : expulsion au 3e
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    sock.groupMetadata = async () => proto();
    db.setSetting('protection_' + GROUP, { antilink: true });
    db.setSetting('warns_' + GROUP, { [MEMBER3]: 2 });
    db.setSetting('warnlimit_' + GROUP, 3);
    // membre neuf : pas de cooldown d'avertissement residuel
    await protection.handleProtection(sock, msg(GROUP, MEMBER3, 'encore https://example.com'));
    check('warnlimit : expulsion au 3e avertissement', calls.some((c) => c.m === 'groupParticipantsUpdate' && c.action === 'remove'));
    db.setSetting('protection_' + GROUP, {});
    db.setSetting('warns_' + GROUP, {});
  }

  // bot non admin : avertit sans expulser
  {
    const state = makeState({ participants: [{ id: OWNER, admin: 'superadmin' }, { id: BOTID, admin: null }, { id: MEMBER, admin: null }, { id: MEMBER4, admin: null }] });
    const calls = []; const sock = makeSock(state, calls);
    sock.groupMetadata = async () => ({ id: GROUP, subject: 'x', participants: state.participants.map((p) => ({ ...p })) });
    db.setSetting('protection_' + GROUP, { antilink: true });
    db.setSetting('warns_' + GROUP, {});
    await protection.handleProtection(sock, msg(GROUP, MEMBER4, 'https://example.com'));
    check('bot non admin : aucun kick', !calls.some((c) => c.m === 'groupParticipantsUpdate'));
    check('bot non admin : avertissement quand meme envoye', calls.some((c) => c.m === 'sendMessage' && c.content.text && String(c.content.text).startsWith('⚠️')));
    db.setSetting('protection_' + GROUP, {});
  }

  // antimedia / antisticker
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    sock.groupMetadata = async () => proto();
    db.setSetting('protection_' + GROUP, { antimedia: true, antisticker: true });
    db.setSetting('warns_' + GROUP, {});
    const media = msg(GROUP, MEMBER, '', { content: { imageMessage: { caption: 'photo' } } });
    const handledMedia = await protection.handleProtection(sock, media);
    const stickerSender = MEMBER2;
    const sticker = msg(GROUP, stickerSender, '', { content: { stickerMessage: { mimetype: 'image/webp' } } });
    const handledSticker = await protection.handleProtection(sock, sticker);
    check('antimedia : image bloquee', handledMedia === true);
    check('antisticker : sticker bloque', handledSticker === true);
    db.setSetting('protection_' + GROUP, {});
  }

  // anti-flood : 7 messages rapides
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    sock.groupMetadata = async () => proto();
    db.setSetting('protection_' + GROUP, { antiflood: true });
    db.setSetting('warns_' + GROUP, {});
    let flooded = false;
    for (let i = 0; i < 7; i++) {
      const h = await protection.handleProtection(sock, msg(GROUP, MEMBER2, 'message ' + i));
      if (h) flooded = true;
    }
    check('antiflood : rafale detectee au 7e message', flooded === true);
    db.setSetting('protection_' + GROUP, {});
  }

  // sans protection active : aucun traitement
  {
    const state = makeState(); const calls = []; const sock = makeSock(state, calls);
    sock.groupMetadata = async () => proto();
    db.setSetting('protection_' + GROUP, {});
    const handled = await protection.handleProtection(sock, msg(GROUP, MEMBER, 'bonjour'));
    check('aucune protection : message ignore', handled === false && calls.length === 0);
  }
}

function statusTests() {
  console.log('\n== Likes des statuts WhatsApp ==');
  const autostatus = require(path.join(BOT, 'src/lib/autostatus'));
  const cfg = autostatus.load();
  check('config par defaut : like et vue actifs', cfg.view === true && cfg.react === true);
  const emoji = autostatus.reactionForStatus(cfg);
  check('un emoji de like est choisi', typeof emoji === 'string' && emoji.length > 0, emoji);
  check('le coeur vert est toujours refuse', autostatus.reactionForStatus({ react: true, reaction: '💚' }) !== '💚');
  check('like desactivable', autostatus.reactionForStatus({ react: false, reaction: '❤️' }) === null);
  check('emoji explicite respecte', autostatus.reactionForStatus({ react: true, reaction: '🔥' }) === '🔥');
  let allSafe = true;
  for (let i = 0; i < 200; i++) {
    if (!autostatus.SAFE_EMOJIS.includes(autostatus.reactionForStatus({ react: true, reaction: 'random' }))) allSafe = false;
  }
  check('mode aleatoire : toujours un emoji sur', allSafe);
  const src = fs.readFileSync(path.join(BOT, 'index.js'), 'utf8');
  check('index.js envoie bien la reaction au statut', /status@broadcast/.test(src) && /react:\s*\{\s*text:\s*reaction/.test(src));
}

(async () => {
  await groupTests();
  await protectionTests();
  statusTests();

  const failed = results.filter((r) => !r.ok);
  console.log('\n== Synthese ==');
  console.log('Verifications :', results.length, '| reussies :', results.length - failed.length, '| echouees :', failed.length);
  if (failed.length) for (const f of failed) console.log('  ECHEC :', f.name, f.detail);
  const reportPath = path.join(ROOT, 'scripts', 'actions-results.json');
  fs.writeFileSync(reportPath, JSON.stringify({ generatedAt: new Date().toISOString(), total: results.length, failed: failed.length, results }, null, 1));
  console.log('Rapport : scripts/actions-results.json');
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('ERREUR FATALE:', e); process.exit(1); });
