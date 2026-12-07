'use strict';

/**
 * voice.cjs — transcription des messages vocaux.
 * Utilise un service de transcription distant (compatible Whisper) si une clé
 * est disponible : la clé personnelle de l'écran Jarvis (endpoint compatible
 * OpenAI) ou la clé du bot (GROQ_API_KEY). Sans clé : message clair, pas d'erreur brute.
 * La réponse vocale sortante (texte vers voix) n'est pas incluse : aucun
 * service de voix fiable n'est embarqué, et ce point est documenté.
 */

const config = require('./config.cjs');

const TIMEOUT = 30000;

/** Transcrit un buffer audio (ogg/opus WhatsApp) en texte français. */
async function transcribe(buffer, mime) {
  if (!buffer || !buffer.length) return { ok: false, text: 'Je n\'ai rien entendu dans ce message vocal.' };
  const cfg = config.get();
  const key = cfg.providerKey || process.env.GROQ_API_KEY || '';
  if (!key) {
    return {
      ok: false,
      text: 'La transcription des messages vocaux a besoin d\'un service configuré. Ajoutez une clé de connexion dans l\'écran Jarvis, section Fournisseurs.'
    };
  }
  const base = cfg.providerKey
    ? String(cfg.providerUrl || '').replace(/\/chat\/completions$/, '')
    : 'https://api.groq.com/openai/v1';
  if (!base) return { ok: false, text: 'Service de voix non configuré.' };

  try {
    const fd = new FormData();
    fd.append('file', new Blob([buffer], { type: mime || 'audio/ogg' }), 'audio.ogg');
    fd.append('model', 'whisper-large-v3');
    fd.append('language', 'fr');
    fd.append('response_format', 'json');
    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = setTimeout(() => { try { if (ctrl) ctrl.abort(); } catch (_) {} }, TIMEOUT);
    let res;
    try {
      res = await fetch(base + '/audio/transcriptions', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + key },
        body: fd,
        signal: ctrl ? ctrl.signal : undefined
      });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) return { ok: false, text: 'Je n\'ai pas pu transcrire ce message vocal pour le moment. Réessayez plus tard.' };
    const data = await res.json();
    const text = String((data && data.text) || '').trim();
    if (!text) return { ok: false, text: 'Je n\'ai pas réussi à comprendre ce message vocal.' };
    return { ok: true, text };
  } catch (e) {
    return { ok: false, text: 'Je n\'ai pas pu transcrire ce message vocal. Vérifiez votre connexion et réessayez.' };
  }
}

module.exports = { transcribe };
