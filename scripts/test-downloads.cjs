'use strict';
/**
 * test-downloads.cjs - vrais telechargements reseau depuis l'environnement de
 * developpement (aucune session WhatsApp reelle). Verifie que les fichiers
 * recus sont bien de vrais medias (signature binaire, taille).
 * Usage : node scripts/test-downloads.cjs
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BOT = path.join(ROOT, 'www', 'nodejs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dj-dl-'));
process.env.BOT_DATA_DIR = tmp;
process.env.MOBILE = '1';
process.env.AV_AI = 'off';
process.env.OWNER_NUMBER = '237600000001';
const FF_CANDIDATES = [
  path.join(ROOT, 'www', 'nodejs', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe'),
  path.join(process.env.TEMP || '', 'opencode', 'ffmpeg-static', 'ffmpeg.exe')
];
process.env.FFMPEG_PATH = FF_CANDIDATES.find((p) => fs.existsSync(p)) || '';
process.chdir(BOT);

const media = require(path.join(BOT, 'src/lib/media-download'));
const yt = require(path.join(BOT, 'src/lib/yt-download'));

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail: detail || '' });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  [' + detail + ']' : ''));
}

function kind(buf) {
  if (!buf || !buf.length) return 'vide';
  const h = buf.slice(0, 12);
  if (h.slice(0, 3).toString() === 'ID3') return 'mp3';
  if (h[0] === 0xff && (h[1] === 0xfb || h[1] === 0xf3 || h[1] === 0xf2)) return 'mp3';
  if (h.slice(4, 8).toString() === 'ftyp') {
    const brand = h.slice(8, 12).toString();
    return /audio|m4a|mp4a/.test(brand) ? 'm4a' : 'mp4';
  }
  if (h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3) return 'webm';
  if (h[0] === 0x50 && h[1] === 0x4b) return 'zip';
  if (h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47) return 'png';
  if (h[0] === 0xff && h[1] === 0xd8) return 'jpg';
  if (h.slice(0, 4).toString() === '%PDF') return 'pdf';
  return 'inconnu:' + h.toString('hex');
}

function save(name, buf) {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, buf);
  return file;
}

const YT_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const TIKTOK_URL = 'https://www.tiktok.com/@tiktok/video/7106594312292453675';

(async () => {
  console.log('== Vrais telechargements reseau ==');

  // 1) YouTube audio (commande .play / .ytmp3)
  try {
    const data = await yt.ytAudio(YT_URL);
    const k = kind(data.buffer);
    const file = save('youtube-audio.' + (data.ext || k), data.buffer);
    check('YouTube audio telecharge', data.buffer && data.buffer.length > 50000, data.buffer.length + ' octets, type ' + k + ', ext ' + data.ext + ' -> ' + file);
    check('YouTube audio : vrai media audio', ['mp3', 'm4a', 'webm'].includes(k), k);
    check('YouTube audio : titre recupere', !!data.title, data.title);
  } catch (e) {
    check('YouTube audio telecharge', false, e.message);
  }

  // 2) TikTok sans filigrane (commande .tiktok)
  try {
    const data = await media.tiktokDownload(TIKTOK_URL);
    const buf = await media.downloadBuffer(data.video);
    const k = kind(buf);
    save('tiktok.mp4', buf);
    check('TikTok video telechargee', buf && buf.length > 100000, buf.length + ' octets, type ' + k);
    check('TikTok : vraie video MP4', k === 'mp4', k);
  } catch (e) {
    check('TikTok video telechargee', false, e.message);
  }

  // 3) Paroles reelles (.lyrics)
  {
    const calls = [];
    const sock = { sendMessage: async (jid, content) => { calls.push(content); return { key: { id: 'L1' } }; } };
    const cmd = require(path.join(BOT, 'src/commandes/11-telechargement/lyrics.js'));
    const m = { key: { remoteJid: '237600000001@s.whatsapp.net', fromMe: false, id: 'LY1' }, message: { conversation: '.lyrics Hello Adele' } };
    await cmd.execute(sock, m, m.key.remoteJid, ['Hello', 'Adele'], {});
    const textMsg = calls.map((c) => c.text || '').join('\n');
    check('lyrics : paroles reellement recuperees', /Hello, it's me|Hello from the other side/i.test(textMsg), textMsg.slice(0, 120).replace(/\n/g, ' '));
    check('lyrics : aucune erreur renvoyee', !/Erreur Lyrics/.test(textMsg));
  }

  // 4) Depot GitHub en ZIP (.gitclone)
  try {
    const buf = await media.downloadBuffer('https://api.github.com/repos/octocat/Hello-World/zipball');
    const k = kind(buf);
    const hasEocd = buf.includes(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    save('helloworld.zip', buf);
    check('GitHub : depot ZIP telecharge', k === 'zip' && hasEocd, buf.length + ' octets, type ' + k);
    check('GitHub : contenu du depot present', buf.includes('Hello-World'), 'nom du depot dans l archive');
  } catch (e) {
    check('GitHub : depot ZIP telecharge', false, e.message);
  }

  // 5) Capture d ecran de site (.ssweb)
  try {
    const cmd = require(path.join(BOT, 'src/commandes/05-outils/ssweb.js'));
    const calls = [];
    const sock = { sendMessage: async (jid, content) => { calls.push(content); return { key: { id: 'S1' } }; } };
    const m = { key: { remoteJid: '237600000001@s.whatsapp.net', fromMe: false, id: 'SS1' }, message: { conversation: '.ssweb https://example.com' } };
    await cmd.execute(sock, m, m.key.remoteJid, ['https://example.com']);
    const img = calls.find((c) => c.image);
    check('ssweb : capture reelle du site', !!img && kind(Buffer.isBuffer(img.image) ? img.image : Buffer.from(img.image.url || '')) !== 'vide', img ? 'image recue' : 'aucune image');
  } catch (e) {
    check('ssweb : capture reelle du site', false, e.message);
  }

  // 6) Synthese vocale reelle (.tts / .say)
  try {
    const cmd = require(path.join(BOT, 'src/commandes/05-outils/tts.js'));
    const calls = [];
    const sock = { sendMessage: async (jid, content) => { calls.push(content); return { key: { id: 'T1' } }; } };
    const m = { key: { remoteJid: '237600000001@s.whatsapp.net', fromMe: false, id: 'TT1' }, message: { conversation: '.tts fr bonjour' } };
    await cmd.execute(sock, m, m.key.remoteJid, ['fr', 'bonjour']);
    const audio = calls.find((c) => c.audio);
    check('tts : audio reel genere', !!audio && Buffer.isBuffer(audio.audio) && audio.audio.length > 1000, audio ? audio.audio.length + ' octets' : 'aucun audio');
  } catch (e) {
    check('tts : audio reel genere', false, e.message);
  }

  // 7) Services necessitant un vrai lien fourni par l utilisateur
  console.log('\n== Non testables sans lien reel ==');
  for (const name of ['instagram', 'facebook', 'twitter', 'spotify', 'soundcloud', 'mediafire', 'gdrive', 'apk', 'shazam']) {
    console.log('NON TESTE  ' + name + ' : necessite un vrai lien/fichier utilisateur');
  }

  const failed = results.filter((r) => !r.ok);
  console.log('\n== Synthese ==');
  console.log('Verifications :', results.length, '| reussies :', results.length - failed.length, '| echouees :', failed.length);
  fs.writeFileSync(path.join(ROOT, 'scripts', 'downloads-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), total: results.length, failed: failed.length, results }, null, 1));
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('ERREUR FATALE:', e); process.exit(1); });
