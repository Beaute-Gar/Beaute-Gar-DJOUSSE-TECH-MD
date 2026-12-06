'use strict';
/**
 * Audit automatise des commandes DJOUSSE TECH MD.
 * - Syntaxe + chargement reel de chaque fichier (www/nodejs/src/commandes).
 * - Execution simulee avec un faux socket Baileys (aucun contact reseau WhatsApp,
 *   aucune session reelle : BOT_DATA_DIR pointe sur un dossier temporaire).
 * - Deux scenarios par commande : sans argument, avec mention d'un membre.
 * Sorties : scripts/audit-results.json + COMMANDS_AUDIT_REPORT.md (racine).
 * Usage : node scripts/audit-commands.cjs [--limit=N]
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const os = require('os');

const ROOT = path.join(__dirname, '..');
const BOT = path.join(ROOT, 'www', 'nodejs');
const CMD_DIR = path.join(BOT, 'src', 'commandes');
const tmpData = fs.mkdtempSync(path.join(os.tmpdir(), 'dj-audit-'));
process.env.MOBILE = '1';
process.env.BOT_DATA_DIR = tmpData;
process.env.AV_AI = 'off';
process.env.NODE_ENV = 'production';
process.chdir(BOT);

const GROUP = '120363000000000001@g.us';
const USER = '237600000001@s.whatsapp.net';
const TARGET = '237600000002@s.whatsapp.net';
const BOTID = '237600000099@s.whatsapp.net';
/** Commandes qui agissent après un délai (setTimeout) : on laisse le temps à l'action simulée. */
const DEFERRED_COMMANDS = new Set(['leave']);
/** Commandes dépendantes de services réseau externes : délai large pour un vrai résultat. */
const SLOW_COMMANDS = new Set(['ticket', 'yts', 'play', 'spotify', 'quiz', 'quote']);

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out);
    else if (e.name.endsWith('.js') && !e.name.startsWith('_')) out.push(f);
  }
  return out;
}

function fakeSock(calls) {
  const meta = {
    id: GROUP, subject: 'Groupe de test', desc: 'Description de test', creation: 1700000000,
    participants: [
      { id: USER, admin: 'admin' },
      { id: TARGET, admin: null },
      { id: BOTID, admin: 'admin' }
    ]
  };
  const rec = (name) => async (...a) => { calls.push({ m: name, args: a }); return {}; };
  return {
    user: { id: BOTID, lid: '111111@s.whatsapp.net' },
    ws: { readyState: 1 },
    sendMessage: async (jid, content, opts) => { calls.push({ m: 'sendMessage', jid, content }); return { key: { id: 'FAKE1', remoteJid: jid } }; },
    sendPresenceUpdate: rec('sendPresenceUpdate'),
    readMessages: rec('readMessages'),
    groupMetadata: async () => meta,
    groupParticipantsUpdate: rec('groupParticipantsUpdate'),
    groupSettingUpdate: rec('groupSettingUpdate'),
    groupInviteCode: async () => { calls.push({ m: 'groupInviteCode' }); return 'TESTCODE123'; },
    groupRevokeInvite: async () => { calls.push({ m: 'groupRevokeInvite' }); return 'NEWCODE456'; },
    groupUpdateSubject: rec('groupUpdateSubject'),
    groupUpdateDescription: rec('groupUpdateDescription'),
    updateProfilePicture: rec('updateProfilePicture'),
    groupLeave: rec('groupLeave'),
    groupFetchAllParticipating: async () => ({ [GROUP]: meta }),
    newsletterMetadata: async () => ({ id: '120363999@newsletter', thread_metadata: { name: { text: 'Chaîne test' } }, viewer_metadata: { role: 'GUEST' } }),
    newsletterFollow: rec('newsletterFollow'),
    newsletterUnfollow: rec('newsletterUnfollow'),
    newsletterMute: rec('newsletterMute'),
    newsletterUnmute: rec('newsletterUnmute'),
    downloadMediaMessage: async () => Buffer.from('fake'),
    sendReaction: rec('sendReaction')
  };
}

