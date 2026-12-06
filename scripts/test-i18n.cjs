'use strict';
/**
 * Test de couverture i18n FR/EN.
 * - Extrait toutes les cles t('...') / tError('...') / tSuccess('...') du code du bot.
 * - Verifie que chaque cle existe en francais ET en anglais (variantes pluriel _one/_other acceptees).
 * - Signale les valeurs vides et les cles definies mais jamais utilisees (avertissement).
 * Usage : node scripts/test-i18n.cjs   (code de sortie 1 si une cle manque)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BOT = path.join(ROOT, 'www', 'nodejs');
const SRC = path.join(BOT, 'src');
process.env.BOT_DATA_DIR = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dj-i18n-'));
process.env.MOBILE = '1';
process.chdir(BOT);

const i18n = require(path.join(SRC, 'lib', 'i18n'));
const catalogs = i18n._catalogs();

function flatten(obj, prefix, out) {
  for (const k of Object.keys(obj || {})) {
    const key = prefix ? prefix + '.' + k : k;
    const v = obj[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}
const fr = flatten(catalogs.fr, '', {});
const en = flatten(catalogs.en, '', {});

function hasKey(cat, key) {
  if (key in cat) return true;
  if ((key + '_one') in cat || (key + '_other') in cat) return true;
  return false;
}

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'locales') walk(f, out); }
    else if (e.name.endsWith('.js')) out.push(f);
  }
  return out;
}

const used = new Map();
const keyRe = /(?:i18n\.t|tError|tSuccess|tWarn|tInfo|tErrorFrom)\(\s*'([^']+)'/g;
for (const file of walk(SRC, [])) {
  const src = fs.readFileSync(file, 'utf8');
  let m;
  while ((m = keyRe.exec(src)) !== null) {
    if (!used.has(m[1])) used.set(m[1], new Set());
    used.get(m[1]).add(path.relative(BOT, file).split(path.sep).join('/'));
  }
}
// Cles dynamiques du menu (menus.cat_<categorie>)
for (const cat of ['general', 'groupe', 'protection', 'sticker-media', 'outils', 'ia', 'fun', 'recherche', 'owner', 'divers', 'telechargement', 'jeux']) {
  used.set('menus.cat_' + cat, new Set(['src/commandes/01-general/menu.js (dynamique)']));
}

let failures = 0;
const missingFr = [], missingEn = [], emptyVals = [];
for (const key of [...used.keys()].sort()) {
  if (!hasKey(fr, key)) { missingFr.push(key); failures++; }
  if (!hasKey(en, key)) { missingEn.push(key); failures++; }
}
for (const [lang, cat] of [['fr', fr], ['en', en]]) {
  for (const [k, v] of Object.entries(cat)) {
    if (v === undefined || v === null || String(v).trim() === '') emptyVals.push(lang + ':' + k);
  }
}
const unused = [];
for (const k of Object.keys(fr)) {
  const base = k.replace(/_(one|other)$/, '');
  if (!used.has(base) && !used.has(k)) unused.push(k);
}

console.log('[i18n] cles utilisees dans le code :', used.size);
console.log('[i18n] cles FR :', Object.keys(fr).length, '| cles EN :', Object.keys(en).length);
if (missingFr.length) { console.log('[i18n] MANQUANTES FR :'); missingFr.forEach(k => console.log('  -', k, '(', [...used.get(k)].join(', '), ')')); }
if (missingEn.length) { console.log('[i18n] MANQUANTES EN :'); missingEn.forEach(k => console.log('  -', k, '(', [...used.get(k)].join(', '), ')')); }
if (emptyVals.length) { console.log('[i18n] VALEURS VIDES :', emptyVals.join(', ')); failures += emptyVals.length; }
if (unused.length) console.log('[i18n] cles definies non utilisees (avertissement) :', unused.join(', '));

// Verification fonctionnelle : interpolation + pluriels + changement de langue
i18n.setLang('fr');
const frPromote = i18n.t('groups.member_promoted', { member: '@2376…' });
const frMembers5 = i18n.t('groups.members_total', { count: 5 });
const frMembers1 = i18n.t('groups.members_total', { count: 1 });
i18n.setLang('en');
const enPromote = i18n.t('groups.member_promoted', { member: '@2376…' });
const enMembers5 = i18n.t('groups.members_total', { count: 5 });
const enMembers1 = i18n.t('groups.members_total', { count: 1 });
i18n.setLang('fr');
console.log('[i18n] FR promote:', frPromote, '| pluriel 1/5:', frMembers1, '/', frMembers5);
console.log('[i18n] EN promote:', enPromote, '| pluriel 1/5:', enMembers1, '/', enMembers5);
if (frPromote.indexOf('@2376') === -1 || enPromote.indexOf('@2376') === -1) { console.log('[i18n] ECHEC interpolation'); failures++; }
if (/{{/.test(frPromote + enPromote + frMembers5 + enMembers5)) { console.log('[i18n] ECHEC variable non remplacee'); failures++; }

console.log(failures ? ('[i18n] ECHEC — ' + failures + ' probleme(s)') : '[i18n] OK — couverture FR/EN complete pour les cles utilisees');
process.exit(failures ? 1 : 0);
