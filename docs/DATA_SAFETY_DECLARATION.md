# DÉCLARATION SÉCURITÉ DES DONNÉES (DATA SAFETY) - GOOGLE PLAY CONSOLE

Ce guide résume les réponses exactes à fournir dans le formulaire **Sécurité des données (Data Safety)** de la Google Play Console pour l'application **DJOUSSE TECH** (`com.djoussetech.md`).

---

## 1. COLLECTE ET PARTAGE DES DONNÉES

### Q1. Votre application collecte-t-elle ou partage-t-elle des données utilisateur ?
👉 **NON / NO**  
*Explication* : L'application traite toutes les données exclusivement **en local sur l'appareil de l'utilisateur** (On-Device Processing). Aucune donnée n'est transmise, collectée ou partagée avec un serveur distant éditeur.

### Q2. Les données utilisateur sont-elles chiffrées en transit ?
👉 **OUI / YES**  
*Explication* : Les seules communications sortantes sont les requêtes HTTPS/WSS directes et chiffrées de bout en bout (TLS 1.3) vers les services demandés par l'utilisateur (connexion réseau).

### Q3. Proposez-vous un moyen permettant aux utilisateurs de demander la suppression de leurs données ?
👉 **OUI / YES**  
*Explication* : L'application inclut un bouton de suppression définitive en un clic (*Supprimer toutes les données locales*) dans l'onglet Confiance de l'interface, permettant de purger toutes les sessions et bases locales immédiatement.

---

## 2. DÉTAIL DES AUTORISATIONS ET UTILISATION LOCALE

| Type de donnée | Collectée ? | Partagée ? | Chiffrée ? | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Identifiants (Numéro de tel)** | NON (Stocké en local) | NON | OUI (Local) | Fonctionnement de l'application & authentification locale |
| **Photos & Vidéos** | NON (Traitement local) | NON | - | Fonctionnalités de l'app (Création de stickers & filtres) |
| **Fichiers audio** | NON (Traitement local) | NON | - | Conversion média |
| **Données financières (Paiement)** | NON | NON | OUI (Google Play) | Gestion des abonnements gérée entièrement par Google Play Billing |

---

## 3. ABSENCE DE TRACKERS PUBLICITAIRES OU TIERS

- **SDK Analytics tiers** : Aucun
- **Régies publicitaires** : Aucune
- **Courtiers en données** : Aucun

Déclaration valide et conforme aux exigences **Google Play User Data Policy 2026**.