function fakeMsg(cmdName, withMention) {
  const text = '.' + cmdName + (withMention ? ' @237600000002' : '');
  const m = {
    key: { remoteJid: GROUP, participant: USER, id: 'TESTMSG1', fromMe: false },
    pushName: 'Testeur',
    messageTimestamp: Math.floor(Date.now() / 1000),
    message: withMention
      ? { extendedTextMessage: { text, contextInfo: { mentionedJid: [TARGET], stanzaId: 'Q1', participant: TARGET } } }
      : { conversation: text }
  };
  return m;
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise.then(() => 'ok', (e) => e),
    new Promise((r) => setTimeout(() => r(new Error('__TIMEOUT__')), ms))
  ]);
}

/** Methodes de socket attendues pour les commandes dont l'action est verifiable en simulation. */
const EXPECTED_SOCKET_CALLS = {
  kick: 'groupParticipantsUpdate',
  promote: 'groupParticipantsUpdate',
  demote: 'groupParticipantsUpdate',
  mute: 'groupSettingUpdate',
  unmute: 'groupSettingUpdate',
  link: 'groupInviteCode',
  revoke: 'groupRevokeInvite',
  setname: 'groupUpdateSubject',
  setdesc: 'groupUpdateDescription',
  leave: 'groupLeave'
};

function summarizeCalls(calls) {
  const counts = {};
  for (const c of calls) counts[c.m] = (counts[c.m] || 0) + 1;
  return Object.keys(counts).sort().map((k) => k + '×' + counts[k]).join(', ');
}

function sentTexts(calls) {
  const out = [];
  for (const c of calls) {
    if (c.m === 'reply') out.push(String((c.args && c.args[0]) ?? ''));
    else if (c.content) {
      if (c.content.text) out.push(String(c.content.text));
      if (c.content.caption) out.push(String(c.content.caption));
    }
  }
  return out;
}

/** Controle qualite des reponses reellement envoyees (pas seulement « pas de crash »). */
function qualityIssues(calls) {
  const issues = new Set();
  for (const t of sentTexts(calls)) {
    if (!t.trim()) issues.add('message vide');
    if (/\{\{[^}]+\}\}/.test(t)) issues.add('variable {{…}} non remplacee');
    if (/(^|[\s:])undefined($|[\s.,!?])|\bNaN\b|\[object Object\]/.test(t)) issues.add('valeur technique visible');
  }
  return [...issues];
}

async function runScenario(cmd, label, withMention) {
  const calls = [];
  const sock = fakeSock(calls);
  const m = fakeMsg(cmd.name || 'test', withMention);
  const args = withMention ? ['@237600000002'] : [];
  const ctx = {
    msg: m, m, from: GROUP, chatJid: GROUP,
    sender: { jid: USER, number: '237600000001', chatJid: GROUP, ids: [USER], isGroup: true },
    args, text: args.join(' '),
    reply: async (t) => { calls.push({ m: 'reply', args: [t] }); },
    meta: null, isAdmin: true, isBotAdmin: true, isOwner: true, isSessionOwner: true,
    sessionId: '237600000001', mode: 'public'
  };
  sock.sock = sock; sock.client = sock; sock.msg = m; sock.m = m;
  sock.sender = ctx.sender; sock.from = GROUP; sock.chatJid = GROUP;
  sock.args = args; sock.text = ctx.text; sock.reply = ctx.reply;
  sock.isAdmin = true; sock.isBotAdmin = true; sock.isOwner = true;
  const started = Date.now();
  const limit = SLOW_COMMANDS.has(cmd.name) ? 60000 : 3000;
  try {
    const res = await withTimeout(Promise.resolve().then(() => cmd.execute(sock, m, GROUP, args, ctx)), limit);
    if (DEFERRED_COMMANDS.has(cmd.name)) await new Promise((r) => setTimeout(r, 1700));
    const dt = Date.now() - started;
    const methods = calls.map((c) => c.m);
    if (res instanceof Error && res.message === '__TIMEOUT__') return { label, ok: false, timeout: true, ms: dt, sent: calls.length, methods };
    if (res instanceof Error) return { label, ok: false, error: String(res.message || res).slice(0, 300), ms: dt, sent: calls.length, methods, calls: summarizeCalls(calls) };
    const firstText = (calls.find(c => c.content && (c.content.text || c.content.caption)) || {}).content || {};
    return { label, ok: true, ms: dt, sent: calls.length, calls: summarizeCalls(calls), methods, issues: qualityIssues(calls), sample: String(firstText.text || firstText.caption || '').replace(/\s+/g, ' ').slice(0, 160) };
  } catch (e) {
    return { label, ok: false, error: String((e && e.message) || e).slice(0, 300), ms: Date.now() - started, sent: calls.length, methods: calls.map((c) => c.m) };
  }
}

