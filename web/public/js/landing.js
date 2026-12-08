/* DJOUSSE TECH MD - Landing page interactions (vanilla, no dependencies) */
(function () {
  'use strict';

  var REPO = 'Beaute-Gar/Beaute-Gar-DJOUSSE-TECH-MD';
  var API = 'https://api.github.com/repos/' + REPO + '/releases/latest';
  var RELEASES_URL = 'https://github.com/' + REPO + '/releases/latest';
  var STORAGE_VERSION = 'dj_site_last_seen_version';
  var STORAGE_NOTIFY = 'dj_site_notify_enabled';
  var CHECK_MS = 30 * 60 * 1000;
  var state = { latest: null, currentSlide: 0, slideTimer: null, demoTimer: null };

  function $(id) { return document.getElementById(id); }
  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------- Toast ---------- */
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 3200);
  }

  /* ---------- Theme ---------- */
  function getPreferredTheme() {
    try {
      var saved = localStorage.getItem('dj_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch (e) {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var meta = q('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f6fafc' : '#0F172A');
    var icon = $('theme-icon');
    if (icon) {
      icon.innerHTML = theme === 'light'
        ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M4.22 4.22l1.77 1.77M17.01 17.01l1.77 1.77M2 12h2.5M19.5 12H22M4.22 19.78l1.77-1.77M17.01 6.99l1.77-1.77"/>'
        : '<path d="M21 12.79A9 9 0 1 1 11.21 3c.2 0 .4 0 .6.02A7 7 0 0 0 21 12.17c0 .21.01.41 0 .62Z"/>';
    }
  }
  function initTheme() {
    applyTheme(getPreferredTheme());
    var btn = $('theme-toggle');
    if (btn) btn.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      try { localStorage.setItem('dj_theme', next); } catch (e) {}
    });
  }

  /* ---------- Header / mobile menu ---------- */
  function initHeader() {
    var header = $('site-header');
    var toggle = $('menu-toggle');
    var nav = $('nav-links');
    if (!header || !toggle || !nav) return;
    toggle.addEventListener('click', function () {
      var open = header.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        header.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Ouvrir le menu');
      }
    });
    document.addEventListener('click', function (e) {
      if (!header.classList.contains('open')) return;
      if (header.contains(e.target)) return;
      header.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        header.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- Reveal on scroll ---------- */
  function initReveal() {
    var items = qa('[data-reveal]');
    if (!items.length) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Counters ---------- */
  function animateCounter(el) {
    var target = parseInt(el.getAttribute('data-target'), 10) || 0;
    var duration = 1600;
    var start = performance.now();
    function step(now) {
      var p = Math.min((now - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = String(target);
    }
    requestAnimationFrame(step);
  }
  function initCounters() {
    var counters = qa('.counter[data-target]');
    if (!counters.length) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      counters.forEach(function (c) { c.textContent = c.getAttribute('data-target'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    counters.forEach(function (c) { io.observe(c); });
  }
  /* ---------- Demo simulator ---------- */
  var demos = [
    {
      cmd: '.ai Qui est Albert Einstein ?',
      answer: '<strong>Albert Einstein</strong> (1879-1955) était un physicien théoricien.\n\nIl est connu pour la théorie de la relativité et la célèbre équation E = mc². Son travail a transformé notre compréhension de l\'espace, du temps et de l\'énergie. 🧠'
    },
    {
      cmd: '.play Fally Ipupa',
      answer: '🎵 <strong>Fally Ipupa</strong>\nRecherche du titre en cours...\n\n✅ Audio trouvé.\n⬇️ Téléchargement lancé, le fichier arrive dans un instant.'
    },
    {
      cmd: '.sticker',
      answer: '🖼️ Image détectée.\n✨ Conversion en sticker en cours...\n\n✅ Sticker créé avec succès ! Vous pouvez maintenant l\'utiliser dans WhatsApp.'
    },
    {
      cmd: '.antispam on',
      answer: '🛡️ <strong>Protection mise à jour</strong>\n\n• Anti-spam : <strong style="color:#7dffbf">ACTIVÉ</strong>\n• Surveillance : 24/7\n• Action : avertissement + suppression\n\nLe groupe est maintenant mieux protégé.'
    }
  ];

  function escapeHtml(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
  function formatAnswer(text) {
    // allow our own simple markup (<strong>, <br>) by only escaping then restoring line breaks
    // but text already contains safe markup we control
    return String(text).replace(/\n/g, '<br>');
  }

  function renderDemo(index) {
    var chat = $('demo-chat');
    if (!chat) return;
    var item = demos[index];
    if (!item) return;
    qa('.demo-btn[data-demo]').forEach(function (btn) {
      var active = parseInt(btn.getAttribute('data-demo'), 10) === index;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    chat.innerHTML = '';
    // user message
    var user = document.createElement('div');
    user.className = 'wa-msg user';
    user.textContent = item.cmd;
    var t1 = document.createElement('span');
    t1.className = 'time';
    t1.textContent = '10:32';
    user.appendChild(t1);
    chat.appendChild(user);

    // typing indicator
    var typing = document.createElement('div');
    typing.className = 'wa-msg bot wa-typing';
    typing.innerHTML = '<span></span><span></span><span></span>';
    typing.setAttribute('aria-label', 'Le bot écrit');
    chat.appendChild(typing);

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var delay = reduce ? 0 : 700;
    setTimeout(function () {
      if (!typing.parentNode) return;
      typing.remove();
      var bot = document.createElement('div');
      bot.className = 'wa-msg bot';
      bot.innerHTML = formatAnswer(item.answer);
      var t2 = document.createElement('span');
      t2.className = 'time';
      t2.textContent = '10:32';
      bot.appendChild(t2);
      chat.appendChild(bot);
    }, delay);
  }

  function initDemo() {
    var buttons = qa('.demo-btn[data-demo]');
    if (!buttons.length) return;
    var current = 0;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function goTo(i) {
      current = (i + demos.length) % demos.length;
      renderDemo(current);
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var i = parseInt(btn.getAttribute('data-demo'), 10) || 0;
        goTo(i);
        restartAuto();
      });
    });

    function restartAuto() {
      clearInterval(state.demoTimer);
      if (reduce) return;
      state.demoTimer = setInterval(function () {
        // pause when tab hidden
        if (document.hidden) return;
        goTo(current + 1);
      }, 4200);
    }

    goTo(0);
    restartAuto();
  }

  /* ---------- Slider ---------- */
  function initSlider() {
    var track = $('slider-track');
    var dots = qa('.slider-dot[data-slide]');
    var prev = $('slider-prev');
    var next = $('slider-next');
    if (!track || !dots.length) return;
    var total = dots.length;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function goTo(i) {
      state.currentSlide = (i + total) % total;
      track.style.transform = 'translateX(-' + (state.currentSlide * 100) + '%)';
      dots.forEach(function (d, idx) {
        var active = idx === state.currentSlide;
        d.classList.toggle('active', active);
        if (active) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
      });
    }
    function restart() {
      clearInterval(state.slideTimer);
      if (reduce) return;
      state.slideTimer = setInterval(function () {
        if (document.hidden) return;
        goTo(state.currentSlide + 1);
      }, 5000);
    }

    dots.forEach(function (d) {
      d.addEventListener('click', function () {
        goTo(parseInt(d.getAttribute('data-slide'), 10) || 0);
        restart();
      });
    });
    if (prev) prev.addEventListener('click', function () { goTo(state.currentSlide - 1); restart(); });
    if (next) next.addEventListener('click', function () { goTo(state.currentSlide + 1); restart(); });

    // touch swipe
    var startX = 0, dx = 0, touching = false;
    var viewport = $('slider-viewport');
    if (viewport) {
      viewport.addEventListener('touchstart', function (e) { touching = true; startX = e.touches[0].clientX; dx = 0; }, {passive:true});
      viewport.addEventListener('touchmove', function (e) { if (!touching) return; dx = e.touches[0].clientX - startX; }, {passive:true});
      viewport.addEventListener('touchend', function () {
        if (!touching) return; touching = false;
        if (Math.abs(dx) > 40) { goTo(state.currentSlide + (dx < 0 ? 1 : -1)); restart(); }
        dx = 0;
      });
    }

    goTo(0);
    restart();
  }

  /* ---------- FAQ accordion ---------- */
  function initFaq() {
    var items = qa('.faq-item');
    if (!items.length) return;
    items.forEach(function (item) {
      var btn = q('.faq-q', item);
      var panel = q('.faq-a', item);
      if (!btn || !panel) return;
      btn.addEventListener('click', function () {
        var isOpen = item.classList.contains('open');
        // close others
        items.forEach(function (other) {
          if (other === item) return;
          other.classList.remove('open');
          var b = q('.faq-q', other);
          var p = q('.faq-a', other);
          if (b) b.setAttribute('aria-expanded', 'false');
          if (p) p.style.maxHeight = '0px';
        });
        item.classList.toggle('open', !isOpen);
        btn.setAttribute('aria-expanded', !isOpen ? 'true' : 'false');
        panel.style.maxHeight = !isOpen ? (panel.scrollHeight + 'px') : '0px';
      });
    });
  }
  /* ---------- Download / GitHub release ---------- */
  function fmtBytes(bytes) {
    var n = Number(bytes || 0);
    if (!n) return '';
    var u = ['o', 'Ko', 'Mo', 'Go'], i = 0;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return (i === 0 ? String(n) : n.toFixed(n >= 100 ? 0 : 1).replace('.', ',')) + ' ' + u[i];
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
  function setDownloadLinks(url) {
    var finalUrl = url || RELEASES_URL;
    qa('[data-download-link], #downloadBtn, #heroDownloadBtn').forEach(function (el) {
      el.href = finalUrl;
      if (isTrustedApkUrl(finalUrl) && /\.apk(\?|$)/i.test(finalUrl)) {
        el.setAttribute('rel', 'noopener');
        // Helps name on some browsers; GitHub sets its own filename too.
        el.setAttribute('download', '');
      } else {
        el.removeAttribute('download');
      }
    });
  }
  function applyRelease(data) {
    state.latest = data;
    var version = cleanVersion(data.version);
    var hasApk = !!data.apkUrl;
    var url = hasApk ? data.apkUrl : RELEASES_URL;
    setDownloadLinks(url);

    var badge = $('releaseBadgeText');
    if (badge) badge.textContent = version ? ('Version officielle : v' + version) : 'Version officielle disponible sur GitHub';
    var vWrap = $('metaVersionWrap');
    var vEl = $('metaVersion');
    if (vWrap && vEl && version) { vEl.textContent = 'v' + version; vWrap.style.display = ''; }
    var sWrap = $('metaSizeWrap');
    var sEl = $('metaSize');
    var size = fmtBytes(data.apkSize);
    if (sWrap && sEl && size) { sEl.textContent = size; sWrap.style.display = ''; }

    var hint = $('downloadHint');
    if (hint) {
      hint.textContent = hasApk
        ? 'Téléchargement direct depuis GitHub Releases (' + (data.apkName || 'APK officiel') + ').'
        : 'Le bouton ouvre la page officielle GitHub Releases pour télécharger la dernière version.';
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
    else if (p === 'denied') el.textContent = 'Notifications navigateur : bloquées dans les réglages du navigateur.';
    else el.textContent = 'Notifications navigateur : non activées.';
  }
  async function enableNotifications() {
    if (!canNotify()) { toast('Notifications non supportées sur ce navigateur.'); return; }
    if (Notification.permission === 'granted') {
      try { localStorage.setItem(STORAGE_NOTIFY, '1'); } catch (e) {}
      updateNotifyStatus(); toast('Notifications déjà activées.'); return;
    }
    if (Notification.permission === 'denied') { updateNotifyStatus(); toast('Notifications bloquées dans le navigateur.'); return; }
    var perm = await Notification.requestPermission();
    if (perm === 'granted') {
      try { localStorage.setItem(STORAGE_NOTIFY, '1'); } catch (e) {}
      updateNotifyStatus();
      try { new Notification('DJOUSSE TECH MD', { body: 'Vous serez alerté quand une nouvelle version sera disponible.' }); } catch (e) {}
      toast('Notifications activées.');
    } else { updateNotifyStatus(); toast('Notifications non activées.'); }
  }
  function maybeNotify(version) {
    if (!version) return;
    var last = '', enabled = false;
    try { last = localStorage.getItem(STORAGE_VERSION) || ''; enabled = localStorage.getItem(STORAGE_NOTIFY) === '1'; } catch (e) {}
    if (last && last !== version && enabled && canNotify() && Notification.permission === 'granted') {
      try {
        var n = new Notification('Nouvelle version DJOUSSE TECH MD', {
          body: 'La version v' + version + ' est disponible. Cliquez pour télécharger.',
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
  async function checkLatest(manual) {
    try {
      if (manual) toast('Vérification de la dernière version...');
      var data = await fetchLatest();
      if (data && data.none) {
        setDownloadLinks(RELEASES_URL);
        var badge = $('releaseBadgeText');
        if (badge) badge.textContent = 'Release officielle sur GitHub';
        if (manual) toast('Aucune release publiée pour le moment.');
        return;
      }
      applyRelease(data);
      maybeNotify(cleanVersion(data.version));
      if (manual) toast(cleanVersion(data.version) ? ('Dernière version : v' + cleanVersion(data.version)) : 'Version vérifiée.');
    } catch (e) {
      setDownloadLinks(RELEASES_URL);
      var badge2 = $('releaseBadgeText');
      if (badge2) badge2.textContent = 'Téléchargement officiel via GitHub Releases';
      if (manual) toast('Vérification impossible. Le lien officiel reste disponible.');
    }
  }
  function initDownload() {
    setDownloadLinks(RELEASES_URL);
    updateNotifyStatus();
    var nb = $('notifyBtn');
    if (nb) nb.addEventListener('click', enableNotifications);
    var cb = $('checkUpdateBtn');
    if (cb) cb.addEventListener('click', function () { checkLatest(true); });
    checkLatest(false);
    setInterval(function () { checkLatest(false); }, CHECK_MS);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) checkLatest(false); });
  }

  /* ---------- Init ---------- */
  function init() {
    var y = $('year');
    if (y) y.textContent = String(new Date().getFullYear());
    initTheme();
    initHeader();
    initReveal();
    initCounters();
    initDemo();
    initSlider();
    initFaq();
    initDownload();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
