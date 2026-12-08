/* ==========================================
   DJOUSSE TECH — SETTINGS MODULE INTEGRATION
   ========================================== */
(function(){
  'use strict';
  const root = document.getElementById('screen-settings');
  if (!root || root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const home = root.querySelector('#settings-home');
  const detail = root.querySelector('#settings-detail');
  const detailContent = root.querySelector('#settings-detail-content');
  const search = root.querySelector('#settings-search');

  function appSend(name, payload) { try { if (window.DJApp && window.DJApp.send) return window.DJApp.send(name, payload || {}); } catch (e) {} return Promise.resolve(); }
  function appNotify(msg) { try { if (window.DJApp && window.DJApp.notify) window.DJApp.notify(msg); } catch (e) {} }
  function appBotService() { try { return window.DJApp && window.DJApp.getBotService ? window.DJApp.getBotService() : null; } catch (e) { return null; } }
  function setTextById(id, value) { const el = root.querySelector('#' + id); if (el) el.textContent = String(value); }
  async function refreshAndroidInfo() {
    const Svc = appBotService();
    if (!Svc) { setTextById('settings-notif-status', 'Indisponible pour le moment'); setTextById('settings-service-status', 'Indisponible pour le moment'); setTextById('settings-op-service', 'Indisponible pour le moment'); return; }
    try {
      const info = Svc.deviceInfo ? await Svc.deviceInfo() : null;
      if (info) {
        window.__djDeviceInfo = info;
        var _sv = document.getElementById('sideVersion'); if (_sv) _sv.textContent = 'Version ' + (info.appVersion || '5.1.0');
        setTextById('settings-notif-status', info.notificationsEnabled ? 'Activées' : 'Désactivées');
        setTextById('settings-service-status', info.serviceRunning ? 'En cours d’exécution' : 'Arrêté');
        setTextById('settings-op-service', info.serviceRunning ? 'En cours d’exécution' : 'Arrêté');
        setTextById('settings-op-battery', info.batteryExempt ? 'Exemptée (optimisation ignorée)' : 'Optimisation active');
        setTextById('settings-sec-notif', info.notificationsEnabled ? 'Activées' : 'Désactivées');
        setTextById('settings-sec-battery', info.batteryExempt ? 'Exemptée (optimisation ignorée)' : 'Optimisation active');
        setTextById('settings-op-version', 'Version ' + (info.appVersion || '—'));
        setTextById('settings-support-version', (info.appVersion || '—') + ' (code ' + (info.versionCode || '—') + ')');
      }
    } catch (e) { /* plugin indisponible dans cet aperçu */ }
    try { if (Svc.areNotificationsEnabled) { const n = await Svc.areNotificationsEnabled(); if (n) setTextById('settings-notif-status', n.enabled ? 'Activées' : 'Désactivées'); } } catch (e) {}
    try { if (Svc.isRunning) { const r = await Svc.isRunning(); if (r) { const run = !!r.running; window.__botServiceRunning = run; setTextById('settings-service-status', run ? 'En cours d’exécution' : 'Arrêté'); setTextById('settings-op-service', run ? 'En cours d’exécution' : 'Arrêté'); } } } catch (e) {}
  }

  function emitAction(action, payload = {}) {
    if (action === 'session:reset') {
      if (window.confirm('Déconnecter tous les appareils de ce téléphone ?')) {
        appSend('session:reset');
        appNotify('Déconnexion en cours…');
      }
      return;
    }
    if (action === 'settings:refresh') {
      try { if (window.DJApp && window.DJApp.refreshStats) window.DJApp.refreshStats(); } catch (e) {}
      appSend('bot:status:get');
      appNotify('Actualisation des paramètres...');
      return;
    }
    if (action === 'notif:request') {
      const Svc = appBotService();
      if (Svc && Svc.requestNotifications) { Promise.resolve(Svc.requestNotifications()).then(() => { appNotify('Autorisations de notification demandées.'); refreshAndroidInfo(); }).catch(() => { appNotify('Demande de notification impossible.'); refreshAndroidInfo(); }); }
      else appNotify('Action indisponible pour le moment.');
      return;
    }
    if (action === 'notif:openSettings') {
      const Svc = appBotService();
      if (Svc && Svc.openNotificationSettings) Promise.resolve(Svc.openNotificationSettings()).catch(() => {});
      else appNotify('Action indisponible pour le moment.');
      return;
    }
    if (action === 'notif:refresh') { refreshAndroidInfo(); return; }
    if (action === 'service:start') {
      window.__engineStoppedByUser = false;
      const Svc = appBotService();
      if (Svc && Svc.start) Promise.resolve(Svc.start()).then(() => { appNotify('Le bot est lancé.'); refreshAndroidInfo(); }).catch(() => appNotify('Lancement impossible pour le moment. Réessayez.'));
      else appNotify('Action indisponible pour le moment.');
      return;
    }
    if (action === 'service:stop') {
      window.__engineStoppedByUser = true;
      const Svc = appBotService();
      if (Svc && Svc.stop) Promise.resolve(Svc.stop()).then(() => { appNotify('Le bot est arrêté.'); refreshAndroidInfo(); }).catch(() => appNotify('Arrêt impossible pour le moment. Réessayez.'));
      else appNotify('Action indisponible pour le moment.');
      return;
    }
    if (action === 'battery:request') {
      const Svc = appBotService();
      if (Svc && Svc.requestBatteryExemption) Promise.resolve(Svc.requestBatteryExemption()).then(() => { appNotify('Merci. Le bot peut rester actif même écran éteint.'); refreshAndroidInfo(); }).catch(() => appNotify('Autorisation indisponible pour le moment.'));
      else appNotify('Action indisponible pour le moment.');
      return;
    }
    if (action === 'autostart:open') {
      const Svc = appBotService();
      if (Svc && Svc.openAutoStartSettings) Promise.resolve(Svc.openAutoStartSettings()).catch(() => {});
      else appNotify('Action indisponible pour le moment.');
      return;
    }
    if (action === 'storage:info') { appSend('storage:info'); appNotify('Calcul de l’espace utilisé…'); return; }
    if (action === 'storage:clear') {
      if (window.confirm('Vider les fichiers temporaires ? Vos connexions et vos données sont conservées.')) appSend('storage:clearCache');
      return;
    }
    if (action === 'rights:refresh') { appSend('rights:get'); appSend('premium:get'); appNotify('Actualisation du plan…'); return; }
    if (action === 'logs:open') { try { if (window.DJApp && window.DJApp.go) window.DJApp.go('logs'); } catch (e) {} return; }
    if (action === 'premium:open') { try { if (window.DJApp && window.DJApp.go) window.DJApp.go('premium'); } catch (e) {} return; }
    if (action.indexOf('open:') === 0) { openPage(action.slice(5)); return; }
    if (action.indexOf('nav:') === 0) { try { if (window.DJApp && window.DJApp.go) window.DJApp.go(action.slice(4)); } catch (e) {} return; }
    if (action === 'engine:start') { appSend('bot:start'); appNotify('Démarrage du bot demandé…'); return; }
    if (action === 'engine:stop') { if (window.confirm('Arrêter le bot ? Le bot cessera de répondre dans vos groupes, mais vos données restent sur ce téléphone.')) { appSend('bot:stop'); appNotify('Arrêt du bot…'); } return; }
    if (action === 'engine:restart') { if (window.confirm('Redémarrer le bot ? Il sera de nouveau actif dans quelques secondes.')) { appSend('bot:restart'); appNotify('Redémarrage du bot…'); } return; }
    if (action === 'engine:mode') { var curMode = (window.__djStats && window.__djStats.botMode) || 'public'; appSend('bot:mode:set', { mode: curMode === 'self' ? 'public' : 'self' }); return; }
    if (action === 'devices:refresh') { appSend('sessions:list'); appSend('bot:status:get'); return; }
    if (action === 'diagnostic:refresh') { try { if (window.DJAssistant) window.DJAssistant.renderDiagnostic(document.getElementById('diagList')); } catch (e) {} appSend('storage:info'); appSend('events:get'); appSend('bot:stats:get'); return; }
    if (action === 'report:refresh') { try { if (window.DJAssistant) window.DJAssistant.initReport(); } catch (e) {} return; }
    if (action === 'security:check') { appSend('bot:stats:get'); appSend('storage:info'); appSend('events:get'); appSend('rights:get'); refreshAndroidInfo(); appNotify('Vérification de sécurité en cours…'); return; }
    if (action === 'profile:save') { try { const inp = document.getElementById('profileNameInput'); const v = inp ? inp.value.trim().slice(0, 40) : ''; localStorage.setItem('dj_profile_name', v); if (window.DJProfile) window.DJProfile.renderAll(); if (window.DJSettings) window.DJSettings.update({ name: v || undefined }); appNotify(v ? 'Nom d’affichage enregistré sur cet appareil.' : 'Nom d’affichage effacé : nom par défaut restauré.'); } catch (e) { appNotify('Enregistrement impossible.'); } return; }
    if (action === 'prefs:reset') { if (window.confirm('Réinitialiser vos préférences d’interface (thème, taille de texte, animations, nom d’affichage) ? Vos sessions WhatsApp et les réglages du bot ne seront pas touchés.')) { try { ['theme', 'dj_profile_name'].forEach(function (k) { localStorage.removeItem(k); }); Object.keys(localStorage).filter(function (k) { return k.indexOf('djt_setting_') === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} appNotify('Préférences d’interface réinitialisées.'); } return; }
    if (action === 'assistant:clearHistory') { try { localStorage.removeItem('dj_assistant_history'); } catch (e) {} appNotify('Historique de l’assistant effacé.'); return; }
    if (action === 'onboarding:show') { try { localStorage.removeItem('djs_onboarding_done'); if (window.__showOnboardingIfNeeded) window.__showOnboardingIfNeeded(); } catch (e) {} return; }
    appSend(action, payload);
  }

  function readPreference(key, fallback = '') {
    try {
      const value = localStorage.getItem('djt_setting_' + key);
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem('djt_setting_' + key, String(value));
    } catch (error) {}
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[char]);
  }

  const pages = {
    account: {
      title: 'Mon compte',
      description: 'Votre nom et votre formule, gardés sur votre téléphone. Rien à créer en ligne : votre compte WhatsApp fait foi.',
      notice: 'Aucun compte en ligne à créer. Vos préférences restent sur votre téléphone.',
      groups: [
        {
          title: 'Informations',
          items: [
            ['Nom d’affichage', 'detail-user-name'],
            ['Adresse e-mail de contact', 'detail-user-email'],
            ['Numéro WhatsApp associé', 'settings-whatsapp-number'],
            ['Identifiant local', 'settings-user-id'],
            ['Formule', 'settings-plan']
          ]
        }
      ],
      actions: [
        ['Actualiser le profil', 'settings:refresh'],
        ['Voir l’abonnement et la facturation', 'open:subscription']
      ]
    },
    whatsapp: {
      title: 'WhatsApp et appareils',
      description: 'L’état de votre compte WhatsApp connecté au bot. Si la connexion est perdue, l’écran de connexion permet de la rétablir avec un code à 8 caractères.',
      groups: [
        {
          title: 'État de connexion',
          items: [
            ['État WhatsApp', 'settings-whatsapp-status'],
            ['Numéro associé', 'settings-whatsapp-number'],
            ['Dernière connexion', 'settings-whatsapp-last']
          ]
        }
      ],
      actions: [
        ['Ouvrir l’écran de connexion WhatsApp', 'nav:connect'],
        ['Déconnecter tous les appareils', 'session:reset', 'danger']
      ]
    },
    appearance: {
      title: 'Apparence',
      description: 'Choisissez le thème clair ou sombre. Le changement s’applique immédiatement à toute l’application et est mémorisé sur cet appareil.',
      groups: [
        {
          title: 'Thème',
          items: [
            {
              label: 'Thème de l’application',
              description: 'Choisissez le thème sombre, clair, ou automatique selon le réglage Android de l’appareil.',
              type: 'select',
              key: 'theme',
              options: [
                ['dark', 'Sombre'],
                ['light', 'Clair'],
                ['auto', 'Automatique (selon Android)']
              ]
            }
          ]
        }
      ]
    },
    notifications: {
      title: 'Notifications',
      description: 'Le bot vous prévient des événements importants grâce aux notifications du téléphone. Les états ci-dessous sont relevés sur votre appareil.',
      groups: [
        {
          title: 'État actuel',
          items: [
            ['Notifications système', 'settings-notif-status'],
            ['Bot en arrière-plan', 'settings-service-status']
          ]
        }
      ],
      actions: [
        ['Activer les autorisations de notification', 'notif:request'],
        ['Ouvrir les réglages de notifications', 'notif:openSettings'],
        ['Actualiser l’état', 'notif:refresh']
      ]
    },
    operation: {
      title: 'Garder le bot actif',
      description: 'Autorisez l’app à rester active pour que le bot réponde même écran éteint. Sur de nombreux téléphones, l’économie de batterie coupe les applications : l’autorisation ci-dessous est la plus efficace.',
      notice: 'Sur certains téléphones (Tecno, Infinix, Xiaomi, Samsung…), activez aussi le démarrage au redémarrage pour que le bot reprenne tout seul après un redémarrage.',
      groups: [
        {
          title: 'État actuel',
          items: [
            ['Bot en arrière-plan', 'settings-op-service'],
            ['Fonctionnement en continu', 'settings-op-battery'],
            ['Version de l’application', 'settings-op-version']
          ]
        }
      ],
      actions: [
        ['Lancer le bot', 'service:start'],
        ['Arrêter le bot', 'service:stop'],
        ['Autoriser le fonctionnement en continu', 'battery:request'],
        ['Autoriser le démarrage au redémarrage du téléphone', 'autostart:open'],
        ['Actualiser l’état', 'notif:refresh']
      ]
    },
    security: {
      title: 'Sécurité',
      description: 'Vos données restent sur votre téléphone. Les états ci-dessous sont relevés sur votre appareil.',
      notice: 'Pour protéger l’app, utilisez le verrouillage de votre téléphone (code, empreinte ou visage). Un verrouillage dédié à l’app arrivera bientôt.',
      groups: [
        {
          title: 'Protection de vos données',
          items: [
            ['Connexions WhatsApp', 'settings-sec-sessions'],
            ['Sauvegarde de vos connexions', 'settings-sec-backup'],
            ['Notifications système', 'settings-sec-notif'],
            ['Fonctionnement en continu', 'settings-sec-battery'],
            ['Soucis récents', 'settings-sec-errors']
          ]
        }
      ],
      actions: [
        ['Vérifier l’état de sécurité', 'security:check'],
        ['Ouvrir la connexion WhatsApp', 'nav:connect'],
        ['Ouvrir le diagnostic', 'open:diagnostic'],
        ['Déconnecter tous les appareils', 'session:reset', 'danger']
      ]
    },
    subscription: {
      title: 'Abonnement et facturation',
      description: 'Votre formule actuelle. Les abonnements arrivent bientôt.',
      groups: [
        {
          title: 'Offre',
          items: [
            ['Offre actuelle', 'settings-plan'],
            ['Paiements', 'settings-plan-payments']
          ]
        }
      ],
      actions: [
        ['Actualiser l’offre', 'rights:refresh'],
        ['Ouvrir l’écran Premium', 'premium:open']
      ]
    },
    language: {
      title: 'Langue et région',
      description: 'Choisissez la langue dans laquelle le bot vous répond sur WhatsApp (commandes, menus, automatisations). Le choix est conservé sur votre téléphone.',
      groups: [
        {
          title: 'Langue',
          items: [
            {
              label: 'Langue des réponses du bot',
              description: 'Choix mémorisé sur cet appareil.',
              type: 'select',
              key: 'language',
              options: [
                ['fr', 'Français'],
                ['en', 'English']
              ]
            }
          ]
        }
      ]
    },
    storage: {
      title: 'Stockage et données',
      description: 'L’espace utilisé par le bot sur votre téléphone. Le nettoyage ne supprime que les fichiers temporaires : vos connexions et vos données sont conservées.',
      groups: [
        {
          title: 'Utilisation',
          items: [
            ['Espace total utilisé', 'settings-storage-total']
          ]
        }
      ],
      extraHtml: '<div id="storageSections" class="module-list" style="margin-top:10px"></div>',
      actions: [
        ['Actualiser le calcul', 'storage:info'],
        ['Vider les fichiers temporaires', 'storage:clear', 'danger']
      ]
    },
    support: {
      title: 'Assistance et contact',
      description: 'Tout pour vous dépanner : assistant intégré, centre d’aide, diagnostic, rapport à partager et coordonnées officielles. Aucune de ces pages n’envoie de données sans votre action.',
      extraHtml: '<details class="settings-group"><summary>Informations pour le support</summary>' +
        '<div class="settings-item"><div class="settings-item-copy"><strong>Version de l’app</strong><span id="settings-support-node" class="settings-item-copy"><small>—</small></span></div></div>' +
        '<div class="settings-item"><div class="settings-item-copy"><strong>Numéro de version</strong><span id="settings-support-version" class="settings-item-copy"><small>—</small></span></div></div>' +
        '<div class="settings-item"><div class="settings-item-copy"><strong>Contact</strong><span id="settings-support-contact" class="settings-item-copy"><small>—</small></span></div></div>' +
        '</details>',
      actions: [
        ['Ouvrir l’Assistant DJOUSSE TECH', 'open:assistant'],
        ['Ouvrir le Centre d’aide', 'open:help'],
        ['Ouvrir le diagnostic', 'open:diagnostic'],
        ['Signaler un problème', 'open:report'],
        ['Ouvrir l’Activité', 'logs:open'],
        ['Actualiser le statut', 'settings:refresh']
      ]
    },
    profile: {
      title: 'Mon profil',
      description: 'Votre nom d’affichage et vos préférences, gardés sur votre téléphone.',
      notice: 'Laissez le nom vide pour revenir au nom par défaut « DJOUSSE TECH MD ». L’enregistrement est immédiat.',
      groups: [
        {
          title: 'Affichage',
          items: [
            ['Nom d’affichage', 'detail-profile-name'],
            ['Numéro WhatsApp associé', 'settings-whatsapp-number'],
            ['Formule', 'settings-plan']
          ]
        }
      ],
      extraHtml: '<div class="settings-group"><h3>Profil local</h3>' +
        '<div class="profile-edit"><div class="settings-avatar" id="profileAvatarPreview" data-profile-avatar data-avatar-fallback="DT"></div>' +
        '<div class="profile-edit-actions"><button type="button" class="secondary-btn" id="profilePhotoBtn">Changer la photo</button>' +
        '<button type="button" class="secondary-btn" id="profilePhotoRemove">Retirer la photo</button></div>' +
        '<input id="profilePhotoInput" type="file" accept="image/*" hidden></div>' +
        '<div class="profile-edit-row"><input id="profileNameInput" type="text" maxlength="40" placeholder="Ex. Alex" autocomplete="off"><button type="button" class="primary-btn" id="profileSaveBtn">Enregistrer</button></div></div>',
      actions: [
        ['Ouvrir les préférences générales', 'open:general'],
        ['Ouvrir l’accessibilité', 'open:accessibility']
      ]
    },
    devices: {
      title: 'Appareils connectés',
      description: 'Les comptes WhatsApp que le bot utilise sur ce téléphone. Pour gérer vos autres appareils WhatsApp, ouvrez WhatsApp → Appareils connectés sur votre téléphone principal.',
      notice: 'Déconnecter un appareil retire le bot de ce compte. Vous devrez refaire une connexion pour le réutiliser.',
      extraHtml: '<div id="settingsSessionsList" class="module-list"></div>',
      actions: [
        ['Actualiser la liste', 'devices:refresh'],
        ['Ouvrir la connexion WhatsApp', 'nav:connect']
      ]
    },
    accessibility: {
      title: 'Accessibilité',
      description: 'Des réglages d’affichage locaux, appliqués immédiatement, pour adapter l’interface à votre confort visuel et à votre façon d’utiliser le téléphone.',
      groups: [
        {
          title: 'Affichage',
          items: [
            {
              label: 'Taille du texte',
              description: 'Augmente la taille des textes dans toute l’application.',
              type: 'select',
              key: 'textsize',
              options: [
                ['normal', 'Standard'],
                ['large', 'Grande'],
                ['xl', 'Très grande']
              ]
            },
            {
              label: 'Animations',
              description: 'Réduit les transitions d’écran si elles vous gênent ou ralentissent l’appareil.',
              type: 'select',
              key: 'motion',
              options: [
                ['full', 'Complètes'],
                ['reduced', 'Réduites']
              ]
            }
          ]
        }
      ],
      actions: [
        ['Ouvrir l’apparence', 'open:appearance']
      ]
    },
    general: {
      title: 'Préférences générales',
      description: 'Un aperçu rapide de vos réglages d’interface actuels, avec des raccourcis vers les pages correspondantes. Ces préférences sont locales à cet appareil.',
      groups: [
        {
          title: 'État actuel',
          items: [
            ['Thème', 'gen-theme'],
            ['Langue', 'gen-language'],
            ['Notifications système', 'settings-notif-status'],
            ['Service du bot', 'settings-service-status']
          ]
        }
      ],
      actions: [
        ['Apparence', 'open:appearance'],
        ['Langue et région', 'open:language'],
        ['Notifications', 'open:notifications']
      ]
    },
    engine: {
      title: 'État du bot',
      description: 'Votre assistant fonctionne entièrement sur ce téléphone. Cette page montre son état actuel.',
      notice: 'Arrêter le bot fait cesser ses réponses, mais vos données restent sur le téléphone : redémarrer le reconnecte tout seul.',
      groups: [
        {
          title: 'État actuel',
          items: [
            ['État', 'data-engine-status'],
            ['Appareils connectés', 'data-engine-sessions'],
            ['Commandes disponibles', 'data-engine-commands']
          ]
        }
      ],
      actions: [
        ['Démarrer le bot', 'engine:start'],
        ['Arrêter le bot', 'engine:stop'],
        ['Redémarrer le bot', 'engine:restart'],
        ['Changer de mode', 'engine:mode']
      ]
    },
    performance: {
      title: 'Consommation et performances',
      description: 'L’énergie et l’espace que le bot utilise sur votre téléphone, et les réglages qui comptent le plus.',
      notice: 'Les automatismes de présence (« toujours en ligne », frappe automatique) consomment davantage de batterie : désactivez-les si l’autonomie compte le plus pour vous.',
      groups: [
        {
          title: 'Charge actuelle',
          items: [
            ['Temps de fonctionnement', 'settings-perf-uptime'],
            ['Espace utilisé par le bot', 'settings-storage-total'],
            ['Appareils connectés', 'data-engine-sessions'],
            ['Commandes disponibles', 'data-engine-commands']
          ]
        }
      ],
      actions: [
        ['Ouvrir les automatisations', 'nav:automations'],
        ['Ouvrir Stockage local', 'open:storage']
      ]
    },
    privacy: {
      title: 'Confidentialité',
      description: 'Ce que l’app garde, où, et comment le supprimer. Vos données restent sur votre téléphone ; seuls les échanges avec WhatsApp, nécessaires à la connexion, sortent de l’appareil.',
      notice: 'Les commandes d’intelligence artificielle peuvent envoyer le texte tapé à un service externe configuré. L’assistant en ligne, lui, est désactivé par défaut.',
      groups: [
        {
          title: 'En résumé, sur cet appareil',
          items: [
            ['Espace total utilisé', 'settings-storage-total'],
            ['Appareils connectés', 'data-engine-sessions'],
            ['Assistant en ligne', 'settings-privacy-remote']
          ]
        }
      ],
      actions: [
        ['Données utilisées', 'open:privacy-data'],
        ['Conservation des données', 'open:privacy-retention'],
        ['Permissions', 'open:privacy-permissions'],
        ['Gestion des données', 'open:privacy-manage']
      ]
    },
    'privacy-data': {
      title: 'Données utilisées',
      description: 'Catégorie par catégorie : ce qui est concerné, pourquoi, où c’est conservé, et comment le supprimer.',
      extraHtml: '<div class="settings-group"><h3>Connexion WhatsApp</h3><p class="settings-rich-text">Les informations nécessaires pour rester connecté, gardées dans l’espace privé de l’app avec une sauvegarde sécurisée. Suppression : déconnectez l’appareil (Appareils connectés) ou depuis WhatsApp → Appareils connectés sur le téléphone principal.</p></div>' +
        '<div class="settings-group"><h3>Groupes et membres</h3><p class="settings-rich-text">Noms et participants des groupes que le bot peut voir une fois connecté, nécessaires aux protections et aux groupes autorisés. Conservés sur votre téléphone. Jamais envoyés à DJOUSSE TECH.</p></div>' +
        '<div class="settings-group"><h3>Préférences et réglages</h3><p class="settings-rich-text">Vos choix dans l’app (thème, protections par groupe, automatisations), stockés sur votre téléphone. Suppression : réglez les valeurs souhaitées, videz les fichiers temporaires, ou réinitialisez les préférences (Gestion des données).</p></div>' +
        '<div class="settings-group"><h3>Activité</h3><p class="settings-rich-text">Ce que le bot a fait récemment, gardé sur votre téléphone dans une limite automatique. Suppression : Stockage local → Vider les fichiers temporaires.</p></div>' +
        '<div class="settings-group"><h3>Messages traités par le bot</h3><p class="settings-rich-text">Les messages que le bot doit traiter (commandes, protections) sont lus sur WhatsApp au moment où ils arrivent. Les commandes d’IA peuvent transmettre le texte de la demande au service configuré ; sans service actif, aucun contenu n’est envoyé à un tiers.</p></div>' +
        '<div class="settings-group"><h3>Diagnostic et assistance</h3><p class="settings-rich-text">Le diagnostic décrit l’état de l’app (version, états, compteurs) sans vos numéros ni vos messages. Le rapport de problème est préparé sur votre téléphone : vous choisissez de le copier ou de le partager, rien n’est envoyé automatiquement.</p></div>',
      actions: [
        ['Ouvrir la conservation des données', 'open:privacy-retention']
      ]
    },
    'privacy-retention': {
      title: 'Conservation des données',
      description: 'Combien de temps chaque donnée reste sur votre téléphone, et comment la nettoyer quand vous le souhaitez.',
      extraHtml: '<div class="settings-group"><h3>Connexions WhatsApp</h3><p class="settings-rich-text">Conservées jusqu’à ce que vous déconnectiez un appareil ou tous les appareils. Elles permettent au bot de rester connecté sans nouvelle connexion à chaque ouverture.</p></div>' +
        '<div class="settings-group"><h3>Activité et événements</h3><p class="settings-rich-text">L’historique d’activité est gardé dans une limite automatique. Les événements récents sont gardés en mémoire le temps que l’app reste ouverte. Le nettoyage efface l’activité et les fichiers temporaires sans toucher à vos connexions ni à vos données.</p></div>' +
        '<div class="settings-group"><h3>Historique de l’assistant</h3><p class="settings-rich-text">Vos échanges avec l’assistant sont conservés sur votre téléphone (60 messages maximum) pour retrouver le contexte. « Recommencer » dans l’assistant, ou l’action ci-dessous, les efface.</p></div>' +
        '<div class="settings-group"><h3>Exports</h3><p class="settings-rich-text">Aucune copie de vos données n’est envoyée en ligne. Le rapport de diagnostic peut être copié et partagé par vos soins depuis Signaler un problème.</p></div>',
      actions: [
        ['Effacer l’historique de l’assistant', 'assistant:clearHistory'],
        ['Ouvrir Stockage local', 'open:storage']
      ]
    },
    'privacy-permissions': {
      title: 'Permissions',
      description: 'Les autorisations demandées par l’app, et ce que chacune permet concrètement.',
      groups: [
        {
          title: 'État actuel',
          items: [
            ['Notifications', 'settings-notif-status'],
            ['Fonctionnement en continu', 'settings-op-battery'],
            ['Bot en arrière-plan', 'settings-service-status']
          ]
        }
      ],
      extraHtml: '<div class="settings-group"><h3>Réseau (Internet)</h3><p class="settings-rich-text">Indispensable pour rester connecté à WhatsApp et pour les commandes (recherche, météo, médias…). Sans réseau, le bot se met en pause puis se reconnecte dès le retour du réseau.</p></div>' +
        '<div class="settings-group"><h3>Rester actif en arrière-plan</h3><p class="settings-rich-text">Permet au bot de continuer quand l’écran est éteint ou que vous utilisez une autre application. La notification visible associée peut être arrêtée à tout moment depuis la notification elle-même.</p></div>' +
        '<div class="settings-group"><h3>Démarrage au redémarrage du téléphone</h3><p class="settings-rich-text">Permet d’afficher la notification « Touchez pour relancer le bot » après un redémarrage. Un toucher sur la notification relance le bot.</p></div>' +
        '<div class="settings-group"><h3>Batterie</h3><p class="settings-rich-text">L’autorisation demandée empêche le téléphone de couper le bot en veille. C’est le réglage le plus efficace sur les téléphones qui économisent beaucoup la batterie.</p></div>',
      actions: [
        ['Ouvrir les réglages de notifications', 'notif:openSettings'],
        ['Autoriser le fonctionnement en continu', 'battery:request'],
        ['Actualiser les états', 'notif:refresh']
      ]
    },
    'privacy-manage': {
      title: 'Gestion des données',
      description: 'Actions sur vos données. Les opérations importantes demandent toujours une confirmation, et vos connexions ne sont jamais supprimées par le nettoyage des fichiers temporaires.',
      groups: [
        {
          title: 'Espace actuel',
          items: [
            ['Espace total utilisé', 'settings-storage-total']
          ]
        }
      ],
      actions: [
        ['Préparer un rapport pour le support', 'open:report'],
        ['Vider les fichiers temporaires', 'storage:clear', 'danger'],
        ['Réinitialiser les préférences d’affichage', 'prefs:reset', 'danger'],
        ['Déconnecter tous les appareils', 'session:reset', 'danger']
      ]
    },
    backup: {
      title: 'Sauvegarde et restauration',
      description: 'Vos connexions sont sauvegardées sur votre téléphone, pour retrouver le bot actif après un souci.',
      notice: 'Aucune sauvegarde en ligne : si vous changez de téléphone, il faudra refaire une connexion sur le nouvel appareil.',
      groups: [
        {
          title: 'État actuel',
          items: [
            ['Sauvegardes présentes', 'settings-backup-bytes'],
            ['Appareils connectés', 'data-engine-sessions']
          ]
        }
      ],
      actions: [
        ['Ouvrir Stockage local', 'open:storage'],
        ['Actualiser', 'storage:info']
      ]
    },
    assistant: {
      title: 'Assistant DJOUSSE TECH',
      description: 'Votre assistant intelligent pour comprendre, configurer et dépanner DJOUSSE TECH MD.',
      extraHtml: '<div id="assistantChat"></div>',
      actions: []
    },
    help: {
      title: 'Centre d’aide',
      description: 'Des guides pas à pas, sans jargon, pour utiliser chaque fonction de l’application. Recherchez un sujet ou parcourez les catégories.',
      extraHtml: '<div id="helpCenter"></div>',
      actions: []
    },
    diagnostic: {
      title: 'Diagnostic',
      description: 'Des vérifications faites sur votre téléphone : connexion WhatsApp, fonctionnement en arrière-plan, batterie, stockage et soucis récents.',
      extraHtml: '<div id="diagList" class="module-list"></div>',
      actions: [
        ['Relancer le diagnostic', 'diagnostic:refresh'],
        ['Redémarrer le bot', 'engine:restart'],
        ['Ouvrir l’Activité', 'logs:open'],
        ['Vider les fichiers temporaires', 'storage:clear', 'danger']
      ]
    },
    report: {
      title: 'Signaler un problème',
      description: 'Décrivez le problème, puis copiez le rapport préparé sur votre téléphone et envoyez-le à l’assistance par le canal de votre choix. Rien n’est envoyé automatiquement.',
      extraHtml: '<div class="settings-group"><h3>Votre description</h3><textarea id="reportDesc" rows="4" placeholder="Que se passe-t-il ? Que faisiez-vous juste avant ?"></textarea></div><details class="settings-group"><summary>Informations pour le support</summary><p class="settings-rich-text">Ces informations aident l’assistance à vous répondre. Elles ne contiennent ni votre numéro ni le contenu de vos messages.</p><textarea id="reportText" rows="12" readonly></textarea><button type="button" class="primary-btn full" id="reportCopyBtn" style="margin-top:10px">Copier le rapport</button></details>',
      actions: [
        ['Régénérer le rapport', 'report:refresh'],
        ['Ouvrir le diagnostic', 'open:diagnostic']
      ]
    },
    terms: {
      title: 'Conditions d’utilisation',
      description: 'Les règles d’usage de DJOUSSE TECH MD, en langage clair.',
      extraHtml: '<div class="settings-group"><p class="settings-rich-text">DJOUSSE TECH MD vous permet de gérer un bot WhatsApp directement sur votre téléphone. En l’utilisant, vous acceptez d’en faire un usage responsable et conforme à la loi applicable dans votre pays.</p></div>' +
        '<div class="settings-group"><h3>Responsabilités</h3><p class="settings-rich-text">Vous êtes responsable des actions effectuées via votre compte WhatsApp et des contenus diffusés par le bot dans vos groupes. N’utilisez pas l’application pour du spam, du démarchage abusif, du contenu illégal ou toute activité nuisant à autrui.</p></div>' +
        '<div class="settings-group"><h3>À savoir</h3><p class="settings-rich-text">La connexion utilisée par le bot n’est pas officielle : WhatsApp peut restreindre un numéro automatisé (voir la FAQ du Centre d’aide). Le fonctionnement continu dépend aussi des réglages de votre téléphone (batterie, arrière-plan) et ne peut pas être garanti à 100 %.</p></div>' +
        '<div class="settings-group"><h3>Distribution</h3><p class="settings-rich-text">L’application est distribuée directement par DJOUSSE TECH EVOLUTION. N’installez l’application que depuis la source officielle du projet.</p></div>',
      actions: [
        ['Ouvrir la politique de confidentialité', 'open:privacy-policy']
      ]
    },
    'privacy-policy': {
      title: 'Politique de confidentialité',
      description: 'Ce que l’application fait de vos données, en résumé fidèle à son fonctionnement réel.',
      extraHtml: '<div class="settings-group"><h3>Données sur votre téléphone</h3><p class="settings-rich-text">Vos connexions, réglages et historique d’activité sont conservés dans l’espace privé de l’app sur votre téléphone. DJOUSSE TECH ne reçoit pas ces données.</p></div>' +
        '<div class="settings-group"><h3>Communications nécessaires</h3><p class="settings-rich-text">Le bot échange avec WhatsApp pour rester connecté. Certaines commandes (recherche, météo, médias…) font appel à des services publics tiers à votre demande. Les commandes d’IA peuvent transmettre le texte de la demande au service configuré dans le bot.</p></div>' +
        '<div class="settings-group"><h3>Assistant DJOUSSE TECH</h3><p class="settings-rich-text">En mode local (par défaut), vos questions restent sur votre téléphone. Si vous activez l’assistant en ligne, seule votre question et un contexte sans données personnelles sont envoyés au service configuré.</p></div>' +
        '<div class="settings-group"><h3>Vos choix</h3><p class="settings-rich-text">Videz les fichiers temporaires, déconnectez un appareil, désactivez l’assistant en ligne ou déconnectez tous les appareils depuis les pages Confidentialité et Sécurité. Contact officiel du projet : Beautegar@gmail.com.</p></div>',
      actions: [
        ['Ouvrir Confidentialité', 'open:privacy']
      ]
    },
    licenses: {
      title: 'Licences et crédits',
      description: 'Les composants embarqués dans l’application et leurs licences.',
      extraHtml: '<div class="settings-group"><h3>Composants principaux</h3><p class="settings-rich-text">Connexion WhatsApp · Interface de l’app · Moteur local · Vidéo et audio · Images et stickers · Icônes Lucide (licence ISC) · Composants Android (licence Apache-2.0). Les textes complets des licences sont fournis avec l’application.</p></div>' +
        '<div class="settings-group"><h3>Application</h3><p class="settings-rich-text">DJOUSSE TECH MD — DJOUSSE TECH EVOLUTION.</p></div>',
      actions: []
    },
    about: {
      title: 'À propos de DJOUSSE TECH',
      description: 'DJOUSSE TECH MD gère votre bot WhatsApp directement sur votre téléphone : communautés, commandes et automatisations, en toute simplicité.',
      groups: [
        {
          title: 'Application',
          items: [
            ['Nom de l’application', 'settings-app-name'],
            ['Version de l’application', 'settings-app-version'],
            ['Android minimal pris en charge', 'settings-about-minandroid'],
            ['Mises à jour', 'settings-about-update'],
            ['Développeur', 'settings-developer'],
            ['Numéro de version', 'settings-build']
          ]
        }
      ],
      actions: [
        ['Conditions d’utilisation', 'open:terms'],
        ['Politique de confidentialité', 'open:privacy-policy'],
        ['Licences et crédits', 'open:licenses'],
        ['Revoir le parcours de bienvenue', 'onboarding:show']
      ]
    },
    updates: {
      title: 'Mises à jour',
      description: 'Vérifiez la disponibilité d’une nouvelle version, téléchargez-la et installez-la directement depuis l’application.',
      extraHtml: '<div class="settings-group"><h3>Version installée</h3>' +
        '<div class="settings-item"><div class="settings-item-copy"><strong>DJOUSSE TECH MD</strong><small id="updateCurrent">Version inconnue</small></div></div>' +
        '<div class="settings-item"><div class="settings-item-copy"><strong>Dernière vérification</strong><small id="updateLast">Jamais</small></div></div></div>' +
        '<div class="settings-group"><h3>Mise à jour</h3>' +
        '<p class="settings-rich-text" id="updateStatus">Vérifiez si une nouvelle version est disponible.</p>' +
        '<div id="updateNotes" class="update-notes" hidden></div>' +
        '<div id="updateProgress" class="settings-rich-text" hidden></div>' +
        '<button class="settings-action" type="button" id="btnCheckUpdate">Vérifier les mises à jour</button>' +
        '<button class="settings-action" type="button" id="btnDownloadUpdate" hidden>Télécharger et installer</button>' +
        '<button class="settings-action" type="button" id="btnPickApk">Installer une mise à jour depuis le téléphone</button></div>',
      actions: []
    },
    danger: {
      title: 'Zone sensible',
      description: 'Opérations importantes et irréversibles. Elles demandent toujours une confirmation, et la déconnexion de tous les appareils demande ensuite une nouvelle connexion WhatsApp.',
      actions: [
        ['Déconnecter tous les appareils', 'session:reset', 'danger']
      ]
    }
  };

  function createItem(item) {
    if (typeof item === 'object' && item.type === 'select') {
      let value = readPreference(item.key, item.options[0][0]);
      if (item.key === 'theme') { try { value = localStorage.getItem('theme') || value; } catch (e) {} }
      return `
        <div class="settings-item">
          <div class="settings-item-copy">
            <strong>${escapeHTML(item.label)}</strong>
            <small>${escapeHTML(item.description || '')}</small>
          </div>
          <select data-setting-select="${escapeHTML(item.key)}">
            ${item.options.map(([v, label]) => `<option value="${escapeHTML(v)}" ${v === value ? 'selected' : ''}>${escapeHTML(label)}</option>`).join('')}
          </select>
        </div>`;
    }
    const [label, valueId] = item;
    const valAttr = String(valueId).indexOf('data-') === 0 ? (' ' + valueId + '=""') : (' id="' + escapeHTML(valueId) + '"');
    return `
      <div class="settings-item">
        <div class="settings-item-copy">
          <strong>${escapeHTML(label)}</strong>
        </div>
        <span${valAttr} class="settings-item-copy">
          <small>Non connecté</small>
        </span>
      </div>`;
  }

  function openPage(pageId) {
    const page = pages[pageId];
    if (!page) {
      home.hidden = true;
      detail.hidden = false;
      detailContent.innerHTML = '<h2 class="settings-detail-title">Section en préparation</h2><p class="settings-detail-description">Cette section arrive bientôt.</p>';
      return;
    }
    home.hidden = true;
    detail.hidden = false;
    detailContent.innerHTML = `
      <h2 class="settings-detail-title">${escapeHTML(page.title)}</h2>
      <p class="settings-detail-description">${escapeHTML(page.description)}</p>
      ${page.notice ? '<p class="settings-notice">' + escapeHTML(page.notice) + '</p>' : ''}
      ${(page.groups || []).map(group => `
        <div class="settings-group">
          <h3>${escapeHTML(group.title)}</h3>
          ${group.items.map(createItem).join('')}
        </div>
      `).join('')}
      ${page.extraHtml || ''}
      ${(page.actions || []).map(([label, action, type]) => `
        <button class="settings-action ${type === 'danger' ? 'danger' : ''}" type="button" data-settings-action="${escapeHTML(action)}">
          ${escapeHTML(label)} ${window.DJIcon ? window.DJIcon('chevron-right', 16) : ''}
        </button>
      `).join('')}
    `;
    detail.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { const _s = (window.DJApp && window.DJApp.getStatus) ? window.DJApp.getStatus() : {}; window.DJSettings.update({ whatsappNumber: _s.number ? '+' + _s.number : 'Non lié', whatsappStatus: _s.state || 'En attente' }); } catch (e) {}
    if (pageId === 'notifications' || pageId === 'operation') refreshAndroidInfo();
    if (pageId === 'updates' && window.DJUpdates) window.DJUpdates.initPage();
    if (pageId === 'storage') appSend('storage:info');
    if (pageId === 'subscription' || pageId === 'security') { appSend('rights:get'); appSend('premium:get'); if (pageId === 'security') setTextById('settings-security-storage', 'Stockage privé local de l’application'); }
    if (pageId === 'support') {
      const st = window.__djStats || {};
      setTextById('settings-support-node', st.nodeVersion || '—');
      setTextById('settings-support-version', (window.__djDeviceInfo && window.__djDeviceInfo.appVersion) ? window.__djDeviceInfo.appVersion + ' (code ' + window.__djDeviceInfo.versionCode + ')' : '—');
      setTextById('settings-support-contact', 'Beautegar@gmail.com');
      refreshAndroidInfo();
    }
    if (pageId === 'assistant') { try { if (window.DJAssistant) window.DJAssistant.initChat(document.getElementById('assistantChat')); } catch (e) {} }
    if (pageId === 'help') { try { if (window.DJAssistant) window.DJAssistant.initHelp(document.getElementById('helpCenter')); } catch (e) {} }
    if (pageId === 'diagnostic') { try { if (window.DJAssistant) window.DJAssistant.renderDiagnostic(document.getElementById('diagList')); } catch (e) {} appSend('storage:info'); appSend('events:get'); appSend('bot:stats:get'); }
    if (pageId === 'report') { try { if (window.DJAssistant) window.DJAssistant.initReport(); } catch (e) {} }
    if (pageId === 'devices') { appSend('sessions:list'); appSend('bot:status:get'); }
    if (pageId === 'profile') {
      try { const inp = document.getElementById('profileNameInput'); if (inp) inp.value = localStorage.getItem('dj_profile_name') || ''; const sb = document.getElementById('profileSaveBtn'); if (sb) sb.addEventListener('click', function () { emitAction('profile:save'); });
        if (window.DJProfile) window.DJProfile.renderAll();
        const pb = document.getElementById('profilePhotoBtn'), pin = document.getElementById('profilePhotoInput'), pr = document.getElementById('profilePhotoRemove');
        if (pb && pin) { pb.addEventListener('click', function () { pin.click(); }); pin.addEventListener('change', function () { const f = pin.files && pin.files[0]; if (!f || !window.DJProfile) return; window.DJProfile.readAndResize(f).then(function (d) { try { localStorage.setItem('dj_profile_photo_custom', '1'); } catch (e) {} window.DJProfile.setPhoto(d); appNotify('Photo de profil mise à jour.'); }).catch(function () { appNotify('Photo invalide. Choisissez une image.'); }); }); }
        if (pr) pr.addEventListener('click', function () { if (window.DJProfile) { try { localStorage.removeItem('dj_profile_photo_custom'); } catch (e) {} window.DJProfile.setPhoto(''); appNotify('Photo de profil retirée.'); } });
      } catch (e) {}
      refreshAndroidInfo();
    }
    if (pageId === 'engine') { appSend('bot:stats:get'); }
    if (pageId === 'performance') { appSend('bot:stats:get'); appSend('storage:info'); try { var stP = window.__djStats || {}; setTextById('settings-perf-uptime', stP.uptimeMs != null ? Math.floor(stP.uptimeMs / 60000) + ' min' : '—'); } catch (e) {} }
    if (pageId === 'security') {
      appSend('bot:stats:get'); appSend('storage:info'); appSend('events:get'); refreshAndroidInfo();
      try {
        var stS = window.__djStats || {};
        setTextById('settings-sec-sessions', stS.sessions != null ? (stS.sessions + ' session(s) sur cet appareil') : '—');
        var evs = (window.DJApp && window.DJApp.getEvents) ? window.DJApp.getEvents() : [];
        var nerr = evs.filter(function (e) { return e.level === 'err'; }).length;
        setTextById('settings-sec-errors', nerr ? nerr + ' erreur(s) récente(s) — voir les journaux' : 'Aucune erreur récente');
        var bk = ((window.__djStorage || {}).sections || []).find(function (s) { return s.key === 'backups'; });
        if (bk) setTextById('settings-sec-backup', 'Sauvegardes chiffrées présentes (' + bk.files + ' fichier(s))');
      } catch (e) {}
    }
    if (pageId === 'privacy') { appSend('assistant:getPrefs'); appSend('storage:info'); appSend('bot:stats:get'); }
    if (pageId === 'about') { try { var stA = window.__djStats || {}; setTextById('settings-about-node', stA.nodeVersion || '—'); } catch (e) {} }
    if (pageId === 'general') { try { setTextById('gen-theme', localStorage.getItem('theme') === 'light' ? 'Clair' : 'Sombre'); setTextById('gen-language', localStorage.getItem('djt_setting_language') || 'Français'); } catch (e) {} refreshAndroidInfo(); }
  }

  root.addEventListener('click', event => {
    const category = event.target.closest('[data-settings-page]');
    if (category) {
      openPage(category.dataset.settingsPage);
      return;
    }
    if (event.target.closest('#settings-back')) {
      detail.hidden = true;
      home.hidden = false;
      return;
    }
    const actionButton = event.target.closest('[data-settings-action]');
    if (actionButton) {
      emitAction(actionButton.dataset.settingsAction);
    }
  });

  root.addEventListener('change', event => {
    const sel = event.target.closest('[data-setting-select]');
    if (!sel) return;
    const key = sel.dataset.settingSelect;
    const val = sel.value;
    savePreference(key, val);
    if (key === 'theme') {
      try { localStorage.setItem('theme', val); } catch (e) {}
      try { if (window.DJApp && window.DJApp.applyTheme) window.DJApp.applyTheme(val); } catch (e) {}
      appNotify('Thème mis à jour.');
    }
    if (key === 'textsize') { document.documentElement.dataset.textsize = val === 'normal' ? '' : val; document.documentElement.style.fontSize = val === 'xl' ? '19px' : (val === 'large' ? '17.5px' : ''); appNotify('Taille du texte mise à jour.'); }
    if (key === 'motion') { document.body.classList.toggle('reduce-motion', val === 'reduced'); appNotify('Préférence d’animations enregistrée.'); }
    if (key === 'language') { try { localStorage.setItem('dj_bot_lang', val); } catch (e) {} try { if (window.DJApp && window.DJApp.send) window.DJApp.send('bot:language:set', { lang: val }); } catch (e) {} appNotify('Langue enregistrée. Le bot répondra dans la langue choisie.'); }
  });

  if (search) {
    search.addEventListener('input', () => {
      const query = search.value.trim().toLowerCase();
      let visibleCount = 0;
      root.querySelectorAll('.settings-category').forEach(category => {
        const visible = category.textContent.toLowerCase().includes(query);
        category.hidden = !visible;
        if (visible) visibleCount++;
      });
      const noRes = root.querySelector('#settings-no-results');
      if (noRes) noRes.hidden = visibleCount > 0;
    });
  }

  const clearBtn = root.querySelector('#settings-search-clear');
  if (clearBtn && search) {
    clearBtn.addEventListener('click', () => {
      search.value = '';
      search.dispatchEvent(new Event('input'));
    });
  }

  const refreshBtn = root.querySelector('#settings-refresh');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      emitAction('settings:refresh');
    });
  }

  try {
    const _ts = localStorage.getItem('djt_setting_textsize');
    if (_ts) document.documentElement.dataset.textsize = _ts === 'normal' ? '' : _ts;
    if (_ts === 'large') document.documentElement.style.fontSize = '17.5px';
    if (_ts === 'xl') document.documentElement.style.fontSize = '19px';
    if (localStorage.getItem('djt_setting_motion') === 'reduced') document.body.classList.add('reduce-motion');
  } catch (e) {}

  window.DJSettings = {
    open: openPage,
    update(data = {}) {
      const fields = {
        'settings-user-name': data.name || (function () { try { return localStorage.getItem('dj_profile_name') || 'DJOUSSE TECH MD'; } catch (e) { return 'DJOUSSE TECH MD'; } })(),
        'detail-user-name': data.name || (function () { try { return localStorage.getItem('dj_profile_name') || 'DJOUSSE TECH MD'; } catch (e) { return 'DJOUSSE TECH MD'; } })(),
        'detail-profile-name': data.name || (function () { try { return localStorage.getItem('dj_profile_name') || 'DJOUSSE TECH MD'; } catch (e) { return 'DJOUSSE TECH MD'; } })(),
        'settings-user-email': data.email || 'Centre de contrôle',
        'detail-user-email': data.email || 'Centre de contrôle',
        'settings-whatsapp-number': data.whatsappNumber || data.phone || 'Non lié',
        'settings-user-id': data.userId || 'dtm_user',
        'settings-account-status': data.accountStatus || 'Actif',
        'settings-whatsapp-status': data.whatsappStatus || 'En attente',
        'settings-whatsapp-last': data.lastConnection || 'Jamais',
        'settings-app-name': 'DJOUSSE TECH MD',
        'settings-developer': 'DJOUSSE TECH',
        'settings-version': (function () { try { const di = window.__djDeviceInfo; if (di && di.appVersion) return 'Version ' + di.appVersion; } catch (e) {} return 'Version 5.1.0'; })(),
        'settings-app-version': (function () { try { const di = window.__djDeviceInfo; if (di && di.appVersion) return 'Version ' + di.appVersion; } catch (e) {} return (data.version ? 'Version ' + data.version : 'Version 5.1.0'); })(),
        'settings-build': (function () { try { const di = window.__djDeviceInfo; if (di && di.versionCode) return String(di.versionCode); } catch (e) {} return '—'; })(),
        'settings-about-node': data.nodeVersion || '—',
        'settings-about-minandroid': 'Android 7.0 et supérieur',
        'settings-about-update': 'Gérez les mises à jour dans Paramètres → Mises à jour'
      };
      Object.entries(fields).forEach(([id, value]) => {
        const el = root.querySelector('#' + id);
        if (el) el.textContent = String(value);
      });
    }
  };

  const _initialStatus = (window.DJApp && window.DJApp.getStatus) ? window.DJApp.getStatus() : {};
  window.DJSettings.update({
    whatsappNumber: _initialStatus.number ? '+' + _initialStatus.number : 'Non lié',
    whatsappStatus: _initialStatus.state || 'En attente',
    version: (window.__djDeviceInfo && window.__djDeviceInfo.appVersion) ? window.__djDeviceInfo.appVersion : '5.4.0'
  });
})();