async function main() {
  const limitArg = (process.argv.find(a => a.startsWith('--limit=')) || '').slice(8);
  const limit = limitArg ? parseInt(limitArg, 10) : Infinity;
  const files = walk(CMD_DIR, []).sort().slice(0, limit);
  console.log('[audit] fichiers:', files.length, '| donnees temp:', tmpData);
  const results = [];
  let syntaxFail = 0;
  for (let i = 0; i < files.length; i += 8) {
    const batch = files.slice(i, i + 8);
    await Promise.all(batch.map(async (file) => {
      const rel = path.relative(BOT, file).split(path.sep).join('/');
      const cat = path.basename(path.dirname(file));
      let syntax = 'ok';
      try { new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file }); }
      catch (e) { syntax = 'FAIL: ' + e.message.split('\n')[0]; syntaxFail++; }
      let cmd = null, loadError = null;
      if (syntax === 'ok') {
        try {
          const resolved = require.resolve(file);
          delete require.cache[resolved];
          cmd = require(file);
          if (!cmd || typeof cmd.execute !== 'function') loadError = 'execute manquant ou export invalide';
        } catch (e) { loadError = String((e && e.message) || e).slice(0, 300); }
      }
      const deps = [];
      try {
        const src = fs.readFileSync(file, 'utf8');
        for (const mm of src.matchAll(/require\(['"]([^'"]+)['"]\)/g)) if (!mm[1].startsWith('.')) deps.push(mm[1]);
      } catch (_) {}
      const entry = {
        file: rel, category: cat,
        name: cmd && cmd.name ? String(cmd.name) : path.basename(file, '.js'),
        aliases: cmd && Array.isArray(cmd.aliases) ? cmd.aliases : [],
        description: cmd && cmd.description ? String(cmd.description).slice(0, 160) : '',
        permissions: [
          cmd && cmd.adminOnly ? 'admin' : '',
          cmd && cmd.botAdmin ? 'bot-admin' : '',
          cmd && cmd.ownerOnly ? 'owner' : '',
          cmd && cmd.groupOnly ? 'groupe' : '',
          cmd && cmd.privateOnly ? 'privé' : ''
        ].filter(Boolean).join(', '),
        deps: [...new Set(deps)].slice(0, 8).join(', '),
        syntax, loadError, exec: null
      };
      if (cmd && typeof cmd.execute === 'function') {
        const s1 = await runScenario(cmd, 'sans-args', false);
        const s2 = await runScenario(cmd, 'mention', true);
        entry.exec = { sansArgs: s1, mention: s2 };
        const expected = EXPECTED_SOCKET_CALLS[entry.name];
        if (expected) {
          const observed = [...new Set([...(s1.methods || []), ...(s2.methods || [])])];
          entry.expectation = { expected, observed, ok: observed.includes(expected) };
        }
      }
      const usesI18n = entry.exec && /tError|tSuccess|tInfo|tWarn|DJIcon|i18n/.test(fs.readFileSync(file, 'utf8'));
      entry.i18n = usesI18n ? 'FR+EN (module i18n)' : 'FR par défaut (à migrer)';
      results.push(entry);
    }));
    console.log('[audit] progression', Math.min(i + 8, files.length) + '/' + files.length);
  }
  results.sort((a, b) => a.file.localeCompare(b.file));
  const issuesOf = (r) => r.exec ? [...new Set([...(r.exec.sansArgs.issues || []), ...(r.exec.mention.issues || [])])] : [];
  const stats = {
    fichiers: results.length,
    syntaxFail,
    loadFail: results.filter(r => r.loadError).length,
    execOkBoth: results.filter(r => r.exec && r.exec.sansArgs.ok && r.exec.mention.ok).length,
    execCrash: results.filter(r => r.exec && !r.exec.sansArgs.ok && !r.exec.mention.ok && !r.exec.sansArgs.timeout).length,
    timeouts: results.filter(r => r.exec && (r.exec.sansArgs.timeout || r.exec.mention.timeout)).length,
    responsesSuspectes: results.filter(r => issuesOf(r).length).length,
    aucuneAction: results.filter(r => r.exec && (r.exec.sansArgs.sent || 0) + (r.exec.mention.sent || 0) === 0).length,
    expectedChecks: results.filter(r => r.expectation).length,
    expectedFail: results.filter(r => r.expectation && !r.expectation.ok).length,
    generatedAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(__dirname, 'audit-results.json'), JSON.stringify({ stats, results }, null, 1));
  // Rapport Markdown
  const esc = (s) => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\s+/g, ' ').slice(0, 220);
  const statusOf = (r) => {
    if (r.syntax !== 'ok') return '❌ EN ÉCHEC (syntaxe)';
    if (r.loadError) return '❌ EN ÉCHEC (chargement)';
    if (!r.exec) return '⏳ IMPOSSIBLE À TESTER';
    if (r.exec.sansArgs.timeout || r.exec.mention.timeout) return '⏳ IMPOSSIBLE À TESTER (délai/réseau)';
    if (r.expectation && !r.expectation.ok) return '❌ ACTION ATTENDUE NON EXÉCUTÉE';
    if (issuesOf(r).length) return '⚠️ RÉPONSE À VÉRIFIER';
    if (r.exec.sansArgs.ok && r.exec.mention.ok) {
      if ((r.exec.sansArgs.sent || 0) + (r.exec.mention.sent || 0) === 0) return '⚠️ AUCUNE ACTION OBSERVÉE';
      return '✅ TESTÉE ET VALIDÉE';
    }
    if (!r.exec.sansArgs.ok && !r.exec.mention.ok) return '❌ EN ÉCHEC';
    return '⚠️ PARTIELLEMENT TESTÉE';
  };
  let md = '';
  md += '# RAPPORT D’AUDIT DES COMMANDES — DJOUSSE TECH MD\n\n';
  md += 'Généré le ' + stats.generatedAt + ' par `scripts/audit-commands.cjs` (exécution simulée, socket factice, aucune session WhatsApp réelle).\n\n';
  md += '## Synthèse\n\n';
  md += '- Fichiers de commandes examinés : **' + stats.fichiers + '**\n';
  md += '- Erreurs de syntaxe : **' + stats.syntaxFail + '**\n';
  md += '- Échecs de chargement : **' + stats.loadFail + '**\n';
  md += '- Commandes validées sur les 2 scénarios : **' + stats.execOkBoth + '**\n';
  md += '- Commandes en échec sur les 2 scénarios : **' + stats.execCrash + '**\n';
  md += '- Commandes en délai (réseau/API) : **' + stats.timeouts + '**\n';
  md += '- Réponses suspectes (vide, variable non remplacée, valeur technique) : **' + stats.responsesSuspectes + '**\n';
  md += '- Commandes sans aucune action observable : **' + stats.aucuneAction + '**\n';
  md += '- Actions attendues vérifiées : **' + stats.expectedChecks + '** (échecs : **' + stats.expectedFail + '**)\n\n';
  md += '| Statut | Signification |\n|---|---|\n| ✅ TESTÉE ET VALIDÉE | Les 2 scénarios répondent sans exception, avec au moins une action et sans réponse suspecte |\n| ⚠️ PARTIELLEMENT TESTÉE | Un scénario échoue (souvent argument manquant, comportement attendu) |\n| ⚠️ RÉPONSE À VÉRIFIER | Réponse vide, variable {{…}} non remplacée ou valeur technique (undefined, NaN…) |\n| ⚠️ AUCUNE ACTION OBSERVÉE | Aucun envoi ni appel socket dans les 2 scénarios : la commande n’a rien fait |\n| ❌ ACTION ATTENDUE NON EXÉCUTÉE | L’appel socket attendu (ex. groupParticipantsUpdate pour kick) n’a pas eu lieu |\n| ❌ EN ÉCHEC | Syntaxe, chargement ou exception sur les scénarios |\n| ⏳ IMPOSSIBLE À TESTER | Délai dépassé (service externe) ou exécution absente |\n\n';
  md += '> Limite honnête : la simulation prouve que la commande s’exécute et déclenche les appels attendus côté code. Elle ne prouve pas l’effet réel côté serveurs WhatsApp (expulsion effective, téléchargement d’un vrai média, etc.) : cela demande une session connectée et un vrai contenu.\n\n';
  md += '## Détail par commande\n\n';
  md += '| Statut | Commande | Alias | Fichier | Catégorie | Permissions | Dépendances | Actions observées | Action attendue | Résultat sans args | Résultat mention | FR/EN |\n';
  md += '|---|---|---|---|---|---|---|---|---|---|---|---|\n';
  for (const r of results) {
    const e1 = r.exec ? (r.exec.sansArgs.timeout ? '⏳ délai' : r.exec.sansArgs.ok ? '✅ ' + r.exec.sansArgs.sent + ' appel(s)' : '❌ ' + esc(r.exec.sansArgs.error)) : '—';
    const e2 = r.exec ? (r.exec.mention.timeout ? '⏳ délai' : r.exec.mention.ok ? '✅ ' + r.exec.mention.sent + ' appel(s)' : '❌ ' + esc(r.exec.mention.error)) : '—';
    const acts = r.exec ? [r.exec.sansArgs.calls, r.exec.mention.calls].filter(Boolean).join(' / ') || 'aucune' : '—';
    const exp = r.expectation ? (r.expectation.ok ? '✔ ' + r.expectation.expected : '✘ attendu ' + r.expectation.expected + ' (vu : ' + (r.expectation.observed.join(', ') || 'rien') + ')') : '';
    md += '| ' + statusOf(r) + ' | .' + esc(r.name) + ' | ' + esc(r.aliases.join(', ')) + ' | ' + esc(r.file) + ' | ' + esc(r.category) + ' | ' + esc(r.permissions) + ' | ' + esc(r.deps) + ' | ' + esc(acts) + ' | ' + esc(exp) + ' | ' + esc(e1) + ' | ' + esc(e2) + ' | ' + esc(r.i18n) + ' |\n';
  }
  md += '\n## Échecs de chargement détaillés\n\n';
  const lf = results.filter(r => r.loadError);
  md += lf.length ? lf.map(r => '- `' + r.file + '` — ' + esc(r.loadError)).join('\n') + '\n' : 'Aucun.\n';
  md += '\n## Exceptions d’exécution (2 scénarios)\n\n';
  const ef = results.filter(r => r.exec && !r.exec.sansArgs.ok && !r.exec.mention.ok && !r.exec.sansArgs.timeout);
  md += ef.length ? ef.map(r => '- .' + r.name + ' (`' + r.file + '`) — ' + esc(r.exec.sansArgs.error || r.exec.mention.error)).join('\n') + '\n' : 'Aucune.\n';
  fs.writeFileSync(path.join(ROOT, 'COMMANDS_AUDIT_REPORT.md'), md);
  console.log('[audit] termine:', JSON.stringify(stats));
  console.log('[audit] rapport: COMMANDS_AUDIT_REPORT.md');
  process.exit(0);
}

main().catch((e) => { console.error('[audit] erreur fatale:', e); process.exit(1); });
