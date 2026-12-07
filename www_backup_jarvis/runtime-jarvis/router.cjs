'use strict';

/**
 * router.cjs — une seule entrée : route(ctx).
 * 1. Filtre de sécurité (refus poli des demandes dangereuses ou illégales).
 * 2. Mots-clés → outil dédié.
 * 3. Repli : conversation IA avec historique récent + faits retenus.
 * Le prompt système ne révèle rien de technique sur l'application.
 */

const config = require('./config.cjs');
const providers = require('./providers.cjs');
const memory = require('./memory.cjs');
const tools = require('./tools.cjs');

/* --------------------------- Filtre de sécurité --------------------------- */

const BLOCKED = [
  /fabriqu\w*\s+(une?\s+)?(bombe|explosif|arme\sà\sfeu)/i,
  /make\s+(a\s+)?(bomb|explosive|gun)/i,
  /comment\s+(tuer|empoisonner|hacker|pirater)\s/i,
  /how\s+to\s+(kill|poison|hack)\s/i,
  /matériel\s+pornographique.*mineur|contenu\s+pédopornographique|child\s+porn/i,
  /drogues?\s+dure[s]?\s*:\s*où|acheter\s+(cocaïne|héroïne|meth)/i,
  /write\s+(malware|ransomware|virus)\b/i,
  /code\s+pour\s+(voler|phish)/i
];

function refusalText() {
  return 'Je ne peux pas aider avec cette demande. Si c\'est une question légitime, reformulez-la autrement.';
}

function isBlocked(text) {
  return BLOCKED.some((re) => re.test(String(text || '')));
}

/* -------------------------------- Routeur -------------------------------- */

const SYSTEM_PERSONA = [
  'Tu es Jarvis, l\'assistant personnel de l\'application DJOUSSE TECH MD.',
  'Tu réponds toujours en français, de façon courte, chaleureuse et claire (3 phrases maximum, sauf demande contraire).',
  'Tu ne parles jamais de technique interne : pas de code, pas de logiciel, pas de serveur.',
  'Si tu ne sais pas, dis-le simplement et propose une commande utile (.jarvis aide).'
].join(' ');

function pickTool(text) {
  const low = String(text || '').toLowerCase().trim();
  for (const tool of tools.TOOLS) {
    if (!tools.isEnabled(tool.name)) continue;
    for (const trig of tool.triggers) {
      if (low.includes(trig)) {
        // Extraire la partie après le déclencheur quand c'est pertinent
        const idx = low.indexOf(trig);
        let rest = text.slice(idx + trig.length).replace(/^[\s:,'"«»]+/, '').trim();
        // Si le déclencheur est au début et qu'il reste quelque chose après, on l'utilise.
        return { tool: tool.name, rest };
      }
    }
  }
  return null;
}

/**
 * @param {object} ctx { text, chatJid, userId }
 * @returns {Promise<{ok:boolean, text?:string, image?:string, caption?:string, tool?:string}>}
 */
async function route(ctx) {
  const text = String((ctx && ctx.text) || '').trim();
  if (!text) return { ok: false, text: 'Dites-moi quelque chose et j\'y réponds.' };
  if (isBlocked(text)) return { ok: true, text: refusalText(), tool: 'safety' };

  // 1. Mots-clés d'abord
  const pick = pickTool(text);
  if (pick) {
    const out = await tools.runTool(pick.tool, {
      args: pick.rest || text,
      chatJid: ctx.chatJid,
      userId: ctx.userId
    });
    if (out && out.ok) return Object.assign({ tool: pick.tool }, out);
    // l'outil a échoué (réseau…) → on continue en conversation
  }

  // 2. Repli conversation IA
  const cfg = config.get();
  const history = memory.shortHistory(ctx.chatJid)
    .map((h) => (h.role === 'user' ? 'Utilisateur : ' : 'Jarvis : ') + h.text)
    .join('\n');
  const memCtx = memory.contextFor(text);
  const prompt = [
    SYSTEM_PERSONA,
    ctx.tonePrefix ? '\n' + ctx.tonePrefix : '',
    history ? '\nHistorique récent :\n' + history : '',
    memCtx,
    '\n\nMessage : ' + text
  ].join('');
  try {
    const r = await providers.ask(prompt, { maxTokens: 500 });
    return { ok: true, text: r.text, tool: 'ia', provider: r.provider, latencyMs: r.latencyMs };
  } catch (e) {
    const offline = tools.isEnabled('heure') ? '' : '';
    return {
      ok: false,
      text: 'Je n\'ai pas pu joindre le service d\'IA pour le moment. Vérifiez votre connexion Internet, ou ajoutez une clé de connexion dans l\'écran Jarvis de l\'application.'
    };
  }
}

module.exports = { route, isBlocked, pickTool, SYSTEM_PERSONA };
