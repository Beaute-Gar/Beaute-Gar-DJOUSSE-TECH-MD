(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  function uiLog() {
    var args = Array.prototype.slice.call(arguments);
    try { console.log.apply(console, ['[ui]'].concat(args)); } catch (e) {}
    try {
      var el = $('logs');
      if (el) {
        var line = args.map(function (a) { return typeof a === 'string' ? a : JSON.stringify(a); }).join(' ');
        var lines = (el.textContent ? el.textContent.split('\n') : []);
        lines.push('[ui] ' + line);
        if (lines.length > 200) lines = lines.slice(-200);
        el.textContent = lines.join('\n');
        el.scrollTop = el.scrollHeight;
      }
    } catch (e) {}
  }

  function getNodeJS() {
    if (window.CapacitorNodeJS) return window.CapacitorNodeJS;
    var cap = window.Capacitor;
    if (!cap) return null;
    var P = cap.Plugins || {};
    if (P.NodeJS) return P.NodeJS;
    if (P.CapacitorNodeJS) return P.CapacitorNodeJS;
    if (typeof cap.registerPlugin === 'function') {
      try { return cap.registerPlugin('CapacitorNodeJS'); } catch (e) {}
    }
    return null;
  }

  function getBotService() {
    var cap = window.Capacitor;
    if (!cap) return null;
    var P = cap.Plugins || {};
    if (P.BotService) return P.BotService;
    if (typeof cap.registerPlugin === 'function') {
      try { return cap.registerPlugin('BotService'); } catch (e) {}
    }
    return null;
  }

  function getBillingPlugin() {
    var cap = window.Capacitor;
    if (!cap) return null;
    var P = cap.Plugins || {};
    if (P.Billing) return P.Billing;
    if (typeof cap.registerPlugin === 'function') {
      try { return cap.registerPlugin('Billing'); } catch (e) {}
    }
    return null;
  }

  function toast(msg, type) {
    if (window.DJUI && typeof window.DJUI.toast === 'function') {
      window.DJUI.toast(msg, type);
    } else {
      uiLog('[toast] ' + msg);
    }
  }

  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  var COUNTRIES = (window.DJS_COUNTRIES || []).map(function (c) {
    return { name: c.name, dial: c.dial };
  });
  if (!COUNTRIES.length) {
    COUNTRIES = [
      { name: 'Cameroun', dial: '237' }, { name: "Côte d'Ivoire", dial: '225' },
      { name: 'Sénégal', dial: '221' }, { name: 'Gabon', dial: '241' },
      { name: 'Congo', dial: '242' }, { name: 'RD Congo', dial: '243' },
      { name: 'Bénin', dial: '229' }, { name: 'Togo', dial: '228' },
      { name: 'Mali', dial: '223' }, { name: 'Burkina Faso', dial: '226' },
      { name: 'Guinée', dial: '224' }, { name: 'Tchad', dial: '235' },
      { name: 'Niger', dial: '227' }, { name: 'Maroc', dial: '212' },
      { name: 'Algérie', dial: '213' }, { name: 'Tunisie', dial: '216' },
      { name: 'Nigeria', dial: '234' }, { name: 'France', dial: '33' },
      { name: 'Belgique', dial: '32' }, { name: 'Suisse', dial: '41' },
      { name: 'Canada / USA', dial: '1' }
    ];
  }

  var LABELS = {
    idle: ['Jumelage requis', 'warn'], starting: ['Préparation…', 'warn'], waiting_socket: ['Préparation…', 'warn'],
    needs_pairing: ['Jumelage requis', 'warn'], awaiting_link: ['En attente de liaison', 'warn'],
    connecting: ['Connexion…', 'warn'], connected: ['Connecté', 'ok'], disconnected: ['Reconnexion…', 'warn'],
    logged_out: ['Session fermée', 'err'], crashed: ['Erreur', 'err'], stopped: ['Arrêté', 'err']
  };

  var TIPS = {
    xiaomi: 'Xiaomi/Redmi/Poco : Sécurité › Démarrage automatique : activez DJOUSSE TECH. Batterie › Aucune restriction. Verrouillez l\'application dans les récentes.',
    tecno: 'Tecno/Infinix/itel : Gestionnaire › Démarrage automatique : activez l\'application. Batterie : aucune restriction. Verrouillez l\'application.',
    samsung: 'Samsung : Batterie › Limites d\'utilisation en arrière-plan › retirez l\'application des applications en veille.',
    other: 'Autorisez le démarrage automatique et retirez toute restriction de batterie pour DJOUSSE TECH dans les paramètres système.'
  };

  // Catalogue réel des commandes chargé dynamiquement depuis window.DJS_CATALOG (scanné au build)
  var FEATURES_CATALOG = window.DJS_CATALOG || [
    { name: '.ai', cat: 'ia', desc: 'Assistant conversationnel intelligent (Gemini/GPT).', status: 'net', statusText: 'Nécessite Internet' },
    { name: '.statut', cat: 'general', desc: 'Affiche le statut global et le mode du bot.', status: 'dispo', statusText: 'Disponible (Local)' },
    { name: '.menu', cat: 'general', desc: 'Génère la liste complète des commandes interactives.', status: 'dispo', statusText: 'Disponible (Local)' },
    { name: '.ping', cat: 'general', desc: 'Vérifie la latence de réponse du moteur local.', status: 'dispo', statusText: 'Disponible (Local)' }
  ];

  function on(name, fn) {
    var NodeJS = getNodeJS();
    if (!NodeJS) return;
    try {
      NodeJS.addListener(name, function (e) {
        var a = (e && e.args && e.args[0] !== undefined) ? e.args[0] : e;
        try { fn(a || {}); } catch (x) { console.error(x); }
      });
    } catch (e) { uiLog('addListener(' + name + ') err: ' + e); }
  }

  function send(name, payload) {
    var NodeJS = getNodeJS();
    if (!NodeJS) return Promise.resolve();
    try {
      return Promise.resolve(NodeJS.send({ eventName: name, args: [payload || {}] }))
        .catch(function (e) { uiLog('send(' + name + ') err: ' + e); });
    } catch (e) { return Promise.resolve(); }
  }

  function setBadge(text, kind) {
    var b = $('badge');
    if (b) { b.textContent = text; b.className = 'badge ' + kind; }
  }

  function buildNumber(dial, raw) {
    var s = String(raw || '').trim();
    var full = s.charAt(0) === '+' || s.slice(0, 2) === '00';
    var d = s.replace(/\D/g, '');
    if (s.slice(0, 2) === '00') d = d.slice(2);
    if (full) return d;
    return dial + d.replace(/^0+/, '');
  }

  var lastState = 'needs_pairing';
  function render(st) {
    lastState = st.state || 'needs_pairing';
    var l = LABELS[lastState] || [lastState, 'warn'];
    setBadge(l[0], l[1]);
    if ($('st-text')) $('st-text').textContent = l[0];
    if ($('st-num')) $('st-num').textContent = st.number ? '+' + st.number : '—';
    var Svc = getBotService();
    if (lastState === 'connected' && Svc) { Svc.setPaired({ paired: true }).catch(function () {}); }
    if (lastState === 'connected') {
      var cb = $('code-box'); if (cb) cb.hidden = true;
      if ($('pair-msg')) $('pair-msg').textContent = '';
    }
    if (lastState === 'crashed' && st.message) addLog('ERREUR : ' + st.message);
  }

  function renderSessions(sessions) {
    var box = $('sessions-list');
    if (!box) return;
    box.textContent = '';
    if (!sessions || !sessions.length) {
      var empty = document.createElement('div');
      empty.className = 'muted';
      empty.textContent = 'Aucune session enregistrée.';
      box.appendChild(empty);
      return;
    }
    sessions.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'row session-row';
      var info = document.createElement('span');
      var label = (LABELS[s.status] && LABELS[s.status][0]) || s.status || 'État inconnu';
      info.textContent = '+' + (s.number || s.key || '') + ' — ' + label;
      row.appendChild(info);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn danger small';
      btn.textContent = 'Supprimer';
      btn.onclick = function () {
        var num = String(s.number || s.key || '');
        if (!window.confirm('Supprimer la session +' + num + ' ?')) return;
        btn.disabled = true;
        btn.textContent = 'Suppression…';
        send('session:remove', { number: num });
      };
      row.appendChild(btn);
      box.appendChild(row);
    });
  }

  function addLog(line) {
    var el = $('logs');
    if (!el) return;
    var lines = (el.textContent ? el.textContent.split('\n') : []);
    lines.push(line);
    if (lines.length > 200) lines = lines.slice(-200);
    el.textContent = lines.join('\n');
    el.scrollTop = el.scrollHeight;
  }

  function refreshBattery() {
    var Svc = getBotService();
    if (!Svc) { if ($('bat-state')) $('bat-state').textContent = 'n/a'; return; }
    Svc.isBatteryExempt().then(function (r) {
      if ($('bat-state')) {
        $('bat-state').textContent = r.exempt ? 'Autorisé' : 'Restreint';
        $('bat-state').style.color = r.exempt ? 'var(--ok)' : 'var(--warn)';
      }
    }).catch(function () { if ($('bat-state')) $('bat-state').textContent = '?'; });
  }

  function showTips() {
    var Svc = getBotService();
    if (!Svc) { if ($('tips')) $('tips').textContent = TIPS.other; return; }
    Svc.deviceInfo().then(function (d) {
      var m = d.manufacturer || '';
      var k = /xiaomi|redmi|poco/.test(m) ? 'xiaomi' : /tecno|infinix|itel|transsion/.test(m) ? 'tecno' : /samsung/.test(m) ? 'samsung' : 'other';
      if ($('tips')) $('tips').textContent = TIPS[k];
    }).catch(function () { if ($('tips')) $('tips').textContent = TIPS.other; });
  }

  // ---- Navigation par onglets ----
  function setupTabs() {
    var navButtons = document.querySelectorAll('.app-nav .nav-item');
    var tabViews = document.querySelectorAll('.tab-view');

    navButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-target');

        navButtons.forEach(function (b) { b.classList.remove('active'); });
        tabViews.forEach(function (v) { v.hidden = true; });

        btn.classList.add('active');
        var targetView = $(targetId);
        if (targetView) targetView.hidden = false;
      });
    });
  }

  // ---- Gestion du thème sombre / clair ----
  function setupTheme() {
    var currentTheme = store.get('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);
    updateThemeBtn(currentTheme);

    var themeBtn = $('btn-theme');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var nextTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', nextTheme);
        store.set('theme', nextTheme);
        updateThemeBtn(nextTheme);
      });
    }
  }

  function updateThemeBtn(theme) {
    var btn = $('btn-theme');
    if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  // ---- Rendu du Catalogue des fonctionnalités ----
  function renderFeatures(filterCat, searchQuery) {
    var grid = $('features-grid');
    if (!grid) return;
    grid.innerHTML = '';

    var cat = filterCat || 'all';
    var q = (searchQuery || '').toLowerCase().trim();

    var filtered = FEATURES_CATALOG.filter(function (f) {
      var matchCat = (cat === 'all' || f.cat === cat);
      var matchQuery = (!q || f.name.toLowerCase().indexOf(q) !== -1 || f.desc.toLowerCase().indexOf(q) !== -1);
      return matchCat && matchQuery;
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="muted" style="grid-column: 1/-1; text-align: center; padding: 20px;">Aucune commande trouvée.</div>';
      return;
    }

    filtered.forEach(function (f) {
      var card = document.createElement('div');
      card.className = 'feature-card';

      var header = document.createElement('div');
      header.className = 'feature-header';

      var name = document.createElement('span');
      name.className = 'feature-name';
      name.textContent = f.name;

      var catBadge = document.createElement('span');
      catBadge.className = 'feature-cat';
      catBadge.textContent = (f.cat || 'divers').toUpperCase();

      header.appendChild(name);
      header.appendChild(catBadge);

      var desc = document.createElement('div');
      desc.className = 'feature-desc';
      desc.textContent = f.desc;

      card.appendChild(header);
      card.appendChild(desc);

      if (f.statusText) {
        var statusBadge = document.createElement('span');
        statusBadge.className = 'feature-status ' + (f.status || 'dispo');
        statusBadge.textContent = f.statusText;
        card.appendChild(statusBadge);
      }

      grid.appendChild(card);
    });
  }

  function setupFeaturesView() {
    renderFeatures('all', '');

    var chips = document.querySelectorAll('.chip');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (c) { c.classList.remove('active'); });
        chip.classList.add('active');
        var selectedCat = chip.getAttribute('data-cat');
        var q = $('feat-search') ? $('feat-search').value : '';
        renderFeatures(selectedCat, q);
      });
    });

    var searchInput = $('feat-search');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        var activeChip = document.querySelector('.chip.active');
        var cat = activeChip ? activeChip.getAttribute('data-cat') : 'all';
        renderFeatures(cat, searchInput.value);
      });
    }
  }

  // ---- Google Play Billing ----
  function setupBilling() {
    var Billing = getBillingPlugin();
    if (!Billing) {
      if ($('price-monthly')) $('price-monthly').textContent = 'Google Play';
      if ($('price-yearly')) $('price-yearly').textContent = 'Google Play';
    } else {
      Billing.queryProducts().then(function (res) {
        if (res && res.products && res.products.length) {
          res.products.forEach(function (p) {
            if (p.productId === 'djousse_premium_monthly' && $('price-monthly')) {
              $('price-monthly').textContent = p.price || p.title || 'In-App';
            }
            if (p.productId === 'djousse_premium_yearly' && $('price-yearly')) {
              $('price-yearly').textContent = p.price || p.title || 'In-App';
            }
          });
        }
      }).catch(function (e) {
        uiLog('Billing queryProducts err: ' + e);
      });
    }

    var btnMonthly = $('btn-buy-monthly');
    if (btnMonthly) {
      btnMonthly.onclick = function () {
        var Billing = getBillingPlugin();
        if (!Billing) {
          toast('Facturation Google Play indisponible hors appli', 'warn');
          return;
        }
        Billing.purchase({ productId: 'djousse_premium_monthly' }).then(function () {
          toast('Transaction initialisée', 'ok');
        }).catch(function (err) {
          toast(err && err.message ? err.message : 'Google Play Billing : Bientôt disponible', 'warn');
        });
      };
    }

    var btnYearly = $('btn-buy-yearly');
    if (btnYearly) {
      btnYearly.onclick = function () {
        var Billing = getBillingPlugin();
        if (!Billing) {
          toast('Facturation Google Play indisponible hors appli', 'warn');
          return;
        }
        Billing.purchase({ productId: 'djousse_premium_yearly' }).then(function () {
          toast('Transaction initialisée', 'ok');
        }).catch(function (err) {
          toast(err && err.message ? err.message : 'Google Play Billing : Bientôt disponible', 'warn');
        });
      };
    }

    var btnRestore = $('btn-restore-purchases');
    if (btnRestore) {
      btnRestore.onclick = function () {
        var Billing = getBillingPlugin();
        if (!Billing) {
          toast('Google Play Billing indisponible', 'warn');
          return;
        }
        btnRestore.disabled = true;
        btnRestore.textContent = 'Restauration…';
        Billing.restorePurchases().then(function (res) {
          btnRestore.disabled = false;
          btnRestore.textContent = 'Restaurer mes achats (Google Play)';
          if (res && res.premium) {
            toast('Abonnement Premium restauré avec succès !', 'ok');
          } else {
            toast('Aucun abonnement actif trouvé sur ce compte Google Play.', 'warn');
          }
        }).catch(function (e) {
          btnRestore.disabled = false;
          btnRestore.textContent = 'Restaurer mes achats (Google Play)';
          toast('Restauration impossible : ' + (e && e.message ? e.message : e), 'err');
        });
      };
    }
  }

  // ---- Navigation Android (Bouton Retour) ----
  function setupBackButton() {
    var cap = window.Capacitor;
    if (!cap) return;
    var AppPlugin = (cap.Plugins && cap.Plugins.App) || (typeof cap.registerPlugin === 'function' ? cap.registerPlugin('App') : null);
    if (AppPlugin && typeof AppPlugin.addListener === 'function') {
      AppPlugin.addListener('backButton', function () {
        var sheet = $('more-sheet');
        if (sheet && !sheet.hidden) {
          sheet.hidden = true;
          return;
        }
        var activeTab = document.querySelector('.tab-view:not([hidden])');
        if (activeTab && activeTab.id !== 'view-dashboard') {
          var homeNavBtn = document.querySelector('.nav-item[data-target="view-dashboard"]');
          if (homeNavBtn) homeNavBtn.click();
          return;
        }
        if (AppPlugin.minimizeApp) AppPlugin.minimizeApp();
      });
    }
  }

  // ---- FAQ Accordeon ----
  function setupFAQ() {
    var faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(function (item) {
      var title = item.querySelector('.faq-title');
      if (title) {
        title.addEventListener('click', function () {
          item.classList.toggle('open');
        });
      }
    });
  }

  // ---- Démarrage du moteur ----
  var booted = false;
  async function boot() {
    if (booted) return;
    booted = true;
    refreshBattery(); showTips();

    var NodeJS = getNodeJS();
    if (!NodeJS) {
      for (var retries = 0; retries < 10 && !NodeJS; retries++) {
        await new Promise(function (r) { setTimeout(r, 200); });
        NodeJS = getNodeJS();
      }
    }

    if (!NodeJS) {
      setBadge('Aperçu hors appli', 'warn');
      return;
    }

    setBadge('Jumelage requis', 'warn');

    on('node:ready', function (p) {
      uiLog('NODE PRET');
      send('bot:status:get'); send('bot:logs:get');
    });
    on('bot:status', render);
    on('bot:sessions', function (p) { renderSessions(p && p.sessions ? p.sessions : []); });
    on('session:removed', function (p) {
      addLog('Session supprimée : +' + (p && p.number));
      send('sessions:list');
    });
    on('bot:log', function (p) { if (p.line) addLog(p.line); });
    on('bot:logs', function (p) { if ($('logs')) $('logs').textContent = (p.lines || []).join('\n'); });
    on('pair:code', function (p) {
      clearTimeout(pairTimer);
      if ($('code')) $('code').textContent = p.code;
      var cb = $('code-box'); if (cb) cb.hidden = false;
      if ($('pair-msg')) $('pair-msg').textContent = 'Code généré pour +' + (p.number || '') + ' — saisissez-le dans WhatsApp.';
      if ($('btn-pair')) $('btn-pair').disabled = false;
    });
    on('pair:error', function (p) {
      clearTimeout(pairTimer);
      if ($('pair-msg')) $('pair-msg').textContent = p.message || 'Erreur.';
      if ($('btn-pair')) $('btn-pair').disabled = false;
    });

    var Svc = getBotService();
    try { if (Svc) { await Svc.requestNotifications(); await Svc.start(); } } catch (e) {}
    try {
      await NodeJS.start({ nodeDir: 'nodejs', script: 'main.cjs' });
    } catch (e) {}
    try { if (NodeJS.whenReady) { await NodeJS.whenReady(); } } catch (e) {}
    send('bot:status:get'); send('sessions:list'); send('bot:logs:get');
  }

  // ---- Initialisation globale ----
  var pairTimer = null;
  function init() {
    setupTheme();
    setupTabs();
    setupFeaturesView();
    setupBilling();
    setupBackButton();
    setupFAQ();

    COUNTRIES.forEach(function (c) {
      var o = document.createElement('option'); o.value = c.dial; o.textContent = c.name + ' (+' + c.dial + ')';
      if ($('country')) $('country').appendChild(o);
    });
    if ($('country')) {
      var savedCountry = store.get('country');
      $('country').value = savedCountry || '237';
      $('country').onchange = function () { store.set('country', $('country').value); };
    }

    if ($('accept')) $('accept').onchange = function () { if ($('btn-accept')) $('btn-accept').disabled = !$('accept').checked; };
    if ($('btn-accept')) $('btn-accept').onclick = function () {
      store.set('accepted', '1');
      var sw = $('s-warn'); if (sw) sw.hidden = true;
      boot();
    };

    if ($('btn-service-toggle')) {
      $('btn-service-toggle').onclick = function () {
        var Svc = getBotService();
        if (Svc) {
          Svc.start().then(function () {
            toast('Service DJOUSSE TECH démarré avec succès.', 'ok');
            refreshBattery();
            send('bot:status:get');
          }).catch(function (e) { toast('Erreur : ' + e, 'err'); });
        }
      };
    }

    if ($('btn-bat')) $('btn-bat').onclick = function () { var Svc = getBotService(); if (Svc) Svc.requestBatteryExemption().catch(function () {}); };
    if ($('btn-auto')) $('btn-auto').onclick = function () { var Svc = getBotService(); if (Svc) Svc.openAutoStartSettings().catch(function () {}); };
    if ($('btn-sessions-refresh')) $('btn-sessions-refresh').onclick = function () { send('sessions:list'); };

    if ($('btn-pair')) {
      $('btn-pair').onclick = function () {
        var num = buildNumber($('country').value, $('num').value);
        if (num.length < 8 || num.length > 15) {
          if ($('pair-msg')) $('pair-msg').textContent = 'Numéro invalide. Vérifiez le pays et le numéro.';
          return;
        }
        $('btn-pair').disabled = true;
        if ($('code')) $('code').textContent = '••••-••••';
        var cb = $('code-box'); if (cb) cb.hidden = false;
        if ($('pair-msg')) $('pair-msg').textContent = 'Génération du code pour +' + num + '…';

        send('pair:request', { number: num });
        send('bot:status:get');
        clearTimeout(pairTimer);
        pairTimer = setTimeout(function () {
          if ($('code') && $('code').textContent.indexOf('•') !== -1) {
            if ($('pair-msg')) $('pair-msg').textContent = 'Connexion en cours… Veuillez vérifier votre connexion ou réessayer.';
            $('btn-pair').disabled = false;
            send('bot:logs:get');
          }
        }, 45000);
      };
    }

    if ($('btn-copy')) {
      $('btn-copy').onclick = function () {
        var t = $('code') ? $('code').textContent : '';
        if (navigator.clipboard) {
          navigator.clipboard.writeText(t).then(function () {
            toast('Code copié dans le presse-papier !', 'ok');
          });
        }
      };
    }

    if ($('btn-reset')) {
      $('btn-reset').onclick = function () {
        if (confirm('Supprimer la session WhatsApp de ce téléphone ?')) send('session:reset');
      };
    }

    if ($('btn-delete-data')) {
      $('btn-delete-data').onclick = function () {
        if (confirm('Supprimer définitivement toutes les données locales et sessions de votre téléphone ?')) {
          send('session:reset');
          localStorage.clear();
          toast('Données locales réinitialisées.', 'ok');
          window.location.reload();
        }
      };
    }

    if ($('btn-view-privacy')) {
      $('btn-view-privacy').onclick = function () {
        window.open('https://beaute-gar-djousse-tech-md-web.vercel.app/politique-de-confidentialite.html', '_system');
      };
    }

    if ($('btn-view-terms')) {
      $('btn-view-terms').onclick = function () {
        window.open('https://beaute-gar-djousse-tech-md-web.vercel.app/conditions-generales.html', '_system');
      };
    }

    if ($('btn-view-mentions')) {
      $('btn-view-mentions').onclick = function () {
        window.open('https://beaute-gar-djousse-tech-md-web.vercel.app/mentions-legales.html', '_system');
      };
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        refreshBattery();
        send('bot:status:get');
        send('sessions:list');
      }
    });

    if (store.get('accepted') === '1') {
      var sw = $('s-warn'); if (sw) sw.hidden = true;
      boot();
    } else {
      var sw = $('s-warn'); if (sw) sw.hidden = false;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
