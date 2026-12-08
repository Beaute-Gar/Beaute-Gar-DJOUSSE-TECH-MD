(function () {
  'use strict';
  var REPO = 'Beaute-Gar/Beaute-Gar-DJOUSSE-TECH-MD';
  var API = 'https://api.github.com/repos/' + REPO + '/releases/latest';
  var RELEASES_URL = 'https://github.com/' + REPO + '/releases/latest';
  var STORAGE_VERSION = 'dj_site_last_seen_version';
  var STORAGE_NOTIFY = 'dj_site_notify_enabled';
  var CHECK_MS = 30 * 60 * 1000;
  var state = { latest: null };

  function $(id) { return document.getElementById(id); }
  function setText(id, value) { var el = $(id); if (el) el.textContent = value; }
  function esc(s) { return String(s || ''); }

  function toast(msg) {
    var t = $('dlToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'dlToast';
      t.className = 'dl-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }

  function fmtBytes(bytes) {
    var n = Number(bytes || 0);
    if (!n) return '—';
    var u = ['o', 'Ko', 'Mo', 'Go'], i = 0;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return (i === 0 ? String(n) : n.toFixed(n >= 100 ? 0 : 1).replace('.', ',')) + ' ' + u[i];
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    try { return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }); }
    catch (e) { return iso; }
  }
  function cleanVersion(v) { return String(v || '').replace(/^v/i, '').trim(); }
  function isTrustedApkUrl(url) {
    try {
      var u = new URL(String(url || ''));
      if (u.protocol !== 'https:') return false;
      var h = (u.hostname || '').toLowerCase();
      return h === 'github.com' || h.endsWith('.github.com') || h === 'githubusercontent.com' || h.endsWith('.githubusercontent.com');
    } catch (e) { return false; }
  }

  function setLinks(url) {
    var finalUrl = url || RELEASES_URL;
    document.querySelectorAll('[data-download-apk], #downloadBtn, #heroDownloadBtn').forEach(function (el) {
      el.href = finalUrl;
      // for direct github asset, let browser handle download; keep target off for same-tab download feel
      if (isTrustedApkUrl(finalUrl) && /\.apk(\?|$)/i.test(finalUrl)) {
        el.setAttribute('rel', 'noopener');
      }
    });
  }

  function applyRelease(data) {
    state.latest = data;
    var version = cleanVersion(data.version);
    var hasApk = !!data.apkUrl;
    var url = hasApk ? data.apkUrl : RELEASES_URL;
    setLinks(url);

    setText('releaseBadgeText', version ? ('Dernière version : v' + version) : 'Version officielle disponible');
    setText('heroVersion', version ? ('v' + version + ' disponible') : 'dernière version GitHub');
    setText('metaVersion', version ? ('v' + version) : '—');
    setText('metaFile', data.apkName || (hasApk ? 'DJOUSSE-TECH-MD.apk' : 'Voir la release'));
    setText('metaSize', fmtBytes(data.apkSize));
    setText('metaDate', fmtDate(data.publishedAt));
    setText('metaStatus', hasApk ? 'Prête au téléchargement' : 'Release en ligne');

    var notes = esc(data.notes).replace(/\r/g, '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 2).join(' ');
    if (notes.length > 220) notes = notes.slice(0, 217) + '...';
    setText('releaseNotes', notes || (version
      ? ('La version v' + version + ' de DJOUSSE TECH MD est disponible. Clique sur le bouton pour télécharger l\'APK officiel.')
      : 'Clique sur le bouton pour télécharger la dernière version officielle depuis GitHub.'));

    var hint = $('downloadHint');
    if (hint) {
      hint.textContent = hasApk
        ? 'Téléchargement direct depuis GitHub Releases (source officielle).'
        : 'Aucun APK direct détecté pour le moment. Le bouton ouvre la page officielle des releases GitHub.';
    }
    var pageBtn = $('releasePageBtn');
    if (pageBtn) pageBtn.href = data.htmlUrl || RELEASES_URL;
  }

  async function fetchLatest() {
    var res = await fetch(API, { headers: { 'Accept': 'application/vnd.github+json' }, cache: 'no-store' });
    if (res.status === 404) return { none: true, htmlUrl: RELEASES_URL };
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var j = await res.json();
    var assets = Array.isArray(j.assets) ? j.assets : [];
    var apk = assets.find(function (a) { return /\.apk$/i.test(String(a.name || '')); });
    var apkUrl = apk && apk.browser_download_url ? String(apk.browser_download_url) : '';
    if (apkUrl && !isTrustedApkUrl(apkUrl)) apkUrl = '';
    return {
      version: cleanVersion(j.tag_name || j.name || ''),
      notes: String(j.body || '').trim(),
      apkUrl: apkUrl,
      apkName: apk ? String(apk.name || '') : '',
      apkSize: apk ? Number(apk.size || 0) : 0,
      publishedAt: j.published_at || '',
      htmlUrl: j.html_url || RELEASES_URL
    };
  }

  function canNotify() { return typeof Notification !== 'undefined'; }
  function updateNotifyStatus() {
    var el = $('notifyStatus');
    if (!el) return;
    if (!canNotify()) { el.textContent = 'Notifications navigateur : non supportées sur cet appareil.'; return; }
    var p = Notification.permission;
    if (p === 'granted') el.textContent = 'Notifications navigateur : activées.';
    else if (p === 'denied') el.textContent = 'Notifications navigateur : bloquées dans le navigateur (à autoriser dans les réglages du site).';
    else el.textContent = 'Notifications navigateur : non activées.';
  }

  async function enableNotifications() {
    if (!canNotify()) { toast('Notifications non supportées sur ce navigateur.'); return; }
    if (Notification.permission === 'granted') {
      try { localStorage.setItem(STORAGE_NOTIFY, '1'); } catch (e) {}
      updateNotifyStatus(); toast('Notifications déjà activées.'); return;
    }
    if (Notification.permission === 'denied') { updateNotifyStatus(); toast('Notifications bloquées dans les réglages du navigateur.'); return; }
    var perm = await Notification.requestPermission();
    if (perm === 'granted') {
      try { localStorage.setItem(STORAGE_NOTIFY, '1'); } catch (e) {}
      updateNotifyStatus();
      try { new Notification('DJOUSSE TECH MD', { body: 'Vous serez alerté quand une nouvelle version sera disponible.' }); } catch (e) {}
      toast('Notifications activées.');
    } else {
      updateNotifyStatus();
      toast('Notifications non activées.');
    }
  }

  function maybeNotify(version) {
    if (!version) return;
    var last = '';
    var enabled = false;
    try { last = localStorage.getItem(STORAGE_VERSION) || ''; enabled = localStorage.getItem(STORAGE_NOTIFY) === '1'; } catch (e) {}
    if (last && last !== version && enabled && canNotify() && Notification.permission === 'granted') {
      try {
        var n = new Notification('Nouvelle version DJOUSSE TECH MD', {
          body: 'La version v' + version + ' est disponible. Clique pour télécharger.',
          tag: 'djousse-tech-md-update'
        });
        n.onclick = function () {
          window.focus();
          window.location.href = (state.latest && state.latest.apkUrl) ? state.latest.apkUrl : RELEASES_URL;
        };
      } catch (e) {}
      toast('Nouvelle version disponible : v' + version);
    }
    try { localStorage.setItem(STORAGE_VERSION, version); } catch (e) {}
  }

  async function check(manual) {
    try {
      if (manual) toast('Vérification de la dernière version...');
      var data = await fetchLatest();
      if (data && data.none) {
        setLinks(RELEASES_URL);
        setText('releaseBadgeText', 'Aucune release publiée pour le moment');
        setText('metaStatus', 'En attente de release');
        setText('releaseNotes', 'Aucune release APK n\'est encore publiée sur GitHub. Le bouton ouvre la page officielle des releases.');
        setText('metaVersion', '—'); setText('metaSize', '—'); setText('metaDate', '—');
        if (manual) toast('Aucune release publiée pour le moment.');
        return;
      }
      applyRelease(data);
      maybeNotify(cleanVersion(data.version));
      if (manual) toast(cleanVersion(data.version) ? ('Dernière version : v' + cleanVersion(data.version)) : 'Version vérifiée.');
    } catch (e) {
      setLinks(RELEASES_URL);
      setText('releaseBadgeText', 'Lien officiel GitHub disponible');
      setText('metaStatus', 'Vérification impossible pour le moment');
      setText('releaseNotes', 'Impossible de vérifier la dernière version maintenant (connexion ou limite GitHub). Le bouton ouvre la page officielle des releases.');
      if (manual) toast('Vérification impossible. Le lien officiel reste disponible.');
    }
  }

  function init() {
    var y = document.querySelector('[data-year], #year');
    if (y) y.textContent = String(new Date().getFullYear());
    setLinks(RELEASES_URL);
    updateNotifyStatus();
    var nb = $('notifyBtn');
    if (nb) nb.addEventListener('click', enableNotifications);
    var cb = $('checkUpdateBtn');
    if (cb) cb.addEventListener('click', function () { check(true); });
    check(false);
    setInterval(function () { check(false); }, CHECK_MS);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) check(false); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
