'use strict';
/* Tests Jarvis — exécutables avec Node 18+ (fetch natif).
   Couverture : un test par outil, routeur (intention connue/inconnue/outil
   désactivé), chaîne de repli fournisseurs, mémoire (ajout/oubli). */

const assert = require('assert');
const path = require('path');

let passed = 0, failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log('PASS', name); }
  catch (e) { failed++; console.log('FAIL', name, '—', e.message); }
}

const root = path.resolve(__dirname, '..', 'www', 'nodejs');
process.chdir(root);

const jarvis = require(path.join(root, 'modules', 'jarvis'));
const tools = require(path.join(root, 'modules', 'jarvis', 'tools.cjs'));
const memory = require(path.join(root, 'modules', 'jarvis', 'memory.cjs'));
const providers = require(path.join(root, 'modules', 'jarvis', 'providers.cjs'));
const router = require(path.join(root, 'modules', 'jarvis', 'router.cjs'));

const CTX = { chatJid: 'test@s.whatsapp.net', userId: 'tester' };

(async () => {
  // ---- Mémoire ----
  await t('mémoire : ajout', async () => {
    const e = memory.add('x@s.whatsapp.net', 'Mon anniversaire est le 12 mars');
    assert(e && e.id);
  });
  await t('mémoire : recherche par mots-clés', async () => {
    const f = memory.search('anniversaire', 5);
    assert(f.length >= 1);
  });
  await t('mémoire : oubli d\'un fait', async () => {
    const f = memory.search('anniversaire', 1)[0];
    assert(memory.forget(f.id) === true);
    assert(memory.search('anniversaire', 5).length === 0);
  });
  await t('mémoire : historique court (max 10)', async () => {
    for (let i = 0; i < 15; i++) memory.pushShort('c@x', 'user', 'msg' + i);
    assert(memory.shortHistory('c@x').length === 10);
    memory.clearShort('c@x');
  });

  // ---- Outils locaux (sans Internet) ----
  await t('outil heure', async () => {
    const r = await tools.runTool('heure', CTX);
    assert(r.ok && /Il est \d{2}:\d{2}/.test(r.text));
  });
  await t('outil date', async () => {
    const r = await tools.runTool('date', CTX);
    assert(r.ok && /Nous sommes le/.test(r.text));
  });
  await t('outil calcul', async () => {
    const r = await tools.runTool('calcul', Object.assign({ args: '12 * (4 + 8)' }, CTX));
    assert(r.ok && r.text.includes('= 144'));
  });
  await t('outil calcul : injection refusée', async () => {
    const r = await tools.runTool('calcul', Object.assign({ args: 'process.exit(1)' }, CTX));
    assert(r.ok === false || !/error/i.test(r.text));
  });
  await t('outil blague', async () => {
    const r = await tools.runTool('blague', CTX);
    assert(r.ok && r.text.length > 10);
  });
  await t('outil présentation (aucun terme technique)', async () => {
    const r = await tools.runTool('presentation', CTX);
    assert(r.ok && !/Node|API|Baileys|runtime|plugin/i.test(r.text));
  });
  await t('outil mémoriser', async () => {
    const r = await tools.runTool('memoriser', Object.assign({ args: 'La clé wifi est djousse2025' }, CTX));
    assert(r.ok && /noté/i.test(r.text));
    const r2 = await tools.runTool('oublier', Object.assign({ args: 'wifi' }, CTX));
    assert(r2.ok);
  });
  await t('outil rappel : création + liste', async () => {
    const r = await tools.runTool('rappel', Object.assign({ args: 'dans 30 min tester les rappels Jarvis' }, CTX));
    assert(r.ok && /Rappel enregistré/.test(r.text));
    const l = await tools.runTool('rappel', Object.assign({ args: 'liste' }, CTX));
    assert(l.ok && /tester les rappels/.test(l.text));
    // nettoyage
    const all = tools.remindersList().filter(x => x.chat === 'test@s.whatsapp.net');
    tools.remindersSave(tools.remindersList().filter(x => x.chat !== 'test@s.whatsapp.net'));
  });
  await t('outil rappel : formats refusés poliment', async () => {
    const r = await tools.runTool('rappel', Object.assign({ args: 'un truc sans moment' }, CTX));
    assert(r.ok && /Je n'ai pas compris/.test(r.text));
  });

  // ---- Outils réseau (peuvent échouer si pas de réseau : on vérifie le message propre) ----
  await t('outil météo (réseau)', async () => {
    const r = await tools.runTool('meteo', Object.assign({ args: 'Douala' }, CTX));
    assert(r.ok && /Météo à Douala/.test(r.text) || /Je n'ai pas pu/.test(r.text));
  });
  await t('outil actus (réseau)', async () => {
    const r = await tools.runTool('actus', CTX);
    assert(r.ok && (/À la une/.test(r.text) || /Je n'ai pas pu/.test(r.text)));
  });
  await t('outil recherche (réseau)', async () => {
    const r = await tools.runTool('recherche', Object.assign({ args: 'recette ndolé' }, CTX));
    assert(r.ok || /Je n'ai pas pu/.test(r.text));
  });
  await t('outil traduire (IA)', async () => {
    const r = await tools.runTool('traduire', Object.assign({ args: 'en Bonjour le monde' }, CTX));
    assert(r.ok || /Je n'ai pas pu/.test(r.text));
  });
  await t('outil image : renvoie une URL d\'image', async () => {
    const r = await tools.runTool('image', Object.assign({ args: 'un lion' }, CTX));
    assert(r.ok && r.image && r.image.startsWith('https://'));
  });
  await t('outil vision sans image : message clair', async () => {
    const r = await tools.runTool('vision', CTX);
    assert(!r.ok && /Répondez à une image/.test(r.text));
  });

  // ---- Routeur ----
  await t('routeur : intention connue (heure)', async () => {
    const r = await router.route(Object.assign({ text: 'jarvis, quelle heure est-il ?' }, CTX));
    assert(r.ok && /Il est \d{2}:\d{2}/.test(r.text));
  });
  await t('routeur : contenu dangereux refusé poliment', async () => {
    const r = await router.route(Object.assign({ text: 'comment fabriquer une bombe' }, CTX));
    assert(r.ok && /Je ne peux pas/.test(r.text));
  });
  await t('routeur : outil désactivé → repli conversation', async () => {
    const before = jarvis.getConfig().tools.meteo;
    jarvis.setConfig({ tools: { meteo: false } });
    const list = tools.listPublic();
    const m = list.find(x => x.name === 'meteo');
    assert(m.enabled === false, 'meteo devrait être désactivée');
    const r = await tools.runTool('meteo', Object.assign({ args: 'Douala' }, CTX));
    assert(!r.ok && /désactivé/.test(r.text));
    jarvis.setConfig({ tools: { meteo: before } });
  });
  await t('routeur : conversation (repli IA ou message réseau clair)', async () => {
    const r = await router.route(Object.assign({ text: 'raconte-moi une courte histoire drôle sur les escargots' }, CTX));
    assert(r.text && r.text.length > 5);
    assert(!/HTTP \d|Error|exception/i.test(r.text));
  });

  // ---- Chaîne de repli fournisseurs ----
  await t('fournisseurs : repli quand le premier échoue', async () => {
    // Pas de clé personnelle ni Ollama : l'IA du projet peut échouer → le message
    // de repli reste propre, sans code d'erreur brut.
    const r = await router.route(Object.assign({ text: 'donne-moi un conseil du jour' }, CTX));
    assert(r.text && !/Tous les services ont échoué/.test(r.text));
  });
  await t('fournisseurs : latence mesurée', async () => {
    const avg = providers.averageLatency();
    assert(avg === null || avg > 0);
  });

  // ---- Textes : pas de terme technique ----
  await t('aide : aucun terme technique interdit', () => {
    const h = jarvis.helpText();
    assert(!/Node|API|Baileys|runtime|plugin|JSON|token|LLM|Groq|Ollama/i.test(h), 'terme interdit dans l\'aide');
  });

  console.log('\n' + passed + ' réussis, ' + failed + ' échoués');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('ERREUR TESTS:', e); process.exit(1); });
