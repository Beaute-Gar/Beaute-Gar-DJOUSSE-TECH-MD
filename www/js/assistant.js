/* Assistant DJOUSSE TECH — aide locale + diagnostic reel + fournisseur distant optionnel.
   - Base de connaissances locale (fonctionne hors ligne, aucune donnee envoyee).
   - Diagnostic : construit uniquement a partir des etats reels recus du moteur
     (statistiques, evenements, stockage) et du plugin Android (appareil/service).
   - Fournisseur distant (optionnel, desactive par defaut) : le backend relaie la
     question + un contexte technique sans aucune donnee personnelle (aucun numero).
     Preference geree par l'evenement assistant:setPref (stockee cote moteur). */
(function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function icon(n, s) { return window.DJIcon ? window.DJIcon(n, s || 20) : ''; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function fmtBytes(n) { n = Number(n || 0); if (!n) return '0 o'; const u = ['o', 'Ko', 'Mo', 'Go']; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return n.toFixed(i === 0 ? 0 : 1) + ' ' + u[i]; }

  var ARTICLES = [
    {
      id: 'demarrage', cat: 'Démarrage', title: 'Démarrer et connecter votre bot en 5 minutes',
      summary: 'Le parcours complet, de l’installation de l’APK à la première commande répondue par le bot.',
      steps: [
        'Installez l’APK DJOUSSE TECH MD sur ce téléphone, puis ouvrez l’application et touchez « Entrer dans l’application ».',
        'Lisez l’écran d’avertissement : le bot utilise une connexion WhatsApp non officielle (voir la FAQ « risque de bannissement »).',
        'Sur l’écran d’accueil, vérifiez que « Runtime Node.js » affiche la version du moteur : le moteur local a démarré.',
        'Allez dans « Connexion WhatsApp », choisissez votre pays, saisissez votre numéro, puis touchez « Obtenir le code de jumelage ».',
        'Sur votre téléphone principal, ouvrez WhatsApp → Appareils connectés → Associer un appareil → « Associer avec un numéro de téléphone », puis saisissez le code à 8 caractères.',
        'Revenez sur l’accueil : l’état doit passer à « Connecté ». Testez avec une commande, par exemple .menu, envoyée dans un groupe autorisé.'
      ],
      action: { label: 'Ouvrir la connexion WhatsApp', kind: 'go', target: 'connect' }
    },
    {
      id: 'whatsapp-code', cat: 'Connexion WhatsApp', title: 'Se connecter à WhatsApp avec le code à 8 caractères',
      summary: 'Comment générer le code, où le saisir, et que faire en cas d’erreur ou de délai dépassé.',
      steps: [
        'Dans Paramètres rapides de l’app (écran Connexion), saisissez le numéro international complet (indicatif + numéro, 8 à 15 chiffres).',
        'Touchez « Obtenir le code de jumelage » : le moteur demande un code à WhatsApp. Cela peut prendre quelques secondes.',
        'Sur le téléphone principal : WhatsApp → Paramètres → Appareils connectés → Associer un appareil → Associer avec un numéro de téléphone.',
        'Saisissez le code affiché (format XXXX-XXXX). Le bouton Copier évite les erreurs de recopie.',
        'Si le code expire ou si WhatsApp refuse (« trop de tentatives »), attendez quelques minutes avant de régénérer un code : WhatsApp limite les demandes répétées.',
        'Une fois associé, la session est conservée sur cet appareil : inutile de recommencer à chaque ouverture.'
      ],
      action: { label: 'Ouvrir la connexion WhatsApp', kind: 'go', target: 'connect' }
    },
    {
      id: 'qr-code', cat: 'Connexion WhatsApp', title: 'QR code : quand il apparaît et que faire',
      summary: 'Le moteur peut émettre un QR de connexion WhatsApp. Dans cette application, le jumelage par code reste la voie recommandée.',
      steps: [
        'Si WhatsApp bascule en mode QR (par exemple après une réinitialisation de session), le moteur reçoit un QR de connexion.',
        'Sur cet appareil, le QR est reçu sous forme technique dans l’écran de connexion : il n’est pas affichable en image scannable fiable dans cette version.',
        'La méthode recommandée reste le code à 8 caractères (voir le guide « Connexion avec le code »), qui produit le même résultat sans scan.',
        'Si malgré tout un QR s’affiche sur un autre écran : WhatsApp principal → Appareils connectés → Associer un appareil → pointez la caméra vers le QR, puis confirmez sur le téléphone principal.',
        'Un QR expire vite : s’il ne se scanne pas en quelques secondes, recommencez l’association par code.'
      ],
      action: { label: 'Ouvrir la connexion WhatsApp', kind: 'go', target: 'connect' }
    },
    {
      id: 'bot-demarre-plus', cat: 'Diagnostic', title: 'Mon bot ne démarre plus',
      summary: 'Vérifications guidées, dans l’ordre : moteur, service Android, batterie, puis journaux.',
      steps: [
        'Ouvrez l’accueil : regardez « État du service » et « Runtime Node.js ». Si la version du moteur s’affiche, le moteur a démarré.',
        'Vérifiez la notification persistante « DJOUSSE TECH MD actif » : elle prouve que le service au premier plan tourne.',
        'Touchez « Démarrer » sur l’accueil : le bot restaure ses sessions locales déjà jumelées.',
        'Si l’état reste « Déconnecté », ouvrez les journaux (Paramètres → Assistance → Diagnostic, ou Accueil → Journaux) et cherchez une erreur en rouge vers la fin.',
        'Si le bot se coupe après la mise en veille : suivez le guide « Batterie et arrière-plan » (exemption de batterie + démarrage automatique pour Tecno, Infinix, Xiaomi…).',
        'En dernier recours, touchez « Redémarrer » sur l’accueil. Si le problème persiste, générez un rapport depuis Signaler un problème et partagez-le.'
      ],
      action: { label: 'Lancer le diagnostic intelligent', kind: 'page', target: 'diagnostic' }
    },
    {
      id: 'groupes', cat: 'Groupes', title: 'Autoriser des groupes et régler leurs protections',
      summary: 'Par défaut, un groupe non sélectionné est ignoré. Vous choisissez précisément où le bot a le droit d’agir.',
      steps: [
        'Allez dans Groupes, touchez « Sync » une fois WhatsApp connecté pour récupérer la liste réelle de vos groupes.',
        'Activez l’interrupteur des groupes où le bot doit répondre. Les autres restent ignorés, même si une protection y est activée.',
        'Ouvrez « Protections » sur un groupe pour régler ses protections une par une : elles sont indépendantes des autres groupes.',
        'Choisissez un profil (Maximale, Standard, Minimal) pour appliquer un ensemble cohérent en un toucher, puis ajustez au besoin.',
        'Les réglages WhatsApp du groupe (lecture seule, verrouillage) n’apparaissent que si le bot est administrateur du groupe.',
        'Astuce : le filtre Tous / Autorisés / Ignorés aide les comptes présents dans de nombreux groupes.'
      ],
      action: { label: 'Ouvrir Mes Groupes', kind: 'go', target: 'groups' }
    },
    {
      id: 'commandes', cat: 'Commandes', title: 'Utiliser le Centre de commandes',
      summary: 'Catalogue, recherche, favoris, terminal manuel et historique de vos dernières exécutions.',
      steps: [
        'L’onglet Commandes liste les commandes réellement chargées par le moteur, avec leur description.',
        'Recherchez par nom ou par mot-clé, puis marquez vos commandes fréquentes avec l’étoile : le filtre « Favoris » les regroupe.',
        'Le bouton Copier met la commande dans le presse-papiers pour la coller dans WhatsApp.',
        'Le terminal intégré exécute une commande ici même (par exemple .ping) et enregistre le résultat dans l’historique récent.',
        'Les commandes de groupe (protections, bienvenue…) se règlent depuis Groupes → Protections du groupe concerné.',
        'Les commandes dangereuses d’exécution système (eval, exec…) sont volontairement absentes sur mobile : elles mettraient l’appareil et les sessions en danger.'
      ],
      action: { label: 'Ouvrir le Centre de commandes', kind: 'go', target: 'modules' }
    },
    {
      id: 'automatisations', cat: 'Automatisations', title: 'Comprendre les automatisations',
      summary: 'Ce que les interrupteurs font réellement, et ce qui se règle par groupe plutôt que globalement.',
      steps: [
        'L’écran Automatisations affiche l’état réel transmis par le moteur : mode du bot, nombre de groupes avec bienvenue/départ, et réglages owner.',
        'Les interrupteurs (lecture automatique, frappe automatique, toujours en ligne…) enregistrent immédiatement la préférence côté moteur.',
        'Les messages de bienvenue et de départ se règlent par groupe : Groupes → Protections du groupe.',
        'Le mode nuit par groupe (plages horaires) apparaît dans la liste des automatisations lorsqu’il est configuré pour un groupe.',
        'Le mode Self limite le bot à votre propre numéro ; le mode Public répond aux membres autorisés. Changez-le depuis l’accueil.'
      ],
      action: { label: 'Ouvrir les automatisations', kind: 'go', target: 'automations' }
    },
    {
      id: 'batterie', cat: 'Batterie & arrière-plan', title: 'Batterie et arrière-plan : empêcher Android de tuer le bot',
      summary: 'Sur Tecno, Infinix, Xiaomi, Samsung et bien d’autres, le système coupe les applis en arrière-plan. Voici les trois réglages qui changent tout.',
      steps: [
        '1) Exemption de batterie : Paramètres → Fonctionnement → « Demander l’exemption de batterie », et choisissez « Autoriser » / « Ne pas optimiser ».',
        '2) Démarrage automatique : Paramètres → Fonctionnement → « Réglages de démarrage automatique », puis activez DJOUSSE TECH MD dans la liste du constructeur.',
        '3) Gardez la notification persistante visible : elle indique que le service tourne. Ne « nettoyez » pas l’app depuis l’écran des récentes.',
        'Après un redémarrage du téléphone, Android limite les relances automatiques : touchez la notification « Touchez pour relancer » pour redémarrer le bot.',
        'Si le bot se déconnecte la nuit, vérifiez aussi les optimisations du constructeur (économie d’énergie stricte, veille profonde) dans les réglages Batterie du téléphone.'
      ],
      action: { label: 'Ouvrir Fonctionnement', kind: 'page', target: 'operation' }
    },
    {
      id: 'notifications', cat: 'Notifications', title: 'Notifications : autorisations et notification persistante',
      summary: 'Pourquoi l’application demande les notifications, et comment vérifier leur état réel.',
      steps: [
        'La notification persistante « DJOUSSE TECH MD actif » prouve que le service tourne et permet de l’arrêter explicitement.',
        'Sur Android 13 et supérieur, les notifications exigent votre accord : Paramètres → Notifications → « Activer les autorisations ».',
        'L’état affiché dans cette page vient directement d’Android (activées ou non) : touchez « Actualiser l’état » après un changement.',
        'Si vous ouvrez les réglages système depuis cette page, revenez ensuite dans l’application : l’état se met à jour quand vous actualisez.',
        'Couper les notifications du système peut masquer la notification du service : le bot continue mais devient plus vulnérable aux coupures.'
      ],
      action: { label: 'Ouvrir les notifications', kind: 'page', target: 'notifications' }
    },
    {
      id: 'stockage', cat: 'Stockage', title: 'Stockage local : ce qui prend de la place, et nettoyer sans risque',
      summary: 'Sessions, base locale, sauvegardes chiffrées, journaux et cache — avec ce que le nettoyage préserve.',
      steps: [
        'La page Stockage détaille l’espace réel utilisé par chaque catégorie, mesuré sur l’appareil.',
        '« Vider le cache temporaire » supprime uniquement les fichiers temporaires, téléchargements et journaux : vos sessions WhatsApp, votre base locale et vos sauvegardes chiffrées sont préservées.',
        'Les journaux techniques sont tronqués automatiquement au-delà de 2 Mo.',
        'Si l’espace reste élevé, ce sont généralement les sessions (identifiants WhatsApp) : ne les supprimez que si vous voulez refaire un jumelage.',
        'Après une mise à jour de l’APK, les données restent en place : l’espace ne doit pas repartir de zéro.'
      ],
      action: { label: 'Ouvrir Stockage et données', kind: 'page', target: 'storage' }
    },
    {
      id: 'securite', cat: 'Sécurité', title: 'Sécurité : sessions WhatsApp et données locales',
      summary: 'Comment vos identifiants de connexion sont conservés, protégés, et comment les révoquer.',
      steps: [
        'Vos identifiants WhatsApp restent sur cet appareil, dans le stockage privé de l’application. Ils ne sont jamais envoyés à un serveur DJOUSSE TECH.',
        'Une sauvegarde chiffrée locale des sessions est maintenue (chiffrement avec une clé générée sur l’appareil) pour restaurer après un plantage.',
        'Ne partagez jamais les fichiers de session et n’installez pas de version modifiée de l’APK : un APK se décompile en quelques secondes.',
        'Pour révoquer un accès : Appareils et sessions → Révoquer, ou déconnectez l’appareil depuis WhatsApp → Appareils connectés sur votre téléphone principal.',
        'L’assistant distant est désactivé par défaut : vos questions ne quittent l’appareil que si vous l’activez explicitement.'
      ],
      action: { label: 'Ouvrir Confidentialité et sécurité', kind: 'page', target: 'security' }
    },
    {
      id: 'faq-ban', cat: 'FAQ', title: 'Mon numéro peut-il être banni par WhatsApp ?',
      summary: 'Réponse honnête : le risque existe, car la connexion utilise une bibliothèque non officielle (Baileys).',
      steps: [
        'WhatsApp réserve ses conditions aux clients officiels. Un bot automatisé peut donc, dans certains cas, entraîner une restriction du numéro.',
        'Réduisez le risque : pas de démarchage de masse, pas de messages identiques en rafale, pas de contenu interdit, respectez les personnes.',
        'Évitez les comportements de spam (flood volontaires, invitations en masse) : les protections du bot existent justement pour les éviter dans vos groupes.',
        'Ce risque ne peut pas être « désactivé » par un réglage de l’application, et aucun message de bienvenue ne doit le nier.',
        'Si WhatsApp restreint votre numéro, suivez la procédure officielle dans WhatsApp. Vous pouvez révoquer la session ici et réassocier plus tard.'
      ],
      action: { label: 'Lire la politique de confidentialité', kind: 'page', target: 'privacy-policy' }
    },
    {
      id: 'faq-update', cat: 'FAQ', title: 'Mettre à jour l’application sans perdre mes sessions',
      summary: 'Installez le nouvel APK par-dessus l’ancien : vos sessions et réglages locaux sont conservés.',
      steps: [
        'Téléchargez le nouvel APK depuis la page d’installation officielle du projet.',
        'Installez-le par-dessus l’existant (même signature) : Android conserve les données de l’application.',
        'Vérifiez la version affichée dans Paramètres → À propos après l’installation.',
        'Si l’interface semble ancienne après la mise à jour, fermez complètement l’application depuis les récentes, puis rouvrez-la.',
        'En cas de souci persistant, le rapport de problème (Assistance → Signaler un problème) inclut les versions détectées.'
      ],
      action: { label: 'Ouvrir À propos', kind: 'page', target: 'about' }
    },
    {
      id: 'glossaire', cat: 'Glossaire', title: 'Glossaire : les mots importants, simplement',
      summary: 'Jumelage, allowlist, runtime, service au premier plan, mode Self… en français clair.',
      steps: [
        'Jumelage : l’association de votre numéro WhatsApp au bot, par code à 8 caractères ou par QR.',
        'Allowlist (liste d’autorisation) : la sélection des groupes où le bot a le droit de répondre. Hors liste = ignoré.',
        'Runtime Node.js : le moteur qui fait tourner le bot directement sur le téléphone, sans serveur.',
        'Service au premier plan : le service Android qui garde le moteur en vie en arrière-plan, avec sa notification persistante.',
        'Session : l’identité WhatsApp appairée sur cet appareil (identifiants conservés localement, sauvegardés de façon chiffrée).',
        'Mode Public / Mode Self : en Public, le bot répond aux membres des groupes autorisés ; en Self, seul votre propre numéro le déclenche.',
        'Cache : fichiers temporaires régénérables (téléchargements, médias temporaires). Le vider ne touche ni aux sessions ni aux réglages.'
      ],
      action: { label: 'Ouvrir le Centre d’aide', kind: 'page', target: 'help' }
    }
  ];

  var INTENTS = [
    { keys: ['demarr', 'ne demarre', 'arrete', 'bloque', 'crash', 'plantage', 'ne fonctionne plus', 'ne repond'], id: 'bot-demarre-plus', diag: true },
    { keys: ['qr code', 'qr'], id: 'qr-code' },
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
  function searchArticles(q) {
    var nq = norm(q); if (!nq) return ARTICLES.slice();
    return ARTICLES.filter(function (a) {
      var hay = norm(a.title + ' ' + a.summary + ' ' + a.cat + ' ' + a.steps.join(' '));
      return hay.indexOf(nq) !== -1;
    });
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
      ? { label: 'Moteur Node.js', status: 'ok', detail: 'Prêt — ' + (st.nodeVersion || 'version inconnue') + ', ' + (st.commandsTotal != null ? st.commandsTotal : '—') + ' commandes chargées' }
      : { label: 'Moteur Node.js', status: 'warn', detail: 'Démarrage en cours ou arrêté — touchez « Démarrer » sur l’accueil si rien ne se passe' });
    var waState = status.state || st.status || '';
    checks.push(waState === 'connected'
      ? { label: 'Connexion WhatsApp', status: 'ok', detail: 'Connecté' + (status.number ? ' (+' + status.number + ')' : '') }
      : { label: 'Connexion WhatsApp', status: 'warn', detail: 'Non connecté (état : ' + (waState || 'inconnu') + ') — voir l’écran Connexion WhatsApp' });
    checks.push(dev.serviceRunning === true
      ? { label: 'Service Android', status: 'ok', detail: 'En cours d’exécution (notification persistante active)' }
      : (dev.serviceRunning === false
        ? { label: 'Service Android', status: 'warn', detail: 'Arrêté — touchez « Démarrer » sur l’accueil' }
        : { label: 'Service Android', status: 'unknown', detail: 'Information indisponible dans ce contexte' }));
    checks.push(dev.notificationsEnabled === true
      ? { label: 'Notifications', status: 'ok', detail: 'Autorisées' }
      : (dev.notificationsEnabled === false
        ? { label: 'Notifications', status: 'warn', detail: 'Désactivées — Paramètres → Notifications pour les réactiver' }
        : { label: 'Notifications', status: 'unknown', detail: 'Information indisponible dans ce contexte' }));
    checks.push(dev.batteryExempt === true
      ? { label: 'Batterie', status: 'ok', detail: 'Exemption d’optimisation accordée' }
      : (dev.batteryExempt === false
        ? { label: 'Batterie', status: 'warn', detail: 'Optimisation active : Android peut couper le bot en veille — exemption recommandée' }
        : { label: 'Batterie', status: 'unknown', detail: 'Information indisponible dans ce contexte' }));
    checks.push(ctx.storage && ctx.storage.totalBytes != null
      ? { label: 'Stockage local', status: 'ok', detail: fmtBytes(ctx.storage.totalBytes) + ' utilisés par les données du bot' }
      : { label: 'Stockage local', status: 'unknown', detail: 'Calcul non encore reçu — ouvrez Stockage et données' });
    checks.push(st.sessions != null
      ? { label: 'Sessions WhatsApp', status: st.sessions > 0 ? 'ok' : 'warn', detail: st.sessions > 0 ? (st.sessions + ' session(s) appairée(s) sur cet appareil') : 'Aucune session : jumelage nécessaire' }
      : { label: 'Sessions WhatsApp', status: 'unknown', detail: 'Information indisponible' });
    checks.push(errs.length
      ? { label: 'Erreurs récentes', status: 'warn', detail: errs.length + ' erreur(s) — dernière : ' + (errs[0].title || errs[0].detail || '') + ' (détail dans les journaux)' }
      : { label: 'Erreurs récentes', status: 'ok', detail: warns.length ? ('Aucune erreur, ' + warns.length + ' avertissement(s)') : 'Aucune erreur récente relevée' });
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
        steps: hits.length ? hits.map(function (h) { return h.title + ' — ' + h.summary; }) : ['Essayez de reformuler avec un mot-clé : démarrage, WhatsApp, groupes, commandes, batterie, stockage, sécurité…', 'Ou lancez le diagnostic intelligent pour un état réel de l’appareil.'],
        action: { label: 'Ouvrir le Centre d’aide', kind: 'page', target: 'help' }
      };
    }
    var facts = [];
    if (intent && intent.diag) {
      var st = (ctx && ctx.stats) || {};
      var status = (ctx && ctx.status) || {};
      var errs = ((ctx && ctx.events) || []).filter(function (e) { return e.level === 'err'; });
      facts.push('Moteur : ' + (st.engineReady ? 'prêt (' + (st.nodeVersion || '?') + ')' : 'pas encore prêt ou arrêté') + '.');
      facts.push('WhatsApp : ' + (status.state || st.status || 'inconnu') + (status.number ? ' pour le +' + status.number : '') + '.');
      facts.push('Sessions appairées sur cet appareil : ' + (st.sessions != null ? st.sessions : 'inconnues') + '.');
      facts.push(errs.length ? ('Erreurs récentes relevées : ' + errs.length + ' (dernière : ' + (errs[0].title || errs[0].detail || 'voir journaux') + ').') : 'Aucune erreur récente dans les événements du moteur.');
      if (ctx && ctx.device) facts.push('Service Android : ' + (ctx.device.serviceRunning ? 'en cours d’exécution' : 'arrêté') + ' ; notifications : ' + (ctx.device.notificationsEnabled ? 'activées' : 'désactivées') + ' ; batterie : ' + (ctx.device.batteryExempt ? 'exemptée des optimisations' : 'optimisation active') + '.');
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
  var chatState = { inited: false, remoteEnabled: false, pending: null, history: [] };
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
      h += '<div class="assistant-facts"><b>Faits confirmés sur cet appareil</b><ul>' + ans.facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>';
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
          if (window.DJApp.notify) window.DJApp.notify(a.label + ' : demande envoyée au moteur.');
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

  function requestRemotePrefs() {
    try { if (window.DJApp && window.DJApp.send) window.DJApp.send('assistant:getPrefs'); } catch (e) {}
  }
  function registerRemoteListeners() {
    if (chatState.listenersDone || !window.DJApp || !window.DJApp.on) return;
    chatState.listenersDone = true;
    window.DJApp.on('assistant:prefs', function (p) {
      chatState.remoteEnabled = !!(p && p.remoteEnabled);
      var sw = document.getElementById('assistantRemoteSwitch');
      var st = document.getElementById('assistantRemoteState');
      if (sw) sw.classList.toggle('on', chatState.remoteEnabled);
      if (st) st.textContent = chatState.remoteEnabled ? 'Activé : vos questions (sans données personnelles) sont envoyées au fournisseur configuré. Le fournisseur gratuit espace les appels d’environ 45 s.' : 'Désactivé (recommandé) : réponses de la base de connaissances locale uniquement, rien ne quitte l’appareil.';
      var pr = document.getElementById('settings-privacy-remote'); if (pr) pr.textContent = chatState.remoteEnabled ? 'Activé' : 'Désactivé';
    });
    window.DJApp.on('assistant:reply', function (p) {
      if (chatState.pending) { var cb = chatState.pending; chatState.pending = null; cb(p || {}); }
    });
  }

  async function askAssistant(text) {
    appendUser(text);
    var box = document.getElementById('assistantMessages');
    var typing = bubble('assistant typing', 'L’assistant réfléchit…');
    if (box) { box.appendChild(typing); box.scrollTop = box.scrollHeight; }
    var ctx = syncCtx();
    await ensureDevice(ctx);
    var done = false;
    function finish(html, ans) {
      if (done) return; done = true;
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      appendAssistant(html, ans);
    }
    if (chatState.remoteEnabled) {
      try {
        var reply = await new Promise(function (resolve) {
          chatState.pending = resolve;
          try { window.DJApp.send('assistant:chat', { message: text, context: { device: ctx.device ? ((ctx.device.manufacturer || '') + ' ' + (ctx.device.model || '')).trim() : '' } }); }
          catch (e) { resolve({ ok: false, error: String(e) }); }
          setTimeout(function () { if (chatState.pending) { chatState.pending = null; resolve({ ok: false, timeout: true }); } }, 60000);
        });
        if (reply && reply.ok && reply.answer) {
          finish('<p>' + esc(reply.answer).replace(/\n/g, '<br>') + '</p><div class="assistant-source">Fournisseur distant — vérifiez les étapes proposées dans l’application.</div>', null);
          return;
        }
        var local = answerLocal(text, ctx);
        var note = reply && reply.timeout ? 'Le fournisseur distant n’a pas répondu à temps. Voici la réponse de la base locale :' : 'Le fournisseur distant est indisponible pour le moment. Voici la réponse de la base locale :';
        finish('<p><i>' + esc(note) + '</i></p>' + renderAnswer(local, 'Base de connaissances locale'), local);
        return;
      } catch (e) { /* tombe sur la reponse locale ci-dessous */ }
    }
    var local2 = answerLocal(text, ctx);
    finish(renderAnswer(local2, chatState.remoteEnabled ? 'Base de connaissances locale' : 'Base de connaissances locale (fournisseur distant désactivé)'), local2);
  }

  function initChat(container) {
    if (!container) return;
    registerRemoteListeners();
    if (container.dataset.done === '1') { requestRemotePrefs(); return; }
    container.dataset.done = '1';
    container.innerHTML =
      '<div class="assistant-head">' +
        '<div class="assistant-avatar">' + icon('bot', 26) + '</div>' +
        '<div class="assistant-head-copy"><strong>Assistant DJOUSSE TECH</strong><span>Votre assistant intelligent pour comprendre, configurer et dépanner DJOUSSE TECH MD.</span></div>' +
      '</div>' +
      '<div class="assistant-remote card"><div class="assistant-remote-row"><span>' + icon('globe', 18) + '<b>Fournisseur IA distant</b></span><button type="button" class="toggle" id="assistantRemoteSwitch" aria-label="Activer le fournisseur distant"></button></div><p id="assistantRemoteState">État inconnu…</p></div>' +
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
      box.appendChild(bubble('assistant', '<strong class="assistant-title">Bonjour, je suis l’Assistant DJOUSSE TECH.</strong><p>Je peux vous expliquer les fonctions de l’application, vous guider pas à pas et vérifier l’état réel de votre moteur, de WhatsApp et de l’appareil. Posez-moi une question, touchez une suggestion, ou lancez un diagnostic.</p>'));
    }
    box.scrollTop = box.scrollHeight;

    var sw = container.querySelector('#assistantRemoteSwitch');
    if (sw) sw.addEventListener('click', function () {
      var next = !chatState.remoteEnabled;
      try { if (window.DJApp && window.DJApp.send) window.DJApp.send('assistant:setPref', { remoteEnabled: next }); } catch (e) {}
      if (window.DJApp && window.DJApp.notify) window.DJApp.notify(next ? 'Fournisseur distant activé.' : 'Fournisseur distant désactivé : mode local uniquement.');
      setTimeout(requestRemotePrefs, 600);
    });
    requestRemotePrefs();

    container.querySelectorAll('[data-q]').forEach(function (b) { b.addEventListener('click', function () { askAssistant(b.getAttribute('data-q')); }); });
    var inp = container.querySelector('#assistantInput');
    var sendBtn = container.querySelector('#assistantSend');
    function submit() { var v = (inp.value || '').trim(); if (!v) return; inp.value = ''; askAssistant(v); }
    if (sendBtn) sendBtn.addEventListener('click', submit);
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    var diagBtn = container.querySelector('#assistantDiagBtn');
    if (diagBtn) diagBtn.addEventListener('click', async function () {
      appendUser('Lance un diagnostic de mon appareil');
      var checks = await buildDiagnosticList();
      var html = '<strong class="assistant-title">Diagnostic intelligent</strong><p>Voici uniquement des faits relevés maintenant sur cet appareil :</p><ul class="assistant-diag">' +
        checks.map(function (c) { return '<li><span class="pill ' + (c.status === 'ok' ? 'ok' : c.status === 'warn' ? 'warn' : c.status === 'error' ? 'err' : '') + '">' + esc(c.label) + '</span> ' + esc(c.detail) + '</li>'; }).join('') +
        '</ul><p>Si un point est en « Attention », suivez le guide correspondant dans le Centre d’aide, puis relancez ce diagnostic pour vérifier le résultat.</p>';
      appendAssistant(html, { action: { label: 'Ouvrir le Centre d’aide', kind: 'page', target: 'help' } });
    });
    var restartBtn = container.querySelector('#assistantRestartBtn');
    if (restartBtn) restartBtn.addEventListener('click', function () {
      chatState.history = []; saveHistory();
      box.innerHTML = '';
      box.appendChild(bubble('assistant', '<strong class="assistant-title">Conversation recommencée.</strong><p>Posez-moi une question ou lancez un diagnostic.</p>'));
    });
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
    container.innerHTML = '<div class="empty">Vérification en cours (moteur, WhatsApp, service Android, stockage, erreurs récentes)…</div>';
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
    note.textContent = 'Ces vérifications lisent uniquement les états déjà transmis par le moteur et le plugin Android. Aucun score arbitraire n’est produit.';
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
    lines.push('Moteur : ' + (st.nodeVersion || '?') + ' ; état ' + (st.status || '?') + ' ; commandes chargées : ' + (st.commandsTotal != null ? st.commandsTotal : '?'));
    lines.push('WhatsApp : ' + ((ctx.status.state === 'connected') ? 'connecté' : 'non connecté') + ' ; sessions appairées : ' + (st.sessions != null ? st.sessions : '?'));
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
    ta.value = 'Génération du rapport (diagnostic réel de l’appareil)…';
    try { ta.value = await buildReportText(); } catch (e) { ta.value = 'Rapport indisponible dans ce contexte : ' + String(e); }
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
