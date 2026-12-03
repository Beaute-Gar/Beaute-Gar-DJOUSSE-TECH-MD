# POLITIQUE DE CONFIDENTIALITÉ - DJOUSSE TECH EVOLUTION

**Dernière mise à jour** : 28 Novembre 2026  
**Éditeur** : DJOUSSE TECH EVOLUTION  
**Contact Support** : Beautegar@gmail.com  
**Application** : DJOUSSE TECH (com.djoussetech.md)  

---

## 1. ENGAGEMENT DE CONFIDENTIALITÉ

Chez **DJOUSSE TECH EVOLUTION**, la protection de votre vie privée et la sécurité de vos données personnelles constituent notre priorité absolue. 

L'application **DJOUSSE TECH** a été conçue selon le principe du **traitement 100% local sur l'appareil**. Cela signifie que l'ensemble des opérations, analyses, automatisations, gestion de messages et traitements multimédias s'exécutent directement sur votre smartphone Android, sans aucune transmission vers des serveurs tiers non autorisés.

---

## 2. DONNÉES COLLECTÉES ET UTILISATION

### A. Traitements effectués exclusivement en local sur l'appareil
- **Numéro de téléphone et identifiant de session** : Utilisés uniquement pour établir la liaison locale sécurisée via le protocole officiel WebSocket.
- **Messages et contenus multimédias** : Traités temporairement en mémoire vive sur votre téléphone pour exécuter les commandes demandées (ex: création de stickers, résumé par IA, conversion média).
- **Préférences et réglages** : Enregistrés dans le stockage privé de l'application (`SharedPreferences` et bases de données locales SQLite).

### B. Aucune collecte ni vente de données
- Nous **ne collectons**, **ne vendons**, **ne louons** et **ne partageons** aucune donnée personnelle ni aucun contenu de vos conversations à des tiers, régies publicitaires ou courtiers en données.
- Aucun outil de traçage publicitaire (SDK Analytics tiers, Facebook Pixel, AdMob) n'est intégré dans l'application.

---

## 3. PERMISSIONS ANDROID UTILISÉES ET JUSTIFICATION

| Permission Android | Invoquée pour |
| :--- | :--- |
| `INTERNET`, `ACCESS_NETWORK_STATE` | Communication réseau nécessaire à la liaison WhatsApp. |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SPECIAL_USE` | Maintien du service local d'arrière-plan pour répondre aux commandes en temps réel. |
| `POST_NOTIFICATIONS` | Affichage de la notification persistante de statut et des alertes système (Android 13+). |
| `WAKE_LOCK` | Maintien de l'activité du processeur pendant l'exécution des tâches lourdes. |
| `READ_MEDIA_IMAGES / VIDEO / AUDIO` | Sélection des fichiers locaux par l'utilisateur pour la création de stickers ou conversions. |

---

## 4. GOOGLE PLAY BILLING ET ACHATS IN-APP

Les transactions et abonnements Premium sont gérés exclusivement via la bibliothèque officielle **Google Play Billing Library**. 
- Vos informations de carte bancaire ou moyen de paiement sont traitées de manière totalement sécurisée par **Google Play**.
- DJOUSSE TECH EVOLUTION n'a jamais accès à vos données financières de paiement.

---

## 5. DROIT DE SUPPRESSION ET DE RÉINITIALISATION

Vous conservez à tout moment le contrôle total de vos données :
- **Suppression locale immédiate** : Un bouton dédié dans l'onglet *Confiance* de l'application permet de purger instantanément toutes les sessions, bases de données et fichiers de votre téléphone.
- **Désinstallation** : La désinstallation de l'application entraîne la suppression définitive et irréversible de l'ensemble de ses données locales.

---

## 6. CONTACT SUPPORT ET MODIFICATIONS

Pour toute question relative à cette politique de confidentialité ou à l'exercice de vos droits :
- **Email** : Beautegar@gmail.com
- **Site Web** : https://beaute-gar-djousse-tech-md-web.vercel.app
