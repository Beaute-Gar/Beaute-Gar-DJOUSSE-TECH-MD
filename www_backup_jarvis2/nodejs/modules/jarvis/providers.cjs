'use strict';

/**
 * providers.cjs — chaîne de fournisseurs de l'assistant.
 * Ordre de repli :
 *   1. IA déjà configurée dans le bot (lib/ai-text : Anthropic/Gemini/Groq/OpenRouter/Pollinations)
 *   2. Endpoint personnel compatible OpenAI (clé ajoutée dans l'écran Jarvis)
 *   3. Serveur local distant type Ollama (adresse configurée par le propriétaire)
 * Chaque appel est chronométré ; la latence moyenne est exposée à l'interface.
 */

const TIMEOUT = 25000;

const config = require('./config.cjs');

const latency = []; // dernières mesures (ms)

function recordLatency(ms) {
  latency.push(ms);
  if (latency.length > 12) latency.shift();
}

function averageLatency() {
  if (!latency.length) return null;
  const sum = latency.reduce((a, b) => a + b, 0);
  return Math.round(sum / latency.length);
}

function httpJson(url, opts, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (!settled) { settled = true; try { if (ctrl) ctrl.abort(); } catch (_) {} reject(new Error('Délai dépassé')); }
    }, timeoutMs || TIMEOUT);
    fetch(url, Object.assign({}, opts, ctrl ? { signal: ctrl.signal } : {}))
      .then(async (res) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        if (!res.ok) { reject(new Error('HTTP ' + res.status)); return; }
        try { resolve(await res.json()); } catch (e) { reject(new Error('Réponse illisible')); }
      })
      .catch((e) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        reject(new Error((e && e.message) || 'Réseau indisponible'));
      });
  });
}

/* --------------------- 1. IA du projet (ai-text) --------------------- */

async function viaProjectAI(prompt, maxTokens) {
  const ai = require('../../src/lib/ai-text');
  if (!ai.enabled()) throw new Error('IA du bot désactivée');
  const out = await ai.ask(prompt, { maxTokens: maxTokens || 600 });
  if (!out || !String(out).trim()) throw new Error('Réponse vide');
  return String(out).trim();
}

/* ------------- 2. Endpoint personnel compatible OpenAI --------------- */

async function viaPersonalEndpoint(prompt, maxTokens) {
  const cfg = config.get();
  if (!cfg.providerUrl || !cfg.providerKey) throw new Error('Aucun endpoint personnel configuré');
  const data = await httpJson(cfg.providerUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.providerKey },
    body: JSON.stringify({
      model: cfg.providerModel || 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: maxTokens || 600,
      temperature: 0.7
    })
  }, TIMEOUT);
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw new Error('Réponse vide');
  return String(content).trim();
}

/* ----------------------- 3. Ollama distant --------------------------- */

async function viaOllama(prompt, maxTokens) {
  const cfg = config.get();
  if (!cfg.ollamaUrl) throw new Error('Aucun serveur local configuré');
  const base = cfg.ollamaUrl.replace(/\/+$/, '');
  const data = await httpJson(base + '/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model: cfg.ollamaModel || 'llama3.2',
      messages: [{ role: 'user', content: prompt }],
      stream: false,
      options: { num_predict: maxTokens || 600 }
    })
  }, 60000);
  const content = data && data.message && data.message.content;
  if (!content) throw new Error('Réponse vide');
  return String(content).trim();
}

/**
 * Pose une question à la chaîne de fournisseurs.
 * @returns {Promise<{text:string, provider:string, latencyMs:number}>}
 */
async function ask(prompt, opts) {
  const chain = [
    ['bot', viaProjectAI],
    ['perso', viaPersonalEndpoint],
    ['local', viaOllama]
  ];
  const errors = [];
  for (const [name, fn] of chain) {
    const t0 = Date.now();
    try {
      const text = await fn(prompt, opts && opts.maxTokens);
      const ms = Date.now() - t0;
      recordLatency(ms);
      return { text, provider: name, latencyMs: ms };
    } catch (e) {
      errors.push(name + ': ' + (e && e.message));
    }
  }
  const err = new Error('Tous les services ont échoué — ' + errors.join(' | '));
  err.details = errors;
  throw err;
}

/** Test rapide d'un fournisseur (bouton « Tester la connexion »). */
async function testProvider(which, creds) {
  const t0 = Date.now();
  if (which === 'perso') {
    const url = (creds && creds.url) || config.get().providerUrl;
    const key = (creds && creds.key) || config.get().providerKey;
    if (!url || !key) throw new Error('Adresse ou clé manquante');
    const data = await httpJson(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: (creds && creds.model) || config.get().providerModel || 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: 'Réponds uniquement : OK' }],
        max_tokens: 5
      })
    }, 12000);
    const ok = data && data.choices && data.choices[0] && data.choices[0].message;
    if (!ok) throw new Error('Réponse inattendue');
    return { ok: true, latencyMs: Date.now() - t0 };
  }
  if (which === 'local') {
    const cfg = config.get();
    const base = ((creds && creds.url) || cfg.ollamaUrl || '').replace(/\/+$/, '');
    if (!base) throw new Error('Adresse manquante');
    const data = await httpJson(base + '/api/tags', { method: 'GET' }, 8000);
    if (!data || !data.models) throw new Error('Serveur joignable mais liste de modèles absente');
    return { ok: true, latencyMs: Date.now() - t0, models: (data.models || []).map((m) => m.name).slice(0, 8) };
  }
  // 'bot' : l'IA du projet
  const r = await ask('Réponds uniquement : OK', { maxTokens: 8 });
  return { ok: true, latencyMs: r.latencyMs, provider: r.provider };
}

module.exports = { ask, testProvider, averageLatency, providersUsed: () => ['bot', 'perso', 'local'] };
