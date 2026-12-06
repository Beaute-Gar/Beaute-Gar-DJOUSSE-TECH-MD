'use strict';
/* Pont entre le bot (Baileys) et l'interface : jumelage, statut, sessions.
   v4 : plusieurs sessions simultanées. Chaque socket garde son propre état ;
   l'interface reçoit la liste complète via `bot:sessions`. Le jumelage d'un
   nouveau numéro n'interrompt plus les sessions déjà connectées. */
let channel = null;
const sessions = new Map();          // clé = numéro (chiffres) -> état de la session
const attachedSocks = new WeakSet(); // évite les écouteurs en double sur un même socket
let currentKey = null;
const control = { busy: false };

// Vue d'ensemble conservée pour compatibilité avec main.cjs et l'UI existante.
const state = {
  status: 'idle', sock: null, number: null, qrSeen: false, socketOpen: false,
  connection: null, lastCode: null, extra: {}, busy: false
};

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function digits(value) { return String(value == null ? '' : value).replace(/\D/g, ''); }
// Baileys renvoie "13679903363:46@s.whatsapp.net" : on ignore la partie après ':'.
function phoneOfSock(sock) { return digits(String((sock && sock.user && sock.user.id) || '').split(':')[0]); }
function setBusy(value) { control.busy = !!value; state.busy = control.busy; }

function init(ch) { channel = ch; console.log('[mobile] runtime.init (multisessions) : channel=' + (channel ? 'ok' : 'ABSENT')); }

function emit(ev, payload) {
  try {
    if (channel) channel.send(ev, payload);
    else console.error('[mobile] emit(' + ev + ') sans channel');
  } catch (e) { console.error('[mobile] emit(' + ev + ') erreur : ' + e.message); }
}

function currentEntry() { return currentKey ? sessions.get(currentKey) : null; }

function emitStatus() {
  const e = currentEntry();
  const base = e
    ? { state: e.status, number: e.number, connection: e.connection }
    : { state: state.status, number: state.number, connection: state.connection };
  const extra = e ? (e.extra || {}) : (state.extra || {});
  emit('bot:status', Object.assign(base, extra, { total: sessions.size, uptimeMs: process.uptime() * 1000 }));
}

function emitSessions() {
  const list = [];
  for (const entry of sessions.values()) {
    list.push({
      key: entry.key,
      number: entry.number || entry.key,
      status: entry.status,
      connection: entry.connection,
      registered: isRegistered(entry.sock)
    });
  }
  emit('bot:sessions', { sessions: list, total: list.length });
}

function setStatus(status, extra) {
  if (sessions.size) {
    const entry = currentEntry() || sessions.values().next().value;
    entry.status = status;
    entry.extra = extra || {};
    state.status = status;
    state.number = entry.number || state.number;
    state.connection = entry.connection;
  } else {
    state.status = status;
    state.extra = extra || {};
  }
  emitStatus();
  emitSessions();
}

function getStatus() { const e = currentEntry(); return e ? e.status : state.status; }
function ownerNumber() { const e = currentEntry(); return e ? e.number : state.number; }
function sessionCount() { return sessions.size; }
function getSessions() { return Array.from(sessions.values()); }
function snapshot() {
  const e = currentEntry() || state;
  return {
    status: e.status, number: e.number, connection: e.connection,
    qrSeen: e.qrSeen, socketOpen: e.socketOpen, busy: control.busy,
    total: sessions.size
  };
}

function isRegistered(sock) {
  return !!(sock && sock.authState && sock.authState.creds && sock.authState.creds.registered);
}

