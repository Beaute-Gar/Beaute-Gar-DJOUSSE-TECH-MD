# Déclarations Google Play — Jarvis (à remplir dans Play Console)

Date de vérification des politiques : juin 2025 (à revérifier avant chaque
envoi — les règles Play évoluent).

## Autorisations sensibles à déclarer (Formulaire de déclaration)

| Autorisation | Usage déclaré | Où la déclarer |
|---|---|---|
| SYSTEM_ALERT_WINDOW | Affichage de la bulle de l'assistant demandée par l'utilisateur | Déclaration « autorisations restreintes » + vidéo de démonstration |
| RECORD_AUDIO | Micro ouvert uniquement au toucher de la bulle ou pour transcrire un vocal | Déclaration service de premier plan (type microphone) |
| FOREGROUND_SERVICE_MICROPHONE | Service de premier plan démarré quand l'application est visible | Formulaire FGS « microphone » |
| READ_CONTACTS / CALL_PHONE | Recherche d'un contact et appel préparé, à la demande | Déclaration « contacts / téléphone » |
| READ_CALENDAR / WRITE_CALENDAR | Ajout d'un rendez-vous à la demande | Déclaration « agenda » |
| POST_NOTIFICATIONS | Notification permanente de l'assistant | Standard |

## Section « Sécurité des données » (Data safety)

- Données collectées : aucune sur nos serveurs (application locale).
- Traités localement puis envoyés au service d'IA choisi par l'utilisateur :
  contenu des messages des conversations activées, transcriptions vocales
  (si activé), requêtes de recherche/météo/actualités.
- Chiffré en transit : oui (HTTPS vers le service d'IA).
- Suppression à la demande : oui (boutons « oublier », « Tout arrêter »,
  désinstallation).

## Notes

- Le service d'accessibilité n'est PAS utilisé : aucune déclaration
  d'accessibilité nécessaire (variante unique « play-compatible »).
- Aucune permission SMS ni journal d'appels : passe par les intents système
  (ACTION_DIAL, ACTION_SENDTO), exemptés de déclaration SMS/appels.
- Pour un usage professionnel intensif, documenter en note l'option
  WhatsApp Business Platform (connexion officielle).
- Avertissement affiché dans l'application : « Trop de messages automatiques
  peut faire bloquer un compte WhatsApp. Pour un usage important, utilisez un
  numéro dédié au bot. »
