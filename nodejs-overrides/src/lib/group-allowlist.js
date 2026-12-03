'use strict';
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');

const FILE = path.join(paths.database, 'group-allowlist.json');

function empty() { return { groups: {}, access: {}, moduleAccess: {} }; }

function load() {
  try {
    if (fs.existsSync(FILE)) {
      const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
      if (data && typeof data === 'object') {
        data.groups = data.groups && typeof data.groups === 'object' ? data.groups : {};
        data.access = data.access && typeof data.access === 'object' ? data.access : {};
        data.moduleAccess = data.moduleAccess && typeof data.moduleAccess === 'object' ? data.moduleAccess : {};
        return data;
      }
    }
  } catch (e) {
    console.error('[group-allowlist] load error:', e && e.message);
  }
  return empty();
}

let store = load();
let saveTimer = null;

function saveNow() {
  try {
    fs.mkdirSync(paths.database, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (e) {
    console.error('[group-allowlist] save error:', e && e.message);
  }
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 150);
}

function key(sessionId) {
  return String(sessionId || '').replace(/\D/g, '') || String(sessionId || '').trim();
}

function ensureSession(sessionId) {
  const sid = key(sessionId);
  if (!sid) return null;
  if (!store.groups[sid]) store.groups[sid] = {};
  if (!store.access[sid]) store.access[sid] = {};
  if (!store.moduleAccess[sid]) store.moduleAccess[sid] = {};
  return sid;
}

function normalizeGroup(g, jid) {
  return {
    jid: String(jid || g.jid || '').trim(),
    subject: String(g.subject || g.name || 'Groupe sans nom'),
    participantCount: Number(g.participantCount || (g.participants ? g.participants.length : 0) || 0),
    lastSyncedAt: Date.now()
  };
}

async function syncSessionGroups(sessionId, sock) {
  const sid = ensureSession(sessionId);
  if (!sid) return [];
  try {
    if (!sock || typeof sock.groupFetchAllParticipating !== 'function') {
      return Object.values(store.groups[sid] || {});
    }
    const participating = await sock.groupFetchAllParticipating();
    const next = {};
    for (const jid of Object.keys(participating || {})) {
      const g = participating[jid] || {};
      next[jid] = normalizeGroup(g, jid);
      if (store.access[sid][jid] === undefined) store.access[sid][jid] = false; // default DENY
    }
    // remove groups no longer present
    for (const oldJid of Object.keys(store.groups[sid] || {})) {
      if (!next[oldJid]) {
        delete store.access[sid][oldJid];
        for (const mod of Object.keys(store.moduleAccess[sid] || {})) {
          if (store.moduleAccess[sid][mod]) delete store.moduleAccess[sid][mod][oldJid];
        }
      }
    }
    store.groups[sid] = next;
    saveNow();
    return Object.values(next);
  } catch (e) {
    console.error('[group-allowlist] sync error:', e && e.message);
    return Object.values(store.groups[sid] || {});
  }
}

function getGroups(sessionId) {
  const sid = key(sessionId);
  if (!sid || !store.groups[sid]) return [];
  return Object.values(store.groups[sid]).map(g => ({
    ...g,
    enabled: Boolean(store.access[sid] && store.access[sid][g.jid])
  }));
}

function isGroupAuthorized(sessionId, groupJid) {
  try {
    const sid = key(sessionId) || 'default';
    const jid = String(groupJid || '').trim();
    if (!jid) return true;

    // Si aucun réglage d'accès n'existe encore pour cette session, on autorise par défaut
    if (!store.access[sid] || Object.keys(store.access[sid]).length === 0) {
      if (store.access['default'] && Object.keys(store.access['default']).length > 0) {
        if (store.access['default'][jid] !== undefined) return store.access['default'][jid] === true;
      }
      return true; // Défaut ouvert si pas de restriction configurée
    }

    if (store.access[sid][jid] !== undefined) {
      return store.access[sid][jid] === true;
    }
    return true; // Groupe non configuré = autorisé par défaut
  } catch (e) {
    console.error('[group-allowlist] isGroupAuthorized error:', e && e.message);
    return true; // Fallback permissif
  }
}
    return false; // fail closed
  }
}

function setGroupAuthorized(sessionId, groupJid, enabled) {
  const sid = ensureSession(sessionId);
  const jid = String(groupJid || '').trim();
  if (!sid || !jid) return { ok: false, error: 'invalid' };
  store.access[sid][jid] = Boolean(enabled);
  saveNow();
  return { ok: true, sessionId: sid, groupJid: jid, enabled: Boolean(enabled) };
}

function isModuleAuthorizedForGroup(sessionId, moduleId, groupJid) {
  try {
    const sid = key(sessionId);
    const jid = String(groupJid || '').trim();
    const mod = String(moduleId || '').trim();
    if (!sid || !jid || !mod) return false;
    if (!isGroupAuthorized(sid, jid)) return false;
    const modMap = store.moduleAccess[sid] && store.moduleAccess[sid][mod];
    if (!modMap || modMap[jid] === undefined) return true; // global allowed, module not specifically restricted
    return modMap[jid] === true;
  } catch (e) {
    console.error('[group-allowlist] isModuleAuthorizedForGroup error:', e && e.message);
    return false;
  }
}

function setModuleAuthorizedForGroup(sessionId, moduleId, groupJid, enabled) {
  const sid = ensureSession(sessionId);
  const jid = String(groupJid || '').trim();
  const mod = String(moduleId || '').trim();
  if (!sid || !jid || !mod) return { ok: false, error: 'invalid' };
  if (!store.moduleAccess[sid][mod]) store.moduleAccess[sid][mod] = {};
  store.moduleAccess[sid][mod][jid] = Boolean(enabled);
  saveNow();
  return { ok: true };
}

function getModuleGroupAccess(sessionId, moduleId) {
  const sid = key(sessionId);
  const mod = String(moduleId || '').trim();
  const groups = getGroups(sid);
  return groups.filter(g => g.enabled).map(g => ({
    ...g,
    moduleEnabled: isModuleAuthorizedForGroup(sid, mod, g.jid)
  }));
}

function summary(sessionId) {
  const groups = getGroups(sessionId);
  return {
    total: groups.length,
    authorized: groups.filter(g => g.enabled).length,
    ignored: groups.filter(g => !g.enabled).length
  };
}

module.exports = {
  load, saveNow, syncSessionGroups, getGroups, isGroupAuthorized, setGroupAuthorized,
  isModuleAuthorizedForGroup, setModuleAuthorizedForGroup, getModuleGroupAccess, summary,
  _store: () => store
};
