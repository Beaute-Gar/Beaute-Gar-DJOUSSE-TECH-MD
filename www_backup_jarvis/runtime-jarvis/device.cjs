'use strict';

/**
 * device.cjs — outils « sur le téléphone » de Jarvis.
 *
 * Jarvis ne contrôle PAS le téléphone en autonomie. Chaque outil crée une
 * DEMANDE d'action qui attend une confirmation explicite du propriétaire sur
 * l'écran de l'application (carte « Oui / Non », expiration 30 s).
 * L'exécution réelle est faite par le plugin natif de l'application,
 * appelé par l'interface après confirmation.
 *
 * Depuis WhatsApp : seul le numéro du propriétaire peut demander une action,
 * et l'action reste soumise à la même confirmation sur le téléphone.
 */

const config = require('./config.cjs');

let emitPending = null; // fn(pendingAction) — branché par main.cjs vers l'interface
let ownerId = '';       // numéro du propriétaire (JID), branché par main.cjs

/** Registre des actions appareil (miroir côté natif). */
const ACTIONS = [
  { name: 'lampe',      label: 'Lampe torche',        risk: 'sûr',      confirm: false },
  { name: 'minuteur',   label: 'Minuteur',            risk: 'sûr',      confirm: false },
  { name: 'alarme',     label: 'Alarme',              risk: 'sûr',      confirm: false },
  { name: 'ouvrir_app', label: 'Ouvrir une application', risk: 'sûr',   confirm: false },
  { name: 'site',       label: 'Ouvrir un site',      risk: 'sûr',      confirm: false },
  { name: 'itineraire', label: 'Itinéraire',          risk: 'sûr',      confirm: false },
  { name: 'camera',     label: 'Ouvrir la caméra',    risk: 'sûr',      confirm: false },
  { name: 'partager',   label: 'Partager du texte',   risk: 'sûr',      confirm: false },
  { name: 'volume',     label: 'Volume',              risk: 'sûr',      confirm: false },
  { name: 'wifi',       label: 'Réglages Wi-Fi',      risk: 'sûr',      confirm: false },
  { name: 'bluetooth',  label: 'Réglages Bluetooth',  risk: 'sûr',      confirm: false },
  { name: 'appeler',    label: 'Appeler',             risk: 'sensible', confirm: true },
  { name: 'sms',        label: 'Préparer un message', risk: 'sensible', confirm: true },
  { name: 'email',      label: 'Préparer un e-mail',  risk: 'sensible', confirm: true },
  { name: 'contact',    label: 'Chercher un contact', risk: 'sûr',      confirm: false },
  { name: 'luminosite', label: 'Luminosité',          risk: 'sûr',      confirm: false },
  { name: 'dnd',        label: 'Ne pas déranger',     risk: 'sûr',      confirm: false },
  { name: 'agenda',     label: 'Ajouter un rendez-vous', risk: 'sensible', confirm: true }
];

const TRIGGERS = {
  lampe:      ['allume la lampe', 'lampe torche', 'torche', 'flash'],
  minuteur:   ['minuteur', 'timer', 'minuteur de'],
  alarme:     ['alarme', 'réveille-moi', 'reveille-moi'],
  ouvrir_app: ['ouvre', 'lance l\'application', 'ouvrir l\'application'],
  site:       ['ouvre le site', 'va sur le site', 'ouvre le lien'],
  itineraire: ['itinéraire', 'itineraire', 'm\'amener à', 'route vers'],
  camera:     ['ouvre la caméra', 'camera', 'prends une photo'],
  partager:   ['partage'],
  volume:     ['monte le volume', 'baisse le volume', 'volume'],
  wifi:       ['réglages wi-fi', 'paramètres wi-fi', 'wifi'],
  bluetooth:  ['réglages bluetooth', 'paramètres bluetooth', 'bluetooth'],
  luminosite: ['luminosité', 'luminosite', 'écran plus', 'baisse la luminosité', 'monte la luminosité'],
  dnd:        ['ne pas déranger', 'mode silencieux', 'ne pas deranger'],
  appeler:    ['appelle', 'appeler', 'appel '],
  sms:        ['envoie un message à', 'prépare un message à', 'sms à'],
  email:      ['e-mail à', 'email à', 'mail à'],
  contact:    ['contact', 'numéro de'],
  agenda:     ['rendez-vous', 'ajoute à l\'agenda', 'agenda']
};

function setEmitter(fn) { emitPending = fn; }
function setOwner(jid) { ownerId = String(jid || ''); }

