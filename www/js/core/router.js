(function () {
  'use strict';
  var MAIN_TABS = ['home','groups','modules','logs','premium'];
  var stack = []; // history of {type:'tab'|'page'|'sidebar', id}
  var activeTab = 'home';
  var activePage = null; // overlay page like connect/settings/profile...
  var sidebarOpen = false;
  var backHandlerBound = false;

  function $(s,r){ return (r||document).querySelector(s); }
  function $$(s,r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); }

  function isMainTab(id){ return MAIN_TABS.indexOf(id) !== -1; }

  function applyUI() {
    $$('.screen').forEach(function(el){
      var id = el.id.replace('screen-','');
      var show = false;
      if (activePage) show = (id === activePage);
      else show = (id === activeTab);
      el.classList.toggle('active', !!show);
    });
    $$('.nav-item[data-screen], .nav-tab[data-screen]').forEach(function(el){
      el.classList.toggle('active', el.dataset.screen === activeTab);
    });
    var sidebar = $('#appSidebar');
    var overlay = $('#sidebarOverlay');
    var ham = $('#btnHamburger');
    if (sidebar) sidebar.classList.toggle('open', sidebarOpen);
    if (overlay) overlay.classList.toggle('show', sidebarOpen);
    if (ham) ham.setAttribute('aria-expanded', sidebarOpen ? 'true' : 'false');
    document.body.classList.toggle('sidebar-open', !!sidebarOpen);
    if (window.DJStore) {
      window.DJStore.set('ui.activeTab', activeTab);
      window.DJStore.set('ui.overlayPage', activePage);
      window.DJStore.set('ui.sidebarOpen', sidebarOpen);
    }
  }

  function pushState(entry) {
    stack.push(entry);
    if (stack.length > 50) stack.shift();
  }

  function goTab(id, opts) {
    opts = opts || {};
    if (!isMainTab(id)) { goPage(id, opts); return; }
    activeTab = id;
    activePage = null;
    if (!opts.fromHistory) pushState({type:'tab', id:id});
    applyUI();
    var c = $('#content'); if (c) c.scrollTop = 0;
  }

  function goPage(id, opts) {
    opts = opts || {};
    // pages are screens not in bottom nav or special sidebar pages
    var screen = document.getElementById('screen-' + id);
    if (screen) {
      activePage = id;
      if (!opts.fromHistory) pushState({type:'page', id:id});
      applyUI();
      var c = $('#content'); if (c) c.scrollTop = 0;
      return;
    }
    // sidebar-only page not yet implemented as screen - show placeholder
    activePage = 'secondary-page';
    var title = $('#secondaryPageTitle');
    var body = $('#secondaryPageBody');
    if (title) title.textContent = opts.title || id;
    if (body) body.innerHTML = '<div class="empty">Cette section est en cours de préparation ou non câblée au runtime. Aucune donnée fictive n\'est affichée.</div>';
    if (!opts.fromHistory) pushState({type:'page', id:'secondary-page', meta:{title:opts.title||id}});
    applyUI();
    var c2 = $('#content'); if (c2) c2.scrollTop = 0;
  }

  function openSidebar() { sidebarOpen = true; applyUI(); var sb=$('#appSidebar'); if(sb) sb.focus && sb.focus(); }
  function closeSidebar() { sidebarOpen = false; applyUI(); }

  function back() {
    if (sidebarOpen) { closeSidebar(); return true; }
    // close modal overlays if any
    var modal = document.querySelector('.dj-modal.show');
    if (modal) { modal.classList.remove('show'); modal.setAttribute('aria-hidden','true'); if (window.currentProtectionJid !== undefined) window.currentProtectionJid = null; return true; }
    if (activePage) {
      // pop pages until we reach a tab or home
      stack.pop(); // current
      // find previous tab
      var prev = null;
      for (var i = stack.length - 1; i >= 0; i--) { if (stack[i].type === 'tab') { prev = stack[i]; break; } }
      activePage = null;
      activeTab = prev ? prev.id : 'home';
      applyUI();
      var c = $('#content'); if (c) c.scrollTop = 0;
      return true;
    }
    // on main tab: if not home go home, else return false (let system handle)
    if (activeTab !== 'home') { goTab('home'); return true; }
    return false;
  }

  function bindBackButton() {
    if (backHandlerBound) return;
    backHandlerBound = true;
    var App = window.DJBridge && window.DJBridge.getAppPlugin ? window.DJBridge.getAppPlugin() : null;
    if (App && App.addListener) {
      try {
        App.addListener('backButton', function () {
          var handled = back();
          if (!handled) {
            // on home: minimize/exit gracefully - do not kill runtime abruptly
            if (App.minimizeApp) { try { App.minimizeApp(); } catch(e){} }
            else if (App.exitApp) { /* avoid abrupt exit; prefer minimize */ try { App.exitApp(); } catch(e){} }
          }
        });
      } catch (e) { console.warn('[router] backButton listener failed', e); }
    }
    // browser fallback
    window.addEventListener('popstate', function(){ back(); });
  }

  function init() {
    // wire nav items
    $$('.nav-item[data-screen], .nav-tab[data-screen]').forEach(function(btn){
      btn.addEventListener('click', function(){ goTab(btn.dataset.screen); });
    });
    // wire data-go
    $$('[data-go]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var target = btn.dataset.go;
        if (target === 'sidebar-close') { closeSidebar(); return; }
        closeSidebar();
        if (isMainTab(target)) goTab(target);
        else goPage(target, { title: btn.dataset.pageTitle || btn.textContent.trim() });
      });
    });
    // sidebar controls
    var ham = $('#btnHamburger');
    if (ham) ham.addEventListener('click', function(){ sidebarOpen ? closeSidebar() : openSidebar(); });
    var closeBtn = $('#btnCloseSidebar');
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    var ov = $('#sidebarOverlay');
    if (ov) ov.addEventListener('click', closeSidebar);
    bindBackButton();
    applyUI();
  }

  // compatibility
  window.go = function(id){ if (isMainTab(id)) goTab(id); else goPage(id); };
  window.DJRouter = { init:init, goTab:goTab, goPage:goPage, openSidebar:openSidebar, closeSidebar:closeSidebar, back:back, getActiveTab:function(){return activeTab;}, getActivePage:function(){return activePage;} };
})();
