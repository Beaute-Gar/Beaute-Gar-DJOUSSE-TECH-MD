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
    elTitle.textContent = 'Application desactivee';
    elMsg.textContent = 'Cet appareil a ete desactive par le vendeur. Contactez le support.';
    elDev.textContent = state.deviceId || '?';
    elCode.style.display = 'none';
    elBtn.style.display = 'none';
    show('');
  }
  function showTampered(reason) {
    elTitle.textContent = 'Protection de securite';
    elMsg.textContent = reason || "Cette installation ne peut pas etre verifiee. Installez la version officielle.";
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
    var P = plugin();
    if (!P || typeof P.verifyBlocklistSignature !== 'function') return Promise.resolve(isCachedBlocked(deviceId));
    return Promise.all([
      fetch('https://raw.githubusercontent.com/Beaute-Gar/Beaute-Gar-DJOUSSE-TECH-MD/master/activation.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.text() : Promise.reject(new Error('http')); }),
      fetch('https://raw.githubusercontent.com/Beaute-Gar/Beaute-Gar-DJOUSSE-TECH-MD/master/activation.sig', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.text() : Promise.reject(new Error('http')); })
    ]).then(function (arr) {
      var text = arr[0];
      return Promise.resolve(P.verifyBlocklistSignature({ json: text, sig: arr[1] })).then(function (res) {
        if (!res || res.valid !== true) return isCachedBlocked(deviceId);
        var j;
        try { j = JSON.parse(text); } catch (e) { return isCachedBlocked(deviceId); }
        var list = (j && Array.isArray(j.blocked)) ? j.blocked : [];
        writeCache({ blocked: true, list: list, ts: Date.now() });
        return list.indexOf(deviceId) !== -1;
      });
    }).catch(function () { return isCachedBlocked(deviceId); });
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
      showTampered();
      return;
    }
    if (p.activated === true) {
      checkRemoteBlocked(state.deviceId).then(function (blocked) {
        if (blocked) showBlocked();
        else hide();
      }).catch(function () { hide(); });
      return;
    }

    // Non active: verrouiller.
    elTitle.textContent = 'Activation';
    elMsg.textContent = "Cette application est protegee. Envoyez le code de votre appareil au vendeur pour recevoir votre code d'activation.";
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
      showTampered("Verification de securite indisponible. Reinstallez la version officielle.");
      return;
    }
    Promise.resolve(P.getLockState()).then(function (p) {
      CHECKING = false;
      if (!p || typeof p !== 'object') {
        showTampered("Verification de securite impossible. Reessayez.");
        return;
      }
      applyState(p);
    }).catch(function () {
      CHECKING = false;
      showTampered("Verification de securite impossible. Reessayez.");
    });
  }

  elBtn.addEventListener('click', function () {
    var code = (elCode.value || '').replace(/\s+/g, '');
    if (!code) { show("Entrez le code d'activation recu du vendeur."); return; }
    var P = plugin();
    if (!P || typeof P.activate !== 'function') { showTampered("Verification de securite indisponible."); return; }
    elBtn.disabled = true;
    Promise.resolve(P.activate({ code: code })).then(function (r) {
      elBtn.disabled = false;
      if (r && r.ok) { elCode.value = ''; run(); }
      else show("Code refuse. Verifiez que le code correspond bien a ce code d'appareil, puis reessayez.");
    }).catch(function () {
      elBtn.disabled = false;
      show("Activation impossible pour le moment. Verifiez l'application et reessayez.");
    });
  });
  // Separation automatique par groupes de 4 (affichage uniquement : les
  // espaces sont retires avant l'envoi, le code transmis reste intact).
  function formatActivationInput(raw) {
    var clean = String(raw || '').replace(/\s+/g, '');
    if (!clean) return '';
    return clean.match(/.{1,4}/g).join(' ');
  }
  if (elCode) {
    elCode.addEventListener('input', function () {
      var before = (String(elCode.value || '').slice(0, elCode.selectionStart || 0).match(/\S/g) || []).length;
      var formatted = formatActivationInput(elCode.value);
      if (formatted === elCode.value) return;
      elCode.value = formatted;
      var idx = 0, seen = 0;
      while (idx < formatted.length && seen < before) {
        if (formatted[idx] !== ' ') seen++;
        idx++;
      }
      try { elCode.setSelectionRange(idx, idx); } catch (e) {}
    });
  }

  elCode.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); elBtn.click(); }
  });
  if (elRetry) elRetry.addEventListener('click', run);

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) run();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