function handleUpdate(entry, sock, update) {
  // Un socket remplacé (reconnexion) ne doit plus modifier la session courante.
  if (entry.sock !== sock) return;
  const u = update || {};
  console.log('[mobile] [' + entry.key + '] connection.update : ' + JSON.stringify({
    connection: u.connection,
    hasQr: !!u.qr,
    isNewLogin: !!u.isNewLogin,
    keys: Object.keys(u),
    error: u.lastDisconnect && u.lastDisconnect.error && (u.lastDisconnect.error.message || String(u.lastDisconnect.error))
  }));

  if (u.qr) {
    entry.qrSeen = true;
    entry.lastQr = String(u.qr);
    console.log('[mobile] [' + entry.key + '] QR recu');
    emit('pair:qr', { number: entry.number || entry.key, qr: String(u.qr) });
  }
  if (u.connection) {
    entry.connection = u.connection;
    if (u.connection === 'connecting' || u.connection === 'open') entry.socketOpen = true;
  }

  if (u.connection === 'connecting') {
    if (isRegistered(sock)) { entry.status = 'connecting'; currentKey = entry.key; }
  } else if (u.connection === 'open') {
    entry.socketOpen = true;
    entry.qrSeen = true;
    entry.number = phoneOfSock(sock) || entry.number;
    entry.status = 'connected';
    currentKey = entry.key;
    console.log('[mobile] CONNECTE : +' + (entry.number || '?') + ' (session ' + entry.key + ', total=' + sessions.size + ')');
  } else if (u.connection === 'close') {
    entry.socketOpen = false;
    entry.qrSeen = false;
    entry.connection = 'close';
    const err = u.lastDisconnect && u.lastDisconnect.error;
    const code = err && err.output && err.output.statusCode;
    console.log('[mobile] [' + entry.key + '] connexion fermee, code=' + code + ' message=' + ((err && err.message) || 'aucun'));
    if (code === 401 && !isRegistered(sock)) entry.status = 'logged_out';
    else if (isRegistered(sock)) entry.status = 'disconnected';
    else entry.status = 'needs_pairing';
  }

  state.status = entry.status;
  state.number = entry.number || state.number;
  state.connection = entry.connection;
  state.qrSeen = entry.qrSeen;
  state.socketOpen = entry.socketOpen;
  state.sock = entry.sock;
  emitSessions();
  emitStatus();
}

/** Attache un socket à sa session. `sessionName` est le numero (ou le nom du dossier). */
function attach(sock, sessionName) {
  if (!sock) { console.error('[mobile] attach(sock) : socket nul'); return; }
  const key = digits(sessionName) || phoneOfSock(sock) || ('session-' + (sessions.size + 1));
  const registered = isRegistered(sock);
  let entry = sessions.get(key);
  if (!entry) {
    entry = {
      key: key,
      sock: null,
      number: digits(sessionName) || null,
      status: registered ? 'connecting' : 'starting',
      connection: null,
      qrSeen: false,
      socketOpen: false,
      lastCode: null,
      extra: {}
    };
    sessions.set(key, entry);
  } else if (entry.sock && entry.sock !== sock) {
    try { if (typeof entry.sock.end === 'function') entry.sock.end(undefined); } catch (_) {}
  }

  entry.sock = sock;
  entry.qrSeen = false;
  entry.socketOpen = false;
  entry.connection = null;
  if (registered) entry.status = 'connecting';
  currentKey = key;
  state.sock = sock;
  state.number = entry.number || state.number;
  state.status = entry.status;

  if (!attachedSocks.has(sock)) {
    attachedSocks.add(sock);
    try {
      sock.ev.on('connection.update', function (u) { handleUpdate(entry, sock, u); });
    } catch (e) {
      console.error('[mobile] attach(' + key + ') :', (e && e.stack) || e);
    }
    try {
      if (typeof globalThis.__DJOUSSE_ON_SOCK__ === 'function') globalThis.__DJOUSSE_ON_SOCK__(sock, key);
    } catch (e) {
      console.error('[mobile] hook socket :', e && e.message);
    }
  }

  console.log('[mobile] socket attache (session=' + key + ', enregistre=' + isRegistered(sock) + ', sessions=' + sessions.size + ')');
  emitSessions();
  emitStatus();
}

