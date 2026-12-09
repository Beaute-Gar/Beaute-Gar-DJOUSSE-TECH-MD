(function () {
  'use strict';
  var REPO = 'Beaute-Gar/Beaute-Gar-DJOUSSE-TECH-MD';
  var CHECK_KEY = 'dj_update_last_check';
  var CHECK_TTL = 6 * 60 * 60 * 1000;

  var state = { current: '', latest: null, lastCheck: 0, downloaded: null, busy: false };

  function $(id) { return document.getElementById(id); }
  function setText(id, value) { var el = $(id); if (el) el.textContent = value; }

  function parseVersion(v) {
    return String(v || '0').replace(/^v/i, '').split(/[.+-]/).map(function (p) { return parseInt(p, 10) || 0; });
  }
  function isNewer(candidate, base) {
    var a = parseVersion(candidate), b = parseVersion(base);
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      var d = (a[i] || 0) - (b[i] || 0);
      if (d) return d > 0;
    }
    return false;
  }

  function svc() {
    try { return window.DJApp && window.DJApp.getBotService ? window.DJApp.getBotService() : null; } catch (e) { return null; }
  }

  async function currentVersion(force) {
    if (state.current && !force) return state.current;
    var s = svc();
    if (s && s.deviceInfo) {
      try { var info = await s.deviceInfo(); state.current = String(info.appVersion || ''); } catch (e) {}
    }
    return state.current;
  }

  function isTrustedApkUrl(url) {
    try {
      var u = new URL(String(url || ''));
      if (u.protocol !== 'https:') return false;
      var h = (u.hostname || '').toLowerCase();
      return h === 'github.com' || h === 'githubusercontent.com' || h.endsWith('.githubusercontent.com') || h === 'api.github.com' || h.endsWith('.github.com');
    } catch (e) { return false; }
  }

  async function fetchLatest() {
    var res = await fetch('https://api.github.com/repos/' + REPO + '/releases/latest', {
      headers: { accept: 'application/vnd.github+json', 'user-agent': 'DJOUSSE-TECH-MD' },
      signal: AbortSignal.timeout(15000)
    });
    if (res.status === 404) return { none: true };
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var j = await res.json();
    var asset = (j.assets || []).find(function (a) { return /\.apk$/i.test(a.name || ''); });
    var apkUrl = asset && asset.browser_download_url;
    if (apkUrl && !isTrustedApkUrl(apkUrl)) apkUrl = null;
    // Empreinte interne (non affichée) : fournie par GitHub dans le digest de l'asset.
    var sha = '';
    try {
      var d = String((asset && asset.digest) || '');
      var m = d.match(/([a-f0-9]{64})/i);
      if (m) sha = m[1].toLowerCase();
    } catch (e) {}
    return {
      version: String(j.tag_name || '').replace(/^v/i, ''),
      notes: String(j.body || '').trim(),
      apkUrl: apkUrl,
      apkName: asset && asset.name,
      apkSha256: sha,
      publishedAt: j.published_at || ''
    };
  }

  function showBanner(version) {
    var bar = $('djUpdateBanner');
    if (!bar) return;
    setText('djUpdateBannerText', 'Version ' + version + ' prête à être installée.');
    bar.hidden = false;
    var btn = $('djUpdateBannerBtn');
    if (btn) btn.onclick = function () {
      try { if (window.DJApp && window.DJApp.go) window.DJApp.go('settings'); } catch (e) {}
      try { if (window.DJSettings && window.DJSettings.open) window.DJSettings.open('updates'); } catch (e) {}
      hideBanner();
    };
    var close = $('djUpdateBannerClose');
    if (close) close.onclick = hideBanner;
  }
  function hideBanner() { var bar = $('djUpdateBanner'); if (bar) bar.hidden = true; }

  async function check(opts) {
    opts = opts || {};
    var silent = !!opts.silent;
    var status = $('updateStatus');
    if (!silent && status) status.textContent = 'Vérification en cours…';
    try {
      var cur = await currentVersion();
      var latest = await fetchLatest();
      state.lastCheck = Date.now();
      try { localStorage.setItem(CHECK_KEY, String(state.lastCheck)); } catch (e) {}
      if (latest.none) {
        state.latest = null;
        if (status) status.textContent = 'Aucune mise à jour disponible pour le moment.';
      } else if (!cur) {
        state.latest = null;
        if (status) status.textContent = 'Version installée inconnue : impossible de comparer.';
      } else if (isNewer(latest.version, cur)) {
        state.latest = latest;
        if (status) status.textContent = 'Nouvelle version disponible : ' + latest.version + '.';
        showBanner(latest.version);
      } else {
        state.latest = null;
        if (status) status.textContent = 'Votre application est à jour.';
      }
      renderPage();
      return state.latest;
    } catch (e) {
      if (status) status.textContent = 'Vérification impossible pour le moment. Vérifiez votre réseau et réessayez.';
      return null;
    }
  }

  function renderPage() {
    var verEl = $('updateCurrent');
    if (verEl) verEl.textContent = state.current ? ('Version ' + state.current) : 'Version inconnue';
    var lastEl = $('updateLast');
    if (lastEl) lastEl.textContent = state.lastCheck ? new Date(state.lastCheck).toLocaleString('fr-FR') : 'Jamais';
    var notes = $('updateNotes');
    if (notes) {
      var cleanNotes = state.latest ? String(state.latest.notes || '').split('\n').filter(function (l) { return !/sha-?256/i.test(l); }).join('\n').trim() : '';
      if (state.latest && cleanNotes) { notes.hidden = false; notes.textContent = cleanNotes; }
      else notes.hidden = true;
    }
    var dl = $('btnDownloadUpdate');
    if (dl) dl.hidden = !(state.latest && state.latest.apkUrl);
  }

  function initPage() {
    var checkBtn = $('btnCheckUpdate');
    if (checkBtn) checkBtn.onclick = function () { check({ silent: false }); };
    var dl = $('btnDownloadUpdate');
    if (dl) dl.onclick = function () {
      if (!state.latest || !state.latest.apkUrl || state.busy) return;
      state.busy = true;
      dl.disabled = true;
      var prog = $('updateProgress');
      if (prog) { prog.hidden = false; prog.textContent = 'Téléchargement de la mise à jour…'; }
      try { window.DJApp.send('update:download', { url: state.latest.apkUrl, version: state.latest.version, sha256: state.latest.apkSha256 || '' }); }
      catch (e) { state.busy = false; dl.disabled = false; if (prog) prog.textContent = 'Téléchargement impossible pour le moment. Réessayez.'; }
    };
    var pick = $('btnPickApk');
    if (pick) pick.onclick = function () {
      var s = svc();
      if (s && s.pickAndInstallApk) {
        Promise.resolve(s.pickAndInstallApk()).catch(function (e) { notify('Installation impossible pour le moment. Réessayez.'); });
      } else notify('Installation indisponible sur cet appareil.');
    };
    currentVersion(true).then(function () { renderPage(); });
  }

  function onProgress(p) {
    var prog = $('updateProgress');
    if (!prog) return;
    var pct = p.total ? Math.round((p.received / p.total) * 100) : null;
    prog.hidden = false;
    prog.textContent = 'Téléchargement : ' + (pct === null ? Math.round((p.received || 0) / 1048576) + ' Mo' : pct + ' % (' + Math.round((p.received || 0) / 1048576) + ' Mo)');
  }

  function onDownloadResult(p) {
    state.busy = false;
    var dl = $('btnDownloadUpdate');
    if (dl) dl.disabled = false;
    var prog = $('updateProgress');
    if (!p || !p.ok) {
      if (prog) prog.textContent = (p && p.error) ? p.error : 'Téléchargement impossible pour le moment. Réessayez.';
      notify((p && p.error) ? p.error : 'Téléchargement de la mise à jour impossible. Vérifiez votre réseau et réessayez.');
      return;
    }
    state.downloaded = p.path;
    if (prog) prog.textContent = 'Mise à jour téléchargée. Ouverture de l’installateur…';
    notify('Mise à jour téléchargée. Confirmez l’installation.');
    var s = svc();
    if (s && s.installApk) {
      Promise.resolve(s.installApk({ path: p.path, sha256: p.sha256 || state.downloadedSha256 || (state.latest && state.latest.apkSha256) || '' })).catch(function (e) {
        if (prog) prog.textContent = 'Installation impossible pour le moment. Réessayez.';
        notify('Installation impossible pour le moment. Réessayez.');
      });
    } else {
      if (prog) prog.textContent = 'Mise à jour téléchargée, mais installation indisponible sur cet appareil.';
    }
  }

  function notify(text) {
    try { if (window.DJApp && window.DJApp.notify) { window.DJApp.notify(text); return; } } catch (e) {}
    try { console.log('[update]', text); } catch (e) {}
  }

  function autoCheck() {
    try {
      var last = Number(localStorage.getItem(CHECK_KEY) || 0);
      if (last && Date.now() - last < CHECK_TTL) return;
    } catch (e) {}
    check({ silent: true });
  }

  window.DJUpdates = {
    check: check,
    initPage: initPage,
    onProgress: onProgress,
    onDownloadResult: onDownloadResult,
    isNewer: isNewer,
    autoCheck: autoCheck
  };
  if (document.readyState !== 'loading') setTimeout(autoCheck, 6000);
  else document.addEventListener('DOMContentLoaded', function () { setTimeout(autoCheck, 6000); });
})();
