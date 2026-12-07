/* Registre central des destinations (source unique de verite pour la navigation).
   - Mobile (<600px) : barre basse flottante a 4 onglets (Accueil, Groupes, Commandes, Auto).
   - Medium (600-899px) : rail lateral compact (meme liste, en icones).
   - Large (>=900px) : menu lateral permanent.
   La feuille « Plus » n'est plus utilisee sur mobile : les destinations
   secondaires vivent dans le menu lateral. Les fonctions openPlus/closePlus
   sont conservees pour la compatibilite (DJNavBack, DJPlusSheet). */
(function () {
  'use strict';
  var ROUTES = [
    { id: 'home', label: 'Accueil', icon: 'house', tab: true, tabOrder: 1, side: 1 },
    { id: 'modules', label: 'Commandes', short: 'Commandes', icon: 'terminal', tab: true, tabOrder: 3, side: 2 },
    { id: 'groups', label: 'Groupes', short: 'Groupes', icon: 'users', tab: true, tabOrder: 2, side: 3, desc: 'Choisir où le bot peut répondre' },
    { id: 'automations', label: 'Automatisations', short: 'Auto', icon: 'zap', tab: true, tabOrder: 4, side: 4, desc: 'Réponses automatiques et réglages du bot' },
    { id: 'connect', label: 'Connexion WhatsApp', icon: 'link', side: 5, badge: 'Nouveau', desc: 'Connecter votre compte WhatsApp' },
    { id: 'jarvis', label: 'Jarvis', icon: 'bot', side: 6, badge: 'IA', desc: 'Votre assistant IA personnel' },
    { id: 'extensions', label: 'Outils', icon: 'puzzle', side: 7, desc: 'Fonctions installées sur votre bot' },
    { id: 'communities', label: 'Communautés', icon: 'globe', side: 8, desc: 'Communautés de votre compte WhatsApp' },
    { id: 'channels', label: 'Chaînes WhatsApp', icon: 'megaphone', side: 9, desc: 'Les chaînes que suit votre bot' },
    { id: 'premium', label: 'Premium', icon: 'crown', side: 10, desc: 'Formules et abonnements (bientôt disponibles)' },
    { id: 'logs', label: 'Activité', icon: 'activity', side: 11, desc: 'Ce que votre assistant a fait récemment' },
    { id: 'settings', label: 'Paramètres', icon: 'settings', side: 12, desc: 'Compte, bot, confidentialité, aide et à propos' }
  ];
  function icon(n, s) { return window.DJIcon ? window.DJIcon(n, s || 22) : ''; }
  function openPlus() { var s = document.getElementById('plusSheet'); if (s) { s.classList.add('show'); s.setAttribute('aria-hidden', 'false'); } }
  function closePlus() {
    var s = document.getElementById('plusSheet');
    if (!s || !s.classList.contains('show')) return;
    s.classList.remove('show'); s.setAttribute('aria-hidden', 'true');
  }

  function tabBtn(r) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav-item' + (r.id === 'home' ? ' active' : '');
    b.setAttribute('data-screen', r.id);
    b.setAttribute('aria-label', r.label);
    b.innerHTML = '<span>' + icon(r.icon, 20) + '</span><span>' + (r.short || r.label) + '</span>';
    return b;
  }
  function sideBtn(r) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'nav-item' + (r.id === 'home' ? ' active' : '');
    b.setAttribute('data-screen', r.id);
    b.innerHTML = '<span class="dt-side-icon">' + icon(r.icon, 19) + '</span><span>' + r.label + '</span>'
      + (r.badge ? '<span class="dt-side-badge">' + r.badge + '</span>' : '');
    return b;
  }

  function build() {
    var bottom = document.getElementById('bottomNav');
    if (bottom) {
      bottom.innerHTML = '';
      ROUTES.filter(function (r) { return r.tab; })
        .sort(function (a, b2) { return (a.tabOrder || 0) - (b2.tabOrder || 0); })
        .forEach(function (r) { bottom.appendChild(tabBtn(r)); });
    }
    var side = document.getElementById('dtSideNav');
    if (side) {
      side.innerHTML = '';
      ROUTES.filter(function (r) { return r.side; })
        .sort(function (a, b2) { return a.side - b2.side; })
        .forEach(function (r) { side.appendChild(sideBtn(r)); });
    }
    var closeBtn = document.getElementById('btnClosePlus');
    var backdrop = document.getElementById('plusBackdrop');
    if (closeBtn) closeBtn.addEventListener('click', closePlus);
    if (backdrop) backdrop.addEventListener('click', closePlus);
    /* Delegation de secours : fonctionne meme si le script principal a lie
       ses boutons avant la generation de ces conteneurs. */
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