async function waitSocket(ms, entry) {
  // Baileys emet `connection: connecting` avant l'ouverture réelle du WebSocket.
  // On attend donc ws.isOpen (ou un QR), proprement à cette session-ci.
  const sock = entry && entry.sock;
  const isOpen = function () {
    return !!(sock && sock.ws && typeof sock.ws.isOpen === 'boolean' && sock.ws.isOpen);
  };
  const started = Date.now();
  while (!isOpen() && !(entry && entry.qrSeen) && Date.now() - started < ms) await sleep(250);
  console.log('[mobile] waitSocket [' + (entry ? entry.key : '-') + '] : ws.isOpen=' + isOpen() + ' qrSeen=' + !!(entry && entry.qrSeen));
  return isOpen() || !!(entry && entry.qrSeen);
}

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise(function (_, reject) {
      setTimeout(function () {
        reject(new Error('Delai depasse (' + Math.round(ms / 1000) + ' s' + (label ? ' : ' + label : '') + '). Verifie ta connexion Internet.'));
      }, ms);
    })
  ]);
}

async function requestPairing(number) {
  const n = digits(number);
  console.log('[mobile] demande de code pour +' + (n || '(vide)') + ' ; sessions=' + sessions.size);
  if (n.length < 8 || n.length > 15) {
    emit('pair:error', { message: 'Numero invalide (8 a 15 chiffres, avec indicatif).' });
    return;
  }
  if (control.busy) {
    emit('pair:error', { message: 'Une demande est deja en cours, patiente quelques secondes.' });
    return;
  }
  setBusy(true);
  try {
    state.number = n;
    state.status = 'waiting_socket';
    emitStatus();

    const starter = globalThis.__DJOUSSE_START_SESSION__;
    if (typeof starter !== 'function') {
      console.log('[mobile] bot pas encore charge : attente de __DJOUSSE_START_SESSION__ (max 45 s)...');
      const started = Date.now();
      while (typeof globalThis.__DJOUSSE_START_SESSION__ !== 'function' && Date.now() - started < 45000) await sleep(500);
      if (typeof globalThis.__DJOUSSE_START_SESSION__ !== 'function') {
        console.error('[mobile] __DJOUSSE_START_SESSION__ absent apres 45 s : index.js a plante au chargement.');
        setStatus('crashed', { message: 'Moteur du bot non charge' });
        emit('pair:error', { message: 'Le moteur du bot ne s\'est pas charge (delai 45 s). Ouvre le Journal.' });
        const pending = sessions.get(n);
        if (pending && !pending.sock) removeSession(n);
        return;
      }
    }

    console.log('[mobile] creation du socket WhatsApp pour +' + n + '...');
    let sock = await withTimeout(globalThis.__DJOUSSE_START_SESSION__(n), 60000, 'creation du socket');
    if (!sock) {
      emit('pair:error', { message: 'Impossible de creer la connexion WhatsApp.', number: n });
      const pending = sessions.get(n);
      if (pending && !pending.sock) removeSession(n);
      return;
    }
    attach(sock, n);
    let entry = sessions.get(n);

    if (isRegistered(entry.sock)) {
      const msg = 'Ce numero a deja une session liee sur ce telephone. Supprime cette session avant d en lier une autre.';
      emit('pair:error', { message: msg, number: n });
      return;
    }

    let lastErr = null;
    for (let i = 1; i <= 3; i++) {
      let current = entry.sock;
      if (!current) {
        lastErr = new Error('Le socket a ete perdu avant l\'essai ' + i + '.');
        console.error('[mobile] ' + lastErr.message);
        break;
      }
      if (current.ws && !current.ws.isOpen) {
        console.log('[mobile] [' + n + '] websocket ferme avant l essai ' + i + ' : recreation du socket...');
        try { if (typeof current.end === 'function') current.end(undefined); } catch (_) {}
        current = await withTimeout(globalThis.__DJOUSSE_START_SESSION__(n), 60000, 'recreation du socket');
        if (!current) { lastErr = new Error('Socket non recréé.'); break; }
        attach(current, n);
        entry = sessions.get(n);
      }

      const ready = await waitSocket(i === 1 ? 30000 : 15000, entry);
      console.log('[mobile] [' + n + '] essai ' + i + '/3 : socket pret=' + ready);
      try {
        if (!entry.sock || !entry.sock.ws || !entry.sock.ws.isOpen) throw new Error('WebSocket non ouvert');
        if (typeof entry.sock.waitForSocketOpen === 'function') {
          await withTimeout(entry.sock.waitForSocketOpen(), 20000, 'ouverture WebSocket');
        }
        console.log('[mobile] appel requestPairingCode(+' + n + ')...');
        const code = await withTimeout(entry.sock.requestPairingCode(n), 30000, 'requestPairingCode');
        if (!code) throw new Error('requestPairingCode a renvoye un code vide');
        entry.lastCode = String(code);
        entry.status = 'awaiting_link';
        currentKey = entry.key;
        const pretty = (String(code).match(/.{1,4}/g) || [String(code)]).join('-');
        emit('pair:code', { code: pretty, number: n });
        console.log('[mobile] pair:code envoye pour +' + n + ' (code masque dans les logs)');
        emitSessions();
        emitStatus();
        return;
      } catch (e) {
        lastErr = e;
        console.error('[mobile] [' + n + '] requestPairingCode essai ' + i + ' echoue : ' + ((e && e.message) || e));
        if (e && e.stack) console.error(e.stack);
        await sleep(3000);
      }
    }
    entry.status = 'needs_pairing';
    currentKey = entry.key;
    emit('pair:error', { message: (lastErr && lastErr.message) || 'Echec de generation du code.', number: n });
    emitSessions();
    emitStatus();
  } catch (e) {
    console.error('[mobile] requestPairing:', (e && e.stack) || e);
    setStatus('needs_pairing');
    emit('pair:error', { message: 'Erreur : ' + ((e && e.message) || e) });
  } finally {
    setBusy(false);
    console.log('[mobile] requestPairing termine ; etat=' + JSON.stringify(snapshot()));
  }
}