function isOwner(jid) {
  if (!ownerId) return false;
  const a = String(jid || '').split('@')[0].split(':')[0];
  const b = ownerId.split('@')[0].split(':')[0];
  return Boolean(a) && a === b;
}

function findAction(name) { return ACTIONS.find((a) => a.name === name) || null; }

/** Liste publique pour l'interface (avec réglage par action). */
function listPublic() {
  const cfg = config.get();
  const ask = cfg.deviceAsk || {};
  return ACTIONS.map((a) => ({
    name: a.name,
    label: a.label,
    risk: a.risk,
    confirm: a.confirm,
    level: a.confirm ? 'always' : (ask[a.name] === 'auto' ? 'auto' : 'always'),
    enabled: cfg.deviceActions !== false
  }));
}

/**
 * Demande une action. Crée une demande en attente (jamais d'exécution
 * directe depuis le runtime). Retourne le texte à dire à l'utilisateur.
 */
function request(name, params, ctx) {
  const action = findAction(name);
  if (!action) return { ok: false, text: 'Je ne connais pas cette action sur le téléphone.' };
  if (config.get().deviceActions === false) {
    return { ok: false, text: 'Les actions sur le téléphone sont désactivées. Activez-les dans l\'écran Jarvis.' };
  }
  if (ctx && ctx.source === 'whatsapp' && ctx.userId && !isOwner(ctx.userId)) {
    // Un message reçu est une donnée, jamais un ordre : hors propriétaire, rien.
    return { ok: false, silent: true };
  }
  const pending = {
    id: 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
    action: name,
    label: action.label,
    params: params || {},
    risk: action.risk,
    confirm: action.confirm || (config.get().deviceAsk || {})[name] !== 'auto',
    source: (ctx && ctx.source) || 'test',
    at: Date.now(),
    expiresAt: Date.now() + 30 * 1000
  };
  if (emitPending) { try { emitPending(pending); } catch (e) {} }
  return {
    ok: true,
    pending: true,
    tool: 'device',
    text: pending.confirm
      ? 'Je prépare : ' + action.label + '. Confirmez sur l\'écran du téléphone dans les 30 secondes.'
      : action.label + ' : confirmez sur l\'écran du téléphone (30 s).'
  };
}

/** Détection d'intention depuis une phrase (retourne {tool, rest}). */
function pickDeviceTool(text) {
  if (config.get().deviceActions === false) return null;
  const low = String(text || '').toLowerCase();
  for (const [name, trigs] of Object.entries(TRIGGERS)) {
    for (const t of trigs) {
      if (low.includes(t)) {
        const idx = low.indexOf(t);
        return { tool: name, rest: text.slice(idx + t.length).replace(/^[\s:,'«»]+/, '').trim() };
      }
    }
  }
  return null;
}

/** Paramètres extraits d'une phrase, par action. */
function extractParams(name, rest, text) {
  const r = String(rest || '').trim();
  const t = String(text || '');
  switch (name) {
    case 'minuteur': {
      const m = t.match(/(\d+)\s*(min|minute|minutes|m)\b/i) || t.match(/(\d+)\s*(h|heure|heures)\b/i);
      const secs = m ? (/h/i.test(m[2]) ? Number(m[1]) * 3600 : Number(m[1]) * 60) : 300;
      return { seconds: secs };
    }
    case 'alarme': {
      const m = t.match(/(\d{1,2})\s*[:h]\s*(\d{2})?/);
      return { hour: m ? Number(m[1]) : 7, minute: m && m[2] ? Number(m[2]) : 0 };
    }
    case 'ouvrir_app': return { app: r || '' };
    case 'site': return { url: (t.match(/https?:\/\/\S+/) || [''])[0] };
    case 'itineraire': return { destination: r || '' };
    case 'partager': return { text: rest || text };
    case 'volume': return { direction: /baisse/i.test(t) ? 'down' : 'up' };
    case 'luminosite': return { direction: /baisse/i.test(t) ? 'down' : 'up' };
    case 'appeler': case 'sms': case 'email': case 'contact':
      return { who: r.replace(/^(à|au|aux)\s+/i, '').trim() };
    case 'agenda': return { title: r || 'Rendez-vous', when: (t.match(/(\d{1,2})\s*[:h]\s*(\d{2})?/) || [])[0] || '' };
    default: return {};
  }
}

module.exports = { ACTIONS, listPublic, request, pickDeviceTool, extractParams, setEmitter, setOwner, isOwner, findAction };
