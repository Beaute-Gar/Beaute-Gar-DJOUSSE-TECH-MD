/* Verrou d'activation par appareil - bloquant, avant toute interaction. */
(function () {
  'use strict';
  var scr = document.getElementById('djLockScreen');
  if (!scr) return;
  var elDev = document.getElementById('djLockDeviceId');
  var elCode = document.getElementById('djLockCode');
  var elBtn = document.getElementById('djLockBtn');
  var elErr = document.getElementById('djLockError');
  var elTitle = document.getElementById('djLockTitle');
  var elMsg = document.getElementById('djLockMsg');
  var elRetry = document.getElementById('djLockRetry');
  var state = { activated: false, deviceId: '' };
  var CACHE_KEY = 'dj_blocklist_cache_v1';
  var CHECKING = false;

  function show(msg) {
    if (msg) { elErr.textContent = msg; elErr.style.display = 'block'; }
    else { elErr.textContent = ''; elErr.style.display = 'none'; }
    scr.hidden = false;
    scr.style.display = 'flex';
  }
  function hide() {
    scr.hidden = true;
    scr.style.display = 'none';
  }
  function showBlocked() {
    elTitle.textContent = 'Application d?sactiv?e';
    elMsg.textContent = 'Cet appareil a ?t? d?sactiv? par le vendeur. Contactez le support.';
    elDev.textContent = state.deviceId || '?';
    elCode.style.display = 'none';
    elBtn.style.display = 'none';
    show('');
  }
  function showTampered(reason) {
    elTitle.textContent = 'Protection de s?curit?';
    elMsg.textContent = reason || "Cette installation ne peut pas ?tre v?rifi?e. Installez la version officielle.";
    elCode.style.display = 'none';
    elBtn.style.display = 'none';
    if (elRetry) elRetry.hidden = false;
    show('');
  }
  function plugin() {
    var P = (window.Capacitor && window.Capacitor.Plugins) || {};
    return P.DeviceLock || null;
  }
  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; }
  }
  function writeCache(payload) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(payload)); } catch (e) {}
  }
  function isCachedBlocked(deviceId) {
    var c = readCache();
    if (!c || !c.blocked || !Array.isArray(c.list)) return false;
    return c.list.indexOf(deviceId) !== -1;
  }
  function checkRemoteBlocked(deviceId) {
    if (isCachedBlocked(deviceId)) return Promise.resolve(true);
    return fetch('https://raw.githubusercontent.com/Beaute-Gar/Beaute-Gar-DJOUSSE-TECH-MD/master/activation.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http')); })
      .then(function (j) {
        var list = (j && Array.isArray(j.blocked)) ? j.blocked : [];
        writeCache({ blocked: true, list: list, ts: Date.now() });
        return list.indexOf(deviceId) !== -1;
      })
      .catch(function () { return isCachedBlocked(deviceId); });
  }

  function applyState(p) {
    state.activated = !!p.activated;
    state.deviceId = p.deviceId || '';
    elDev.textContent = state.deviceId || '?';

    if (p.suspicious === true) {
      showTampered("Cette application ne peut pas fonctionner dans cet environnement.");
      return;
    }
    if (p.signatureOk === false) {
      showTampered("Cette copie de l'application a ?t? modifi?e. Installez la version originale re?ue du vendeur.");
      return;
    }
    if (p.activated === true) {
      // Verification distante de blocage (fail-safe local: cache).
      checkRemoteBlocked(state.deviceId).then(function (blocked) {
        if (blocked) showBlocked();
        else hide();
      }).catch(function () { hide(); });
      return;
    }

    // Non active: verrouiller.
    elTitle.textContent = 'Activation';
    elMsg.textContent = "Cette application est prot?g?e. Envoyez le code de votre appareil au vendeur pour recevoir votre code d'activation.";
    elCode.style.display = '';
    elBtn.style.display = '';
    if (elRetry) elRetry.hidden = true;
    show('');
  }

  function run() {
    if (CHECKING) return;
    CHECKING = true;
    var P = plugin();
    if (!P || typeof P.getLockState !== 'function') {
      CHECKING = false;
      // Fail-closed: pas de plugin = environnement non fiable / app modifiee.
      showTampered("V?rification de s?curit? indisponible. R?installez la version officielle.");
      return;
    }
    Promise.resolve(P.getLockState()).then(function (p) {
      CHECKING = false;
      if (!p || typeof p !== 'object') {
        showTampered("V?rification de s?curit? impossible. R?essayez.");
        return;
      }
      applyState(p);
    }).catch(function () {
      CHECKING = false;
      showTampered("V?rification de s?curit? impossible. R?essayez.");
    });
  }

  elBtn.addEventListener('click', function () {
    var code = (elCode.value || '').trim();
    if (!code) { show("Entrez le code d'activation re?u du vendeur."); return; }
    var P = plugin();
    if (!P || typeof P.activate !== 'function') { showTampered("V?rification de s?curit? indisponible."); return; }
    elBtn.disabled = true;
    Promise.resolve(P.activate({ code: code })).then(function (r) {
      elBtn.disabled = false;
      if (r && r.ok) { elCode.value = ''; run(); }
      else show("Code refus?. V?rifiez que le code correspond bien ? ce code d'appareil, puis r?essayez.");
    }).catch(function () {
      elBtn.disabled = false;
      show("Activation impossible pour le moment. V?rifiez l'application et r?essayez.");
    });
  });
  elCode.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); elBtn.click(); }
  });
  if (elRetry) elRetry.addEventListener('click', run);

  // Re-verification quand l'app revient au premier plan.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) run();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