/** Supprime une session de la mémoire du runtime (le fichier est supprimé par main.cjs). */
function removeSession(value) {
  const key = digits(value);
  const entry = sessions.get(key);
  if (!entry) return false;
  try { if (entry.sock && typeof entry.sock.end === 'function') entry.sock.end(undefined); } catch (_) {}
  sessions.delete(key);
  if (currentKey === key) currentKey = sessions.size ? sessions.keys().next().value : null;
  const next = currentEntry();
  state.status = next ? next.status : 'needs_pairing';
  state.number = next ? next.number : null;
  state.connection = next ? next.connection : null;
  state.sock = next ? next.sock : null;
  emitSessions();
  emitStatus();
  return true;
}

/** Réinitialisation totale demandée depuis l'interface. */
function resetSessions() {
  for (const entry of sessions.values()) {
    try { if (entry.sock && typeof entry.sock.end === 'function') entry.sock.end(undefined); } catch (_) {}
  }
  sessions.clear();
  currentKey = null;
  state.status = 'idle';
  state.sock = null;
  state.number = null;
  state.qrSeen = false;
  state.socketOpen = false;
  state.connection = null;
  state.lastCode = null;
  state.extra = {};
  emitSessions();
  emitStatus();
}

/** Met en pause les sessions actives sans supprimer les identifiants sur disque. */
function setPausedState() {
  for (const entry of sessions.values()) {
    entry.status = 'stopped';
    entry.connection = 'close';
    entry.socketOpen = false;
    entry.qrSeen = false;
    entry.sock = null;
  }
  state.status = 'stopped';
  state.connection = 'close';
  state.socketOpen = false;
  state.qrSeen = false;
  state.sock = null;
  emitSessions();
  emitStatus();
}

module.exports = {
  init: init,
  attach: attach,
  requestPairing: requestPairing,
  setStatus: setStatus,
  getStatus: getStatus,
  emitStatus: emitStatus,
  emitSessions: emitSessions,
  getSessions: getSessions,
  sessionCount: sessionCount,
  removeSession: removeSession,
  resetSessions: resetSessions,
  setPausedState: setPausedState,
  ownerNumber: ownerNumber,
  emit: emit,
  snapshot: snapshot
};
