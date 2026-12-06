'use strict';
/**
 * test-media.cjs - conversions media reelles dans l'environnement de dev :
 * FFmpeg local (ffmpeg-static) + Jimp, avec un faux telechargement Baileys.
 * Verifie que le fichier produit est un vrai media (signature binaire).
 * Usage : node scripts/test-media.cjs
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const BOT = path.join(ROOT, 'www', 'nodejs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dj-media-'));
process.env.BOT_DATA_DIR = tmp;
process.env.MOBILE = '1';
process.env.AV_AI = 'off';
process.env.OWNER_NUMBER = '237600000001';
const FF_CANDIDATES = [
  path.join(BOT, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe'),
  path.join(process.env.TEMP || '', 'opencode', 'ffmpeg-static', 'ffmpeg.exe')
];
const FF = FF_CANDIDATES.find((p) => fs.existsSync(p));
process.env.FFMPEG_PATH = FF;
process.chdir(BOT);

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail: detail || '' });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  [' + detail + ']' : ''));
}

if (!fs.existsSync(FF)) {
  console.log('FFmpeg local absent : installez ffmpeg-static avant ce test.');
  process.exit(2);
}

// ---- fixtures reelles generees par ffmpeg ----
const IMG = path.join(tmp, 'img.png');
const VID = path.join(tmp, 'vid.mp4');
const STK = path.join(tmp, 'stk.webp');
execFileSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=64x64:d=1', '-frames:v', '1', IMG]);
execFileSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=10:duration=1', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-shortest', '-pix_fmt', 'yuv420p', VID]);
execFileSync(FF, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=8:duration=1', '-loop', '0', '-c:v', 'libwebp', '-q:v', '50', STK]);
const imgPng = fs.readFileSync(IMG);
const vidMp4 = fs.readFileSync(VID);
const stkWebp = fs.readFileSync(STK);

// ---- faux downloadMediaMessage ----
function fakeDownload(message) {
  const raw = (message && message.message) || {};
  const inner = raw.viewOnceMessageV2 ? raw.viewOnceMessageV2.message : raw;
  if (inner.imageMessage) return imgPng;
  if (inner.videoMessage) return vidMp4;
  if (inner.stickerMessage) return stkWebp;
  if (inner.audioMessage) return vidMp4;
  throw new Error('type de media inconnu');
}
const origLoad = Module._load;
Module._load = function (request) {
  const exp = origLoad.apply(this, arguments);
  if (request === '@whiskeysockets/baileys') {
    return new Proxy(exp, { get: (t, p) => (p === 'downloadMediaMessage' ? fakeDownload : t[p]) });
  }
  return exp;
};

const cmds = {
  sticker: require(path.join(BOT, 'src/commandes/04-sticker-media/sticker.js')),
  blur: require(path.join(BOT, 'src/commandes/04-sticker-media/blur.js')),
  toimg: require(path.join(BOT, 'src/commandes/04-sticker-media/toimg.js')),
  toaudio: require(path.join(BOT, 'src/commandes/04-sticker-media/toaudio.js')),
  tovideo: require(path.join(BOT, 'src/commandes/04-sticker-media/tovideo.js')),
  toviewonce: require(path.join(BOT, 'src/commandes/04-sticker-media/toviewonce.js')),
  take: require(path.join(BOT, 'src/commandes/04-sticker-media/take.js'))
};
Module._load = origLoad;

const GROUP = '120363000000000001@g.us';
const OWNER = '237600000001@s.whatsapp.net';
let seq = 0;
function makeMsg(quotedContent, text) {
  seq++;
  return {
    key: { remoteJid: GROUP, participant: OWNER, fromMe: false, id: 'MM' + seq },
    pushName: 'Testeur',
    messageTimestamp: Math.floor(Date.now() / 1000),
    message: {
      extendedTextMessage: {
        text: text || '.cmd',
        contextInfo: { quotedMessage: quotedContent, stanzaId: 'Q' + seq, participant: OWNER }
      }
    }
  };
}
function makeSock() {
  const calls = [];
  return {
    calls,
    user: { id: '237600000099@s.whatsapp.net' },
    ws: { readyState: 1 },
    sendMessage: async (jid, content) => { calls.push({ jid, content }); return { key: { id: 'OUT' + calls.length } }; }
  };
}
function lastMedia(calls, key) {
  const hit = calls.filter((c) => c.content && c.content[key]).pop();
  return hit ? hit.content[key] : null;
}
function lastText(calls) {
  const hit = calls.filter((c) => c.content && c.content.text).pop();
  return hit ? String(hit.content.text) : '';
}
const isPng = (b) => b && b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isWebp = (b) => b && b.length > 12 && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP';
const isMp3 = (b) => b && b.length > 2 && (b.slice(0, 3).toString() === 'ID3' || (b[0] === 0xff && (b[1] === 0xfb || b[1] === 0xf3)));
const isMp4 = (b) => b && b.length > 12 && b.slice(4, 8).toString() === 'ftyp';

(async () => {
  console.log('== Conversions media reelles (FFmpeg 6.1.1 + Jimp) ==');

  // sticker depuis une image
  {
    const sock = makeSock();
    await cmds.sticker.execute(sock, makeMsg({ imageMessage: { mimetype: 'image/png' } }, '.sticker'), GROUP, []);
    const out = lastMedia(sock.calls, 'sticker');
    check('sticker image -> WebP', isWebp(out), out ? out.length + ' octets' : lastText(sock.calls).slice(0, 80));
  }
  // sticker depuis une video
  {
    const sock = makeSock();
    await cmds.sticker.execute(sock, makeMsg({ videoMessage: { mimetype: 'video/mp4' } }, '.sticker'), GROUP, []);
    const out = lastMedia(sock.calls, 'sticker');
    check('sticker video -> WebP anime', isWebp(out), out ? out.length + ' octets' : lastText(sock.calls).slice(0, 80));
  }
  // blur
  {
    const sock = makeSock();
    await cmds.blur.execute(sock, makeMsg({ imageMessage: { mimetype: 'image/png' } }, '.blur'), GROUP, []);
    const out = lastMedia(sock.calls, 'image');
    check('blur image -> PNG floute', isPng(out), out ? out.length + ' octets' : lastText(sock.calls).slice(0, 80));
  }
  // toimg (sticker WebP -> PNG)
  {
    const sock = makeSock();
    await cmds.toimg.execute(sock, makeMsg({ stickerMessage: { mimetype: 'image/webp' } }, '.toimg'), GROUP, []);
    const out = lastMedia(sock.calls, 'image');
    check('toimg sticker WebP -> PNG', isPng(out), out ? out.length + ' octets' : lastText(sock.calls).slice(0, 120));
  }
  // toaudio (video -> MP3)
  {
    const sock = makeSock();
    await cmds.toaudio.execute(sock, makeMsg({ videoMessage: { mimetype: 'video/mp4' } }, '.toaudio'), GROUP, []);
    const out = lastMedia(sock.calls, 'audio');
    check('toaudio video -> MP3', isMp3(out), out ? out.length + ' octets' : lastText(sock.calls).slice(0, 120));
  }
  // tovideo (sticker anime -> MP4)
  {
    const sock = makeSock();
    await cmds.tovideo.execute(sock, makeMsg({ stickerMessage: { mimetype: 'image/webp' } }, '.tovideo'), GROUP, []);
    const out = lastMedia(sock.calls, 'video');
    check('tovideo sticker anime -> MP4', isMp4(out), out ? out.length + ' octets' : lastText(sock.calls).slice(0, 120));
  }
  // toviewonce
  {
    const sock = makeSock();
    await cmds.toviewonce.execute(sock, makeMsg({ imageMessage: { mimetype: 'image/png' } }, '.vo'), GROUP, []);
    const payload = sock.calls.map((c) => c.content).find((c) => c && c.viewOnceMessageV2);
    const inner = payload && payload.viewOnceMessageV2.message.imageMessage;
    check('toviewonce image -> message vue unique', !!inner && inner.viewOnce === true && Buffer.isBuffer(inner.image));
  }
  // take
  {
    const sock = makeSock();
    await cmds.take.execute(sock, makeMsg({ stickerMessage: { mimetype: 'image/webp' } }, '.take Mon Pack'), GROUP, ['Mon', 'Pack']);
    const out = lastMedia(sock.calls, 'sticker');
    check('take sticker -> sticker renvoye', isWebp(out));
  }

  const failed = results.filter((r) => !r.ok);
  console.log('\n== Synthese ==');
  console.log('Verifications :', results.length, '| reussies :', results.length - failed.length, '| echouees :', failed.length);
  fs.writeFileSync(path.join(ROOT, 'scripts', 'media-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), total: results.length, failed: failed.length, results }, null, 1));
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('ERREUR FATALE:', e); process.exit(1); });
