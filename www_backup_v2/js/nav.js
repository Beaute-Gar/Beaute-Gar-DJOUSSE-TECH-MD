/* Registre central des destinations (source unique de verite pour la navigation).
   - Mobile (<600px) : barre basse = destinations primaires + bouton Plus (feuille).
   - Medium (600-899px) : rail lateral compact (cette meme liste, en icones).
   - Large (>=900px) : barre laterale complete.
   Aucune destination n'apparait deux fois dans le meme niveau de navigation. */
(function () {
  'use strict';
  var ROUTES = [
    { id: 'home', label: 'Accueil', icon: 'house', where: 'primary' },
    { id: 'connect', label: 'Connexion WhatsApp', short: 'Connexion', icon: 'link', where: 'more', desc: 'Connecter votre compte WhatsApp' },
    { id: 'modules', label: 'Commandes', icon: 'terminal', where: 'primary' },
    { id: 'groups', label: 'Groupes', icon: 'users', where: 'primary' },
    { id: 'automations', label: 'Automatisations', short: 'Auto', icon: 'zap', where: 'primary' },
    { id: 'extensions', label: 'Outils', icon: 'puzzle', where: 'more', desc: 'Fonctions installées sur votre bot' },
    { id: 'communities', label: 'Communautés', icon: 'globe', where: 'more', desc: 'Communautés de votre compte WhatsApp' },
    { id: 'channels', label: 'Chaînes WhatsApp', icon: 'megaphone', where: 'more', desc: 'Les chaînes que suit votre bot' },
    { id: 'premium', label: 'Premium', icon: 'crown', where: 'more', desc: 'Formules et abonnements (bientôt disponibles)' },
    { id: 'logs', label: 'Activité', icon: 'activity', where: 'more', desc: 'Ce que votre assistant a fait récemment' },
    { id: 'settings', label: 'Paramètres', icon: 'settings', where: 'more', desc: 'Compte, bot, confidentialité, aide et à propos' }
  ];
  function icon(n, s) { return window.DJIcon ? window.DJIcon(n, s || 22) : ''; }
  function openPlus() { var s = document.getElementById('plusSheet'); if (s) { s.classList.add('show'); s.setAttribute('aria-hidden', 'false'); } }
  function closePlus() {
    var s = document.getElementById('plusSheet');
    if (!s || !s.classList.contains('show')) return;
    var p = s.querySelector('.plus-panel');
    if (p && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('reduce-motion')) {
      p.classList.add('dt-sheet-close');
      var back = s.querySelector('.plus-backdrop'); if (back) back.classList.add('dt-fade-close');
      setTimeout(function () {
        s.classList.remove('show'); s.setAttribute('aria-hidden', 'true');
        p.classList.remove('dt-sheet-close'); if (back) back.classList.remove('dt-fade-close');
      }, 290);
    } else {
      s.classList.remove('show'); s.setAttribute('aria-hidden', 'true');
    }
  }

  function navBtn(r, sidebar) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav-item' + (r.id === 'home' ? ' active' : '');
    b.setAttribute('data-screen', r.id);
    if (sidebar) b.innerHTML = '<span class="dt-side-icon">' + icon(r.icon, 20) + '</span><span>' + r.label + '</span>';
    else b.innerHTML = '<span>' + icon(r.icon, 22) + '</span><span>' + (r.short || r.label) + '</span>';
    return b;
  }

  function build() {
    var bottom = document.getElementById('bottomNav');
    if (bottom) {
      bottom.innerHTML = '';
      ROUTES.filter(function (r) { return r.where === 'primary'; }).forEach(function (r) { bottom.appendChild(navBtn(r, false)); });
      var plus = document.createElement('button');
      plus.type = 'button'; plus.className = 'nav-item'; plus.id = 'navPlusBtn';
      plus.setAttribute('aria-label', 'Plus de destinations');
      plus.innerHTML = '<span>' + icon('layout-grid', 22) + '</span><span>Plus</span>';
      plus.addEventListener('click', openPlus);
      bottom.appendChild(plus);
    }
    var side = document.getElementById('dtSideNav');
    if (side) {
      side.innerHTML = '';
      ROUTES.forEach(function (r) { side.appendChild(navBtn(r, true)); });
    }
    var list = document.getElementById('plusList');
    if (list) {
      list.innerHTML = '';
      ROUTES.filter(function (r) { return r.where === 'more'; }).forEach(function (r) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'module';
        b.innerHTML = '<span class="module-ico">' + icon(r.icon, 20) + '</span><span class="module-info"><b>' + r.label + '</b><small>' + (r.desc || '') + '</small></span>';
        b.addEventListener('click', function () { closePlus(); if (window.DJApp && window.DJApp.go) window.DJApp.go(r.id); });
        list.appendChild(b);
      });
    }
    var closeBtn = document.getElementById('btnClosePlus');
    var backdrop = document.getElementById('plusBackdrop');
    if (closeBtn) closeBtn.addEventListener('click', closePlus);
    if (backdrop) backdrop.addEventListener('click', closePlus);
    /* Delegation de secours : si le script principal a lie ses boutons avant
       la generation, ces conteneurs restent fonctionnels. */
    [bottom, side].forEach(function (box) {
      if (!box) return;
      box.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('[data-screen]') : null;
        if (t && window.DJApp && window.DJApp.go) window.DJApp.go(t.getAttribute('data-screen'));
      });
    });
    window.DJPlusSheet = { open: openPlus, close: closePlus };
    window.DJRoutes = ROUTES;
  }

  if (document.getElementById('bottomNav')) build();
  else document.addEventListener('DOMContentLoaded', build);
})();
