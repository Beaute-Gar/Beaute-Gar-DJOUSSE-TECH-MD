/* Assistant DJOUSSE TECH — aide locale + diagnostic reel + assistant en ligne optionnel.
   - Base de connaissances locale (fonctionne hors ligne, aucune donnee envoyee).
   - Diagnostic : construit uniquement a partir des etats reels recus du moteur
     (statistiques, evenements, stockage) et du service Android (appareil/service).
   - Le mode en ligne reste signale comme indisponible tant qu'aucun service
     distant n'est relie au moteur. Les questions sont traitees localement. */
(function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>\"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function icon(n, s) { return window.DJIcon ? window.DJIcon(n, s || 20) : ''; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function fmtBytes(n) { n = Number(n || 0); if (!n) return '0 o'; const u = ['o', 'Ko', 'Mo', 'Go']; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return n.toFixed(i === 0 ? 0 : 1) + ' ' + u[i]; }

  var ARTICLES = [
    {
      id: 'demarrage', cat: 'Démarrage', title: 'Démarrer et connecter votre bot',
      summary: 'Le parcours complet, de l’installation à la première réponse du bot.',
      steps: [
        'Installez DJOUSSE TECH MD sur ce téléphone, puis ouvrez l’application.',
        'Sur l’écran d’accueil, touchez « Démarrer » et attendez que votre assistant soit prêt.',
        'Allez dans « Connexion WhatsApp », choisissez votre pays et saisissez votre numéro.',
        'Touchez « Obtenir le code de connexion ». Sur votre téléphone principal : WhatsApp → Appareils connectés → Associer un appareil → Associer avec un numéro de téléphone, puis saisissez le code à 8 caractères.',
        'Revenez sur l’accueil : l’état passe à « Connecté ». Testez en envoyant .menu dans un groupe autorisé.'
      ],
      action: { label: 'Ouvrir la connexion WhatsApp', kind: 'go', target: 'connect' }
    },
    {
      id: 'whatsapp-code', cat: 'Connexion WhatsApp', title: 'Se connecter avec le code à 8 caractères',
      summary: 'Comment obtenir le code, où le saisir, et que faire s’il expire.',
      steps: [
        'Dans l’écran Connexion, saisissez votre numéro complet (indicatif + numéro).',
        'Touchez « Obtenir le code de connexion » et patientez quelques secondes.',
        'Sur votre téléphone principal : WhatsApp → Paramètres → Appareils connectés → Associer un appareil → Associer avec un numéro de téléphone.',
        'Saisissez le code affiché (format XXXX-XXXX). Le bouton Copier évite les erreurs de recopie.',
        'Si le code expire, attendez quelques minutes puis demandez-en un nouveau. La connexion est ensuite conservée : inutile de recommencer à chaque ouverture.'
      ],
      action: { label: 'Ouvrir la connexion WhatsApp', kind: 'go', target: 'connect' }
    },
    {
      id: 'bot-demarre-plus', cat: 'Diagnostic', title: 'Mon bot ne démarre plus',
      summary: 'Vérifications dans l’ordre : démarrage, notifications, batterie, puis Activité.',
      steps: [
        'Sur l’accueil, touchez « Démarrer » et attendez quelques secondes.',
        'Vérifiez que la notification du bot est visible : elle indique que le bot tourne.',
        'Si le bot s’arrête pendant la nuit, suivez le guide « Garder le bot actif » : autorisez le fonctionnement en continu et le démarrage au redémarrage.',
        'Ouvrez l’Activité (Accueil → Activité) pour voir ce que le bot a fait récemment.',
        'Si rien ne fonctionne, touchez « Redémarrer » sur l’accueil. Le problème persiste ? Préparez un rapport depuis Signaler un problème.'
      ],
      action: { label: 'Ouvrir le diagnostic', kind: 'page', target: 'diagnostic' }
    },
    {
      id: 'groupes', cat: 'Groupes', title: 'Choisir où le bot répond',
      summary: 'Par défaut, le bot ignore les groupes. Vous choisissez précisément où il a le droit d’agir.',
      steps: [
        'Ouvrez Mes Groupes, puis touchez « Actualiser » une fois le bot connecté.',
        'Activez les groupes où le bot doit répondre. Les autres restent ignorés.',
        'Ouvrez « Protections » sur un groupe pour régler anti-lien, anti-spam et messages de bienvenue.',
        'Choisissez un profil (Maximale, Standard, Minimal) pour tout régler en un toucher.'
      ],
      action: { label: 'Ouvrir Mes Groupes', kind: 'go', target: 'groups' }
    },
    {
      id: 'commandes', cat: 'Commandes', title: 'Utiliser les commandes du bot',
      summary: 'Liste des commandes, recherche, favoris et lancement direct.',
      steps: [
        'Ouvrez l’onglet Commandes : toutes les commandes disponibles y sont listées avec leur description.',
        'Recherchez par nom ou mot-clé, et marquez vos favorites avec l’étoile.',
        'Le bouton Copier met la commande dans le presse-papiers pour la coller dans WhatsApp.',
        'Vous pouvez aussi lancer une commande directement depuis l’app avec « Lancer une commande » (par exemple .ping).'
      ],
      action: { label: 'Ouvrir le Centre de commandes', kind: 'go', target: 'modules' }
    },
    {
      id: 'automatisations', cat: 'Automatisations', title: 'Comprendre les automatisations',
      summary: 'Ce que les interrupteurs font, et ce qui se règle par groupe.',
      steps: [
        'L’écran Automatisations montre l’état actuel : mode du bot, groupes avec messages de bienvenue et de départ.',
        'Les interrupteurs (lecture automatique, frappe automatique, toujours en ligne…) s’enregistrent tout de suite.',
        'Les messages de bienvenue et de départ se règlent par groupe : Mes Groupes → Protections.',
        'Le mode Personnel limite le bot à votre propre numéro ; le mode Public répond aux membres des groupes autorisés. Changez-le depuis l’accueil.'
      ],
      action: { label: 'Ouvrir les automatisations', kind: 'go', target: 'automations' }
    },
    {
      id: 'batterie', cat: 'Batterie & arrière-plan', title: 'Garder le bot actif',
      summary: 'Sur de nombreux téléphones, le système coupe les applis en arrière-plan. Voici les réglages qui changent tout.',
      steps: [
        'Paramètres → Garder le bot actif → « Autoriser le fonctionnement en continu », puis choisissez « Autoriser » dans l’écran du téléphone.',
        'Activez aussi « Autoriser le démarrage au redémarrage du téléphone » (utile sur Tecno, Infinix, Xiaomi, Samsung…).',
        'Gardez la notification du bot visible : elle indique que le bot tourne. Ne fermez pas l’app depuis les récentes.',
        'Après un redémarrage du téléphone, touchez la notification « Touchez pour relancer le bot ».'
      ],
      action: { label: 'Ouvrir Garder le bot actif', kind: 'page', target: 'operation' }
    },
    {
      id: 'notifications', cat: 'Notifications', title: 'Notifications',
      summary: 'Pourquoi l’app demande les notifications, et comment vérifier.',
      steps: [
        'La notification visible « Votre bot est actif » indique que le bot tourne.',
        'Sur Android 13 et plus récent, accordez les notifications : Paramètres → Notifications → « Activer ».',
        'Touchez « Actualiser l’état » après un changement pour vérifier.',
        'Couper les notifications ne stoppe pas le bot, mais vous prévient moins vite en cas de souci.'
      ],
      action: { label: 'Ouvrir les notifications', kind: 'page', target: 'notifications' }
    },
    {
      id: 'stockage', cat: 'Stockage', title: 'Stockage : ce qui prend de la place',
      summary: 'Et comment nettoyer sans risque.',
      steps: [
        'La page Stockage détaille l’espace utilisé par chaque catégorie.',
        '« Vider les fichiers temporaires » ne supprime que le temporaire : vos connexions et vos données sont conservées.',
        'Si l’espace reste élevé, déconnectez puis reconnectez un appareil pour repartir léger.'
      ],
      action: { label: 'Ouvrir Stockage et données', kind: 'page', target: 'storage' }
    },
    {
      id: 'securite', cat: 'Sécurité', title: 'Sécurité : vos données',
      summary: 'Où sont vos données, et comment protéger votre compte.',
      steps: [
        'Vos données restent sur ce téléphone, dans l’espace privé de l’app.',
        'Une sauvegarde sécurisée de vos connexions est maintenue pour retrouver le bot actif après un souci.',
        'N’installez jamais une version modifiée de l’app : installez uniquement depuis la source officielle.',
        'Pour couper un accès : Appareils connectés → Déconnecter, ou depuis WhatsApp → Appareils connectés sur votre téléphone principal.'
      ],
      action: { label: 'Ouvrir la sécurité', kind: 'page', target: 'security' }
    },
    {
      id: 'faq-ban', cat: 'FAQ', title: 'Mon numéro peut-il être restreint par WhatsApp ?',
      summary: 'Réponse honnête : le risque existe, car le bot n’est pas un client WhatsApp officiel.',
      steps: [
        'Un bot automatisé peut, dans certains cas, entraîner une restriction du numéro par WhatsApp.',
        'Réduisez le risque : pas de démarchage de masse, pas de messages identiques en rafale, respectez les personnes.',
        'Les protections du bot (anti-spam, anti-lien) existent justement pour éviter les abus dans vos groupes.',
        'Aucun réglage de l’app ne peut supprimer ce risque. En cas de restriction, suivez la procédure officielle dans WhatsApp.'
      ],
      action: { label: 'Lire la politique de confidentialité', kind: 'page', target: 'privacy-policy' }
    },
    {
      id: 'faq-update', cat: 'FAQ', title: 'Mettre à jour l’application',
      summary: 'Vos données sont conservées lors d’une mise à jour.',
      steps: [
        'Téléchargez la nouvelle version depuis la page officielle du projet.',
        'Installez-la par-dessus l’existante : vos données sont conservées.',
        'Vérifiez la version dans Paramètres → À propos.',
        'Si l’app semble inhabituelle après la mise à jour, fermez-la complètement puis rouvrez-la.'
      ],
      action: { label: 'Ouvrir À propos', kind: 'page', target: 'about' }
    },
    {
      id: 'glossaire', cat: 'Glossaire', title: 'Les mots importants, simplement',
      summary: 'Quelques mots de l’app, expliqués en français clair.',
      steps: [
        'Connexion : l’association de votre numéro WhatsApp au bot, par code à 8 caractères.',
        'Groupes autorisés : les groupes où le bot a le droit de répondre. Les autres sont ignorés.',
        'Appareil connecté : le compte WhatsApp utilisé par le bot sur ce téléphone.',
        'Mode Public / Mode Personnel : en Public, le bot répond aux membres des groupes autorisés ; en Personnel, seul votre numéro le déclenche.',
        'Fichiers temporaires : des fichiers régénérables. Les vider ne touche ni à vos connexions ni à vos réglages.'
      ],
      action: { label: 'Ouvrir le Centre d’aide', kind: 'page', target: 'help' }
    }
  ];

  var INTENTS = [
    { keys: ['demarr', 'ne demarre', 'arrete', 'bloque', 'crash', 'plantage', 'ne fonctionne plus', 'ne repond'], id: 'bot-demarre-plus', diag: true },
    { keys: ['code', 'jumelage', 'associer', 'appair', 'connecter whatsapp', 'connexion whatsapp'], id: 'whatsapp-code' },
    { keys: ['batterie', 'arriere plan', 'tecno', 'infinix', 'xiaomi', 'samsung', 'veille', 'se coupe', 'se deconnecte'], id: 'batterie' },
    { keys: ['groupe', 'protection', 'anti-', 'anti lien', 'antispam'], id: 'groupes' },
    { keys: ['commande', 'terminal', 'favori', 'historique'], id: 'commandes' },
    { keys: ['automatisation', 'bienvenue', 'mode nuit', 'owner', 'toujours en ligne'], id: 'automatisations' },
    { keys: ['notification'], id: 'notifications' },
    { keys: ['stockage', 'cache', 'espace', 'place'], id: 'stockage' },
    { keys: ['securite', 'confidentialite', 'donnees', 'session', 'confidentiel'], id: 'securite' },
    { keys: ['banni', 'ban', 'risque', 'interdit'], id: 'faq-ban' },
    { keys: ['mettre a jour', 'mise a jour', 'update', 'nouvelle version'], id: 'faq-update' },
    { keys: ['commencer', 'demarrer le bot', 'premiere fois', 'premier lancement', 'installer', 'installation'], id: 'demarrage' }
  ];

  function articleById(id) { for (var i = 0; i < ARTICLES.length; i++) if (ARTICLES[i].id === id) return ARTICLES[i]; return null; }
  var SEARCH_SYNONYMS = {
    connexion: ['connecter', 'lier', 'associer', 'jumelage', 'code'],
    demarrer: ['lancer', 'ouvrir', 'activer', 'arret', 'bloque', 'crash'],
    batterie: ['veille', 'arriere-plan', 'arriere', 'autonomie', 'coupe'],
    groupe: ['protection', 'membre', 'admin', 'lien', 'spam'],
    commande: ['menu', 'executer', 'copier', 'historique'],
    stockage: ['cache', 'espace', 'fichier', 'nettoyer'],
    securite: ['confidentialite', 'donnees', 'numero', 'restriction', 'banni'],
    notification: ['alerte', 'autorisation', 'permission'],
    mise: ['update', 'version', 'actualiser']
  };
  var SEARCH_STOP_WORDS = { comment: 1, pourquoi: 1, quel: 1, quelle: 1, est: 1, mon: 1, ma: 1, mes: 1, le: 1, la: 1, les: 1, un: 1, une: 1, des: 1, du: 1, de: 1, et: 1, ou: 1, dans: 1, avec: 1, pour: 1, sur: 1, moi: 1, svp: 1 };

  function searchArticles(q) {
    var nq = norm(q);
    if (!nq) return ARTICLES.slice();
    var tokens = nq.split(/[^a-z0-9]+/).filter(function (t) { return t.length > 1 && !SEARCH_STOP_WORDS[t]; });
    var expanded = tokens.slice();
    tokens.forEach(function (t) {
      Object.keys(SEARCH_SYNONYMS).forEach(function (key) {
        if (t.indexOf(key) === 0 || key.indexOf(t) === 0) expanded = expanded.concat(SEARCH_SYNONYMS[key]);
      });
    });
    var scored = ARTICLES.map(function (a) {
      var title = norm(a.title), summary = norm(a.summary), category = norm(a.cat);
      var body = norm(a.steps.join(' '));
      var score = 0;
      if (nq.length > 2 && title.indexOf(nq) !== -1) score += 12;
      if (nq.length > 2 && summary.indexOf(nq) !== -1) score += 6;
      tokens.forEach(function (t) {
        if (title.indexOf(t) !== -1) score += 5;
        if (category.indexOf(t) !== -1) score += 4;
        if (summary.indexOf(t) !== -1) score += 3;
        if (body.indexOf(t) !== -1) score += 1;
      });
      expanded.slice(tokens.length).forEach(function (t) {
        if (title.indexOf(t) !== -1) score += 2;
        else if (summary.indexOf(t) !== -1 || category.indexOf(t) !== -1) score += 1;
      });
      return { article: a, score: score };
    }).filter(function (item) { return item.score > 0; });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.map(function (item) { return item.article; });
  }

  function syncCtx() {
    var stats = window.__djStats || {};
    var storage = window.__djStorage || {};
    var status = {};
    try { status = (window.DJApp && window.DJApp.getStatus) ? window.DJApp.getStatus() : {}; } catch (e) {}
    var events = [];
    try { events = (window.DJApp && window.DJApp.getEvents) ? window.DJApp.getEvents() : []; } catch (e) {}
    return { stats: stats, storage: storage, status: status, events: events || [], device: window.__djDeviceInfo || null };
  }
  async function ensureDevice(ctx) {
    if (ctx.device) return ctx.device;
    try {
      var Svc = window.DJApp && window.DJApp.getBotService ? window.DJApp.getBotService() : null;
      if (Svc && Svc.deviceInfo) { ctx.device = await Svc.deviceInfo(); window.__djDeviceInfo = ctx.device; }
    } catch (e) {}
    return ctx.device;
  }

  async function buildDiagnosticList() {
    var ctx = syncCtx();
    await ensureDevice(ctx);
    var st = ctx.stats, status = ctx.status, dev = ctx.device || {};
    var errs = ctx.events.filter(function (e) { return e.level === 'err'; });
    var warns = ctx.events.filter(function (e) { return e.level === 'warn' || e.level === 'err'; });
    var checks = [];
    checks.push(st.engineReady
      ? { label: 'Bot', status: 'ok', detail: 'Prêt — ' + (st.commandsTotal != null ? st.commandsTotal : '—') + ' commandes disponibles' }
      : { label: 'Bot', status: 'warn', detail: 'Démarrage en cours ou arrêté — touchez « Démarrer » sur l’accueil si rien ne se passe' });
    var waState = status.state || st.status || '';
    checks.push(waState === 'connected'
      ? { label: 'Connexion WhatsApp', status: 'ok', detail: 'Connecté' + (status.number ? ' (+' + status.number + ')' : '') }
      : { label: 'Connexion WhatsApp', status: 'warn', detail: 'Non connecté — voir l’écran Connexion WhatsApp' });
    checks.push(dev.serviceRunning === true
      ? { label: 'Bot en arrière-plan', status: 'ok', detail: 'Actif (notification visible)' }
      : (dev.serviceRunning === false
        ? { label: 'Bot en arrière-plan', status: 'warn', detail: 'Arrêté — touchez « Démarrer » sur l’accueil' }
        : { label: 'Bot en arrière-plan', status: 'unknown', detail: 'Information indisponible dans ce contexte' }));
    checks.push(dev.notificationsEnabled === true
      ? { label: 'Notifications', status: 'ok', detail: 'Autorisées' }
      : (dev.notificationsEnabled === false
        ? { label: 'Notifications', status: 'warn', detail: 'Désactivées — Paramètres → Notifications pour les réactiver' }
        : { label: 'Notifications', status: 'unknown', detail: 'Information indisponible dans ce contexte' }));
    checks.push(dev.batteryExempt === true
      ? { label: 'Batterie', status: 'ok', detail: 'Fonctionnement en continu autorisé' }
      : (dev.batteryExempt === false
        ? { label: 'Batterie', status: 'warn', detail: 'Le téléphone peut couper le bot en veille — autorisez le fonctionnement en continu' }
        : { label: 'Batterie', status: 'unknown', detail: 'Information indisponible dans ce contexte' }));
    checks.push(ctx.storage && ctx.storage.totalBytes != null
      ? { label: 'Stockage', status: 'ok', detail: fmtBytes(ctx.storage.totalBytes) + ' utilisés par le bot' }
      : { label: 'Stockage', status: 'unknown', detail: 'Calcul non encore reçu — ouvrez Stockage et données' });
    checks.push(st.sessions != null
      ? { label: 'Appareils connectés', status: st.sessions > 0 ? 'ok' : 'warn', detail: st.sessions > 0 ? (st.sessions + ' appareil(s) connecté(s) sur ce téléphone') : 'Aucun appareil connecté : connexion nécessaire' }
      : { label: 'Appareils connectés', status: 'unknown', detail: 'Information indisponible' });
    checks.push(errs.length
      ? { label: 'Soucis récents', status: 'warn', detail: errs.length + ' souci(s) récemment relevé(s) — ouvrez l’Activité pour en savoir plus' }
      : { label: 'Soucis récents', status: 'ok', detail: warns.length ? ('Aucun souci, ' + warns.length + ' point(s) d’attention') : 'Aucun souci récent relevé' });
    return checks;
  }

  function answerLocal(message, ctx) {
    var nq = norm(message);
    var intent = null;
    for (var i = 0; i < INTENTS.length; i++) {
      for (var k = 0; k < INTENTS[i].keys.length; k++) {
        if (nq.indexOf(norm(INTENTS[i].keys[k])) !== -1) { intent = INTENTS[i]; break; }
      }
      if (intent) break;
    }
    var art = intent ? articleById(intent.id) : null;
    if (!art) {
      var hits = searchArticles(message).slice(0, 4);
      return {
        title: 'Je peux vous aider avec le Centre d’aide',
        intro: 'Je n’ai pas de réponse toute faite à cette question précise, mais ces guides correspondent probablement à votre besoin :',
        facts: [],
        steps: hits.length ? hits.map(function (h) { return h.title + ' — ' + h.summary; }) : ['Essayez de reformuler avec un mot-clé : démarrage, WhatsApp, groupes, commandes, batterie, stockage, sécurité…', 'Ou lancez un diagnostic pour un état réel de votre téléphone.'],
        action: { label: 'Ouvrir le Centre d’aide', kind: 'page', target: 'help' }
      };
    }
    var facts = [];
    if (intent && intent.diag) {
      var st = (ctx && ctx.stats) || {};
      var status = (ctx && ctx.status) || {};
      var errs = ((ctx && ctx.events) || []).filter(function (e) { return e.level === 'err'; });
      facts.push('Bot : ' + (st.engineReady ? 'prêt' : 'pas encore prêt ou arrêté') + '.');
      facts.push('WhatsApp : ' + (status.state === 'connected' ? 'connecté' : 'non connecté') + (status.number ? ' pour le +' + status.number : '') + '.');
      facts.push('Appareils connectés sur ce téléphone : ' + (st.sessions != null ? st.sessions : 'inconnus') + '.');
      facts.push(errs.length ? ('Soucis récents relevés : ' + errs.length + ' (ouvrez l’Activité pour en savoir plus).') : 'Aucun souci récent relevé.');
      if (ctx && ctx.device) facts.push('Bot en arrière-plan : ' + (ctx.device.serviceRunning ? 'actif' : 'arrêté') + ' ; notifications : ' + (ctx.device.notificationsEnabled ? 'activées' : 'désactivées') + ' ; batterie : ' + (ctx.device.batteryExempt ? 'fonctionnement en continu autorisé' : 'le téléphone peut couper le bot en veille') + '.');
    }
    return {
      title: art.title,
      intro: art.summary,
      facts: facts,
      steps: art.steps.slice(),
      action: art.action || null,
      articleId: art.id
    };
  }

  /* ---------------- Chat ---------------- */
  var chatState = { inited: false, history: [] };
  try { chatState.history = JSON.parse(localStorage.getItem('dj_assistant_history') || '[]') || []; } catch (e) { chatState.history = []; }

  function saveHistory() { try { localStorage.setItem('dj_assistant_history', JSON.stringify(chatState.history.slice(-60))); } catch (e) {} }
  function pushMsg(role, html) {
    chatState.history.push({ role: role, html: html, ts: Date.now() });
    saveHistory();
  }
  function bubble(role, html) {
    var d = document.createElement('div');
    d.className = 'assistant-msg ' + role;
    d.innerHTML = html;
    return d;
  }
  function renderAnswer(ans, source) {
    var h = '';
    if (ans.title) h += '<strong class="assistant-title">' + esc(ans.title) + '</strong>';
    if (ans.intro) h += '<p>' + esc(ans.intro) + '</p>';
    if (ans.facts && ans.facts.length) {
      h += '<div class="assistant-facts"><b>Confirmé sur ce téléphone</b><ul>' + ans.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>';
    }
    if (ans.steps && ans.steps.length) {
      h += '<ol class="assistant-steps">' + ans.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
    }
    if (ans.action) h += '<button type="button" class="secondary-btn assistant-action" data-action-label="' + esc(ans.action.label) + '">' + esc(ans.action.label) + '</button>';
    if (source) h += '<div class="assistant-source">' + esc(source) + '</div>';
    return h;
  }
  function bindAnswerAction(btn, ans) {
    if (!ans || !ans.action) return;
    btn.addEventListener('click', function () {
      var a = ans.action;
      try {
        if (a.kind === 'go' && window.DJApp && window.DJApp.go) window.DJApp.go(a.target);
        else if (a.kind === 'page' && window.DJSettings && window.DJSettings.open) window.DJSettings.open(a.target);
        else if (a.kind === 'send' && window.DJApp && window.DJApp.send) {
          if (a.confirm && !window.confirm(a.confirm)) return;
          window.DJApp.send(a.event, a.payload || {});
          if (window.DJApp.notify) window.DJApp.notify(a.label + ' : demande envoyée.');
        }
      } catch (e) {}
    });
  }
  function appendAssistant(html, ans) {
    var box = document.getElementById('assistantMessages');
    if (!box) return null;
    var b = bubble('assistant', html);
    box.appendChild(b);
    pushMsg('assistant', html);
    if (ans) { var btn = b.querySelector('.assistant-action'); if (btn) bindAnswerAction(btn, ans); }
    box.scrollTop = box.scrollHeight;
    return b;
  }
  function appendUser(text) {
    var box = document.getElementById('assistantMessages');
    if (!box) return;
    var b = bubble('user', esc(text));
    box.appendChild(b);
    pushMsg('user', esc(text));
    box.scrollTop = box.scrollHeight;
  }

  var DEFAULT_AI_URL = 'https://djousse-ai.beautegar.workers.dev';

  async function askRemoteAI(text) {
    var box = document.getElementById('assistantMessages');
    var typing = bubble('assistant typing', 'Assistant IA en ligne…');
    if (box) { box.appendChild(typing); box.scrollTop = box.scrollHeight; }
    try {
      var url = '';
      var code = '';
      try {
        url = String(localStorage.getItem('dj_ai_url') || DEFAULT_AI_URL).trim().replace(/\/+$/, '');
        code = String(localStorage.getItem('dj_ai_code') || '').replace(/\s+/g, '');
      } catch (e) { url = DEFAULT_AI_URL; }
      var dtm = '';
      try {
        var P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.DeviceLock;
        if (P && P.getLockState) { var st = await P.getLockState(); dtm = (st && st.deviceId) || ''; }
        if (!code && P && P.getActivationCode) {
          var cr = await P.getActivationCode();
          if (cr && cr.code) {
            code = String(cr.code).replace(/\s+/g, '');
            try { localStorage.setItem('dj_ai_code', code); } catch (e) {}
          }
        }
      } catch (e) {}
      if (!url) throw new Error('URL du service non configurée');
      var dtm = '';
      try {
        var P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.DeviceLock;
        if (P && P.getLockState) { var st = await P.getLockState(); dtm = (st && st.deviceId) || ''; }
      } catch (e) {}
      var ctrl = (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(30000) : undefined;
      var res = await fetch(url + '/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, dtm: dtm, code: code }),
        signal: ctrl,
      });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.reply) throw new Error((data && data.error) || ('HTTP ' + res.status));
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      appendAssistant(renderAnswer({ title: 'Assistant IA', intro: String(data.reply) }, 'Service DJOUSSE TECH (en ligne)' + (data.provider ? ' · ' + data.provider : '')), null);
    } catch (e) {
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      appendAssistant(renderAnswer({
        title: 'Assistant IA indisponible',
        intro: 'Le service en ligne n’a pas répondu (' + esc(String((e && e.message) || e)) + '). Les guides hors-ligne ci-dessus restent valables.',
        steps: ['Vérifiez la connexion Internet et l’URL configurée ci-dessus.', 'Si le code d’activation a changé, recollez-le dans le champ du mode en ligne.'],
      }, 'Mode en ligne'), null);
    }
  }

  async function askAssistant(text) {
    appendUser(text);
    var box = document.getElementById('assistantMessages');
    var typing = bubble('assistant typing', 'Je cherche dans les guides…');
    if (box) { box.appendChild(typing); box.scrollTop = box.scrollHeight; }
    var ctx = syncCtx();
    await ensureDevice(ctx);
    var answer = answerLocal(text, ctx);
    if (typing.parentNode) typing.parentNode.removeChild(typing);
    appendAssistant(renderAnswer(answer, 'Aide intégrée'), answer);
    if (!answer.articleId) {
      var remoteOnNow = false;
      try { remoteOnNow = localStorage.getItem('dj_ai_remote') === '1'; } catch (e) {}
      if (remoteOnNow) await askRemoteAI(text);
    }
  }

  function initChat(container) {
    if (!container) return;
    if (container.dataset.done === '1') return;
    container.dataset.done = '1';
    container.innerHTML =
      '<div class="assistant-head">' +
        '<div class="assistant-avatar">' + icon('bot', 26) + '</div>' +
        '<div class="assistant-head-copy"><strong>Assistant DJOUSSE TECH</strong><span>Votre assistant pour comprendre, configurer et dépanner DJOUSSE TECH MD.</span></div>' +
      '</div>' +
      '<div class="assistant-remote card"><div class="assistant-remote-row"><span>' + icon('globe', 18) + '<b>Mode en ligne</b></span><button type="button" class="toggle" id="assistantRemoteSwitch" aria-label="Mode en ligne"></button></div><p id="assistantRemoteState">Mode en ligne désactivé : réponses locales uniquement.</p><div class="assistant-remote-row"><input id="aiUrlInp" type="url" placeholder="URL du service (https://…workers.dev)" autocomplete="off" style="flex:1;min-width:0"><input id="aiCodeInp" type="text" placeholder="Code d’activation (86 car., optionnel)" autocomplete="off" style="flex:1;min-width:0"></div></div>' +
      '<div id="assistantMessages" class="assistant-messages"></div>' +
      '<div class="chips assistant-suggestions">' +
        '<button type="button" class="chip" data-q="Mon bot ne démarre plus">Mon bot ne démarre plus</button>' +
        '<button type="button" class="chip" data-q="Comment connecter WhatsApp avec le code ?">Connexion WhatsApp</button>' +
        '<button type="button" class="chip" data-q="Le bot se coupe la nuit, problème de batterie ?">Batterie / arrière-plan</button>' +
        '<button type="button" class="chip" data-q="Comment autoriser un groupe et activer les protections ?">Groupes et protections</button>' +
      '</div>' +
      '<div class="assistant-input-row"><input id="assistantInput" type="text" placeholder="Décrivez votre problème ou posez une question…" autocomplete="off"><button type="button" class="primary-btn" id="assistantSend">Envoyer</button></div>' +
      '<div class="assistant-tools"><button type="button" class="secondary-btn" id="assistantDiagBtn">' + icon('activity', 16) + ' Lancer un diagnostic</button><button type="button" class="secondary-btn" id="assistantRestartBtn">' + icon('refresh-cw', 16) + ' Recommencer</button></div>';

    var box = container.querySelector('#assistantMessages');
    if (chatState.history.length) {
      chatState.history.slice(-30).forEach(function (m) { box.appendChild(bubble(m.role, m.html)); });
    } else {
      box.appendChild(bubble('assistant', '<strong class="assistant-title">Bonjour, je suis l’Assistant DJOUSSE TECH.</strong><p>Je peux vous expliquer les fonctions de l’app, vous guider pas à pas et vérifier l’état de votre bot. Posez-moi une question, touchez une suggestion, ou lancez un diagnostic.</p>'));
    }
    box.scrollTop = box.scrollHeight;



    container.querySelectorAll('[data-q]').forEach(function (b) { b.addEventListener('click', function () { askAssistant(b.getAttribute('data-q')); }); });
    var inp = container.querySelector('#assistantInput');
    var sendBtn = container.querySelector('#assistantSend');
    function submit() { var v = (inp.value || '').trim(); if (!v) return; inp.value = ''; askAssistant(v); }
    if (sendBtn) sendBtn.addEventListener('click', submit);
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    var diagBtn = container.querySelector('#assistantDiagBtn');
    if (diagBtn) diagBtn.addEventListener('click', async function () {
      appendUser('Lance un diagnostic de mon téléphone');
      var checks = await buildDiagnosticList();
      var html = '<strong class="assistant-title">Diagnostic</strong><p>Voici uniquement des faits relevés maintenant sur votre téléphone :</p><ul class="assistant-diag">' +
        checks.map(function (c) { return '<li><span class="pill ' + (c.status === 'ok' ? 'ok' : c.status === 'warn' ? 'warn' : c.status === 'error' ? 'err' : '') + '">' + esc(c.label) + '</span> ' + esc(c.detail) + '</li>'; }).join('') +
        '</ul><p>Si un point est « À vérifier », suivez le guide correspondant dans le Centre d’aide, puis relancez ce diagnostic pour confirmer.</p>';
      appendAssistant(html, { action: { label: 'Ouvrir le Centre d’aide', kind: 'page', target: 'help' } });
    });
    var restartBtn = container.querySelector('#assistantRestartBtn');
    if (restartBtn) restartBtn.addEventListener('click', function () {
      chatState.history = []; saveHistory();
      box.innerHTML = '';
      box.appendChild(bubble('assistant', '<strong class="assistant-title">Conversation recommencée.</strong><p>Posez-moi une question ou lancez un diagnostic.</p>'));
    });

    // Mode en ligne (service IA DJOUSSE TECH)
    var remoteSwitch = container.querySelector('#assistantRemoteSwitch');
    var remoteState = container.querySelector('#assistantRemoteState');
    var urlInp = container.querySelector('#aiUrlInp');
    var codeInp = container.querySelector('#aiCodeInp');
    function remoteOn() { try { return localStorage.getItem('dj_ai_remote') === '1'; } catch (e) { return false; } }
    function refreshRemote() {
      var on = remoteOn();
      if (remoteSwitch) { remoteSwitch.classList.toggle('on', on); remoteSwitch.setAttribute('aria-pressed', on ? 'true' : 'false'); }
      if (remoteState) remoteState.textContent = on ? 'Mode en ligne activé : si un guide local ne suffit pas, le service DJOUSSE TECH IA répondra.' : 'Mode en ligne désactivé : réponses locales uniquement.';
      if (urlInp) { try { urlInp.value = localStorage.getItem('dj_ai_url') || DEFAULT_AI_URL; } catch (e) { urlInp.value = DEFAULT_AI_URL; } }
      if (codeInp) { try { codeInp.value = localStorage.getItem('dj_ai_code') || ''; } catch (e) {} }
    }
    if (remoteSwitch) remoteSwitch.addEventListener('click', function () {
      try { localStorage.setItem('dj_ai_remote', remoteOn() ? '0' : '1'); } catch (e) {}
      refreshRemote();
    });
    if (urlInp) urlInp.addEventListener('change', function () { try { localStorage.setItem('dj_ai_url', urlInp.value.trim()); } catch (e) {} });
    if (codeInp) codeInp.addEventListener('change', function () { try { localStorage.setItem('dj_ai_code', codeInp.value.replace(/\s+/g, '')); } catch (e) {} });
    refreshRemote();
    // Code d'activation déjà saisi au démarrage : le récupérer automatiquement une seule fois.
    (async function autoFillCode() {
      try {
        if (codeInp && !codeInp.value) {
          var P = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.DeviceLock;
          if (P && P.getActivationCode) {
            var r = await P.getActivationCode();
            if (r && r.code) {
              codeInp.value = String(r.code);
              try { localStorage.setItem('dj_ai_code', String(r.code)); } catch (e) {}
            }
          }
        }
      } catch (e) {}
    })();
  }

  /* ---------------- Centre d'aide ---------------- */
  function initHelp(container) {
    if (!container) return;
    container.innerHTML =
      '<label class="settings-search" style="margin-bottom:12px"><span data-icon-now="search">' + icon('search', 18) + '</span><input id="helpSearch" type="search" placeholder="Rechercher un guide (ex. batterie, QR code, groupes…)…" autocomplete="off"></label>' +
      '<div id="helpList" class="module-list"></div>' +
      '<div id="helpDetail" hidden></div>';
    var listEl = container.querySelector('#helpList');
    var detailEl = container.querySelector('#helpDetail');
    var input = container.querySelector('#helpSearch');
    function openArticle(a) {
      listEl.hidden = true;
      detailEl.hidden = false;
      var steps = a.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
      detailEl.innerHTML =
        '<button type="button" class="settings-back" id="helpBack">' + icon('arrow-left', 16) + ' Tous les guides</button>' +
        '<h2 class="settings-detail-title">' + esc(a.title) + '</h2>' +
        '<p class="settings-detail-description">' + esc(a.summary) + '</p>' +
        '<div class="settings-group"><h3>Étapes</h3><ol class="assistant-steps">' + steps + '</ol></div>' +
        (a.action ? '<button type="button" class="primary-btn full" id="helpAction">' + esc(a.action.label) + '</button>' : '');
      detailEl.querySelector('#helpBack').addEventListener('click', function () {
        detailEl.hidden = true; listEl.hidden = false;
      });
      var ab = detailEl.querySelector('#helpAction');
      if (ab && a.action) ab.addEventListener('click', function () {
        try {
          if (a.action.kind === 'go' && window.DJApp && window.DJApp.go) window.DJApp.go(a.action.target);
          else if (a.action.kind === 'page' && window.DJSettings && window.DJSettings.open) window.DJSettings.open(a.action.target);
        } catch (e) {}
      });
      detailEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    function renderList(q) {
      var items = searchArticles(q || '');
      listEl.innerHTML = '';
      if (!items.length) { listEl.innerHTML = '<div class="empty">Aucun guide ne correspond à « ' + esc(q) + ' ». Essayez un mot plus court, par exemple « batterie ».</div>'; return; }
      var lastCat = '';
      items.forEach(function (a) {
        if (a.cat !== lastCat) {
          lastCat = a.cat;
          var h = document.createElement('div'); h.className = 'settings-section-heading'; h.style.marginTop = '8px'; h.textContent = a.cat.toUpperCase();
          listEl.appendChild(h);
        }
        var row = document.createElement('button');
        row.type = 'button'; row.className = 'module';
        row.innerHTML = '<span class="module-ico">' + icon('book-open', 20) + '</span><span class="module-info"><b>' + esc(a.title) + '</b><small>' + esc(a.summary) + '</small></span><span class="settings-profile-arrow">' + icon('chevron-right', 18) + '</span>';
        row.addEventListener('click', function () { openArticle(a); });
        listEl.appendChild(row);
      });
    }
    if (input) input.addEventListener('input', function () { detailEl.hidden = true; listEl.hidden = false; renderList(input.value); });
    renderList('');
  }

  /* ---------------- Diagnostic + rapport ---------------- */
  async function renderDiagnostic(container) {
    if (!container) return;
    container.innerHTML = '<div class="empty">Vérification en cours…</div>';
    var checks = await buildDiagnosticList();
    container.innerHTML = '';
    checks.forEach(function (c) {
      var pillCls = c.status === 'ok' ? 'ok' : c.status === 'warn' ? 'warn' : c.status === 'error' ? 'err' : '';
      var pillTxt = c.status === 'ok' ? 'OK' : c.status === 'warn' ? 'À vérifier' : c.status === 'error' ? 'Erreur' : 'Inconnu';
      var row = document.createElement('div');
      row.className = 'module';
      row.innerHTML = '<span class="module-ico">' + icon(c.status === 'ok' ? 'circle-check' : c.status === 'warn' ? 'bell' : 'info', 20) + '</span><span class="module-info"><b>' + esc(c.label) + '</b><small>' + esc(c.detail) + '</small></span><span class="pill ' + pillCls + '"><i class="dot"></i> ' + esc(pillTxt) + '</span>';
      container.appendChild(row);
    });
    var note = document.createElement('p');
    note.className = 'page-intro'; note.style.marginTop = '10px';
    note.textContent = 'Ces vérifications lisent uniquement l’état de l’app sur votre téléphone.';
    container.appendChild(note);
  }

  async function buildReportText() {
    var ctx = syncCtx();
    await ensureDevice(ctx);
    var checks = await buildDiagnosticList();
    var st = ctx.stats, dev = ctx.device || {};
    var lines = [];
    lines.push('DJOUSSE TECH MD — Rapport de problème (généré sur l’appareil)');
    lines.push('Date : ' + new Date().toLocaleString());
    lines.push('Application : ' + (dev.appVersion ? dev.appVersion + ' (code ' + dev.versionCode + ')' : 'version inconnue'));
    lines.push('Appareil : ' + ((dev.manufacturer || '?') + ' ' + (dev.model || '')).trim() + ' — Android ' + (dev.sdk || '?'));
    lines.push('Bot : état ' + (st.status || '?') + ' ; commandes disponibles : ' + (st.commandsTotal != null ? st.commandsTotal : '?'));
    lines.push('WhatsApp : ' + ((ctx.status.state === 'connected') ? 'connecté' : 'non connecté') + ' ; appareils connectés : ' + (st.sessions != null ? st.sessions : '?'));
    lines.push('Stockage du bot : ' + (ctx.storage && ctx.storage.totalBytes != null ? fmtBytes(ctx.storage.totalBytes) : 'inconnu'));
    lines.push('');
    lines.push('Vérifications :');
    checks.forEach(function (c) { lines.push('- [' + c.status.toUpperCase() + '] ' + c.label + ' : ' + c.detail); });
    var errs = ctx.events.filter(function (e) { return e.level === 'err' || e.level === 'warn'; }).slice(0, 6);
    lines.push('');
    lines.push('Événements récents importants :');
    if (errs.length) errs.forEach(function (e) { lines.push('- ' + new Date(e.ts || Date.now()).toLocaleTimeString() + ' [' + e.level + '] ' + (e.title || '') + ' — ' + (e.detail || '')); });
    else lines.push('- aucun');
    lines.push('');
    lines.push('Description du problème (à compléter) :');
    return lines.join('\n');
  }

  async function initReport() {
    var ta = document.getElementById('reportText');
    if (!ta) return;
    ta.value = 'Préparation des informations…';
    try { ta.value = await buildReportText(); } catch (e) { ta.value = 'Informations indisponibles pour le moment.'; }
    var copyBtn = document.getElementById('reportCopyBtn');
    if (copyBtn && !copyBtn.dataset.bound) {
      copyBtn.dataset.bound = '1';
      copyBtn.addEventListener('click', async function () {
        var descEl = document.getElementById('reportDesc');
        var txt = ((descEl && descEl.value.trim()) ? ('Description du problème :\n' + descEl.value.trim() + '\n\n') : '') + (ta.value || '');
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(txt);
          else { ta.focus(); ta.select(); document.execCommand('copy'); }
          if (window.DJApp && window.DJApp.notify) window.DJApp.notify('Rapport copié. Collez-le dans votre message à l’assistance.');
        } catch (e) { if (window.DJApp && window.DJApp.notify) window.DJApp.notify('Copie impossible : sélectionnez le texte puis copiez-le manuellement.'); }
      });
    }
  }

  window.DJAssistant = {
    articles: ARTICLES,
    answerLocal: answerLocal,
    buildDiagnosticList: buildDiagnosticList,
    initChat: initChat,
    initHelp: initHelp,
    renderDiagnostic: renderDiagnostic,
    initReport: initReport,
    buildReportText: buildReportText
  };
})();
