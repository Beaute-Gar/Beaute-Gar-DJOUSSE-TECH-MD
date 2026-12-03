'use strict';
const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');

const REGISTRY_FILE = path.join(paths.storage, 'group_allowlist.json');

function loadStore() {
  try {
    if (fs.existsSync(REGISTRY_FILE)) {
      return JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('[GroupAllowlist] Erreur chargement store:', e.message);
  }
  return { groups: {}, access: {}, moduleAccess: {} };
}

function saveStore(store) {
  try {
    if (!fs.existsSync(paths.storage)) {
      fs.mkdirSync(paths.storage, { recursive: true });
    }
    fs.writeFileSync(REGISTRY_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (e) {
    console.error('[GroupAllowlist] Erreur sauvegarde store:', e.message);
  }
}

const store = loadStore();

/**
 * Récupère les groupes enregistrés pour une session
 */
function getGroups(sessionId) {
  if (!store.groups[sessionId]) store.groups[sessionId] = [];
  return store.groups[sessionId];
}

/**
 * Met à jour la liste des groupes participants depuis Baileys
 */
async function syncSessionGroups(sessionId, sock) {
  if (!sock || typeof sock.groupFetchAllParticipating !== 'function') return [];
  try {
    const participating = await sock.groupFetchAllParticipating();
    const list = [];
    if (!store.groups[sessionId]) store.groups[sessionId] = [];
    if (!store.access[sessionId]) store.access[sessionId] = {};

    const existingGroups = new Map(store.groups[sessionId].map(g => [g.jid, g]));

    for (const jid in participating) {
      const g = participating[jid];
      const name = g.subject || 'Groupe sans nom';
      const participantsCount = g.participants ? g.participants.length : 0;

      const groupData = {
        jid: jid,
        subject: name,
        participantCount: participantsCount,
        lastSyncedAt: Date.now()
      };
      list.push(groupData);

      // Par défaut, un nouveau groupe est NON autorisé (false)
      if (store.access[sessionId][jid] === undefined) {
        store.access[sessionId][jid] = false;
      }
    }

    store.groups[sessionId] = list;
    saveStore(store);
    return list;
  } catch (e) {
    console.error(`[GroupAllowlist] syncSessionGroups error session=${sessionId}:`, e.message);
    return store.groups[sessionId] || [];
  }
}

/**
 * Vérifie si un groupe est autorisé globalement pour une session
 * RÈGLE FONDAMENTALE : Par défaut, un groupe non sélectionné est INTERDIT (false).
 */
function isGroupAuthorized(sessionId, groupJid) {
  if (!sessionId || !groupJid) return false;
  if (!store.access[sessionId]) return false;
  return Boolean(store.access[sessionId][groupJid]);
}

/**
 * Définit l'autorisation d'un groupe
 */
function setGroupAuthorized(sessionId, groupJid, enabled) {
  if (!sessionId || !groupJid) return;
  if (!store.access[sessionId]) store.access[sessionId] = {};
  store.access[sessionId][groupJid] = Boolean(enabled);
  saveStore(store);
}

/**
 * Vérifie si un module est autorisé pour un groupe spécifique
 */
function isModuleAuthorizedForGroup(sessionId, moduleId, groupJid) {
  if (!isGroupAuthorized(sessionId, groupJid)) return false; // Le groupe doit être autorisé globalement
  if (!store.moduleAccess[sessionId]) return true; // Par défaut si non configuré par module, actif si globalement autorisé
  if (!store.moduleAccess[sessionId][moduleId]) return true;
  return Boolean(store.moduleAccess[sessionId][moduleId][groupJid]);
}

function setModuleAuthorizedForGroup(sessionId, moduleId, groupJid, enabled) {
  if (!sessionId || !moduleId || !groupJid) return;
  if (!store.moduleAccess[sessionId]) store.moduleAccess[sessionId] = {};
  if (!store.moduleAccess[sessionId][moduleId]) store.moduleAccess[sessionId][moduleId] = {};
  store.moduleAccess[sessionId][moduleId][groupJid] = Boolean(enabled);
  saveStore(store);
}

module.exports = {
  getGroups,
  syncSessionGroups,
  isGroupAuthorized,
  setGroupAuthorized,
  isModuleAuthorizedForGroup,
  setModuleAuthorizedForGroup
};
