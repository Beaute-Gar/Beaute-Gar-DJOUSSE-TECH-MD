# Résultats des tests en environnement de développement

Généré pendant la session de test locale (Node.js sur PC, aucune session WhatsApp réelle).
Chaque test est reproductible avec les commandes indiquées.

## Encodage

- Scan de `www`, `nodejs-overrides`, `scripts`, `android-overrides`, `android/app/src` et du rapport d'audit :
  **0 fichier suspect** (aucun `U+FFFD`, aucun mojibake, aucun BOM).
- Réparations réelles trouvées par le scan :
  - 293 BOM UTF-8 retirés ;
  - 7 séquences mojibake réparées (dont les emojis 📸, 🔊, 🎨) ;
  - 3 caractères perdus restaurés dans `antidelete-handler.js` (« masqué sans clés », « capturé »).
- Script : `node` + scan d'encodage (voir `scripts/`).

## Toutes les commandes répondent

`node scripts/audit-commands.cjs`

| Mesure | Résultat |
|---|---|
| Fichiers de commandes | **223** |
| Erreurs de syntaxe | **0** |
| Échecs de chargement | **0** |
| Commandes répondant sur les 2 scénarios | **222 / 223** |
| Crashs | **0** |
| Délais | **1** (`.meme`, service externe indisponible) |
| Réponses suspectes (vide, `{{…}}`, `undefined`, `NaN`) | **0** |
| Commandes sans aucune action | **0** |
| Actions socket attendues vérifiées | **10 / 10** |

Rapport détaillé : `COMMANDS_AUDIT_REPORT.md` et `scripts/audit-results.json`.

## Les commandes réalisent réellement leur action

`node scripts/test-actions.cjs` → **39 / 39 vérifications réussies**

- **Groupe (état réellement modifié)** : kick (membre retiré), promote/demote (rôle changé),
  mute/unmute (groupe fermé/rouvert), link/revoke/invite (code réellement récupéré puis envoyé),
  setname/setdesc (sujet et description changés), leave (groupe quitté), pin/unpin,
  tagall/hidetag/tagadmin (mentions exactes), poll (sondage envoyé).
- **Protections** : antilink (message supprimé + avertissement enregistré), antibadword,
  blacklist (membre expulsé), limite de 3 avertissements (expulsion au 3e),
  bot non admin (avertit sans expulser), antimedia, antisticker, antiflood (7 messages).

## Vue unique — commande `.vv` (réintroduite en v5.5.0)

- La commande `.vv` (alias `.rvo`, `viewonce`, `vvphoto`, `vvvideo`) est **réintroduite**
  dans la v5.5.0 et **validée sur un vrai compte** : elle déverrouille et renvoie la
  photo/vidéo à vue unique (test du 2026-12-08).
- Ordre de récupération du média :
  1. cache du handler antidelete (`getStoredMedia` / `findStoredAnyChat`) ;
  2. capture directe (`captureViewOnce`) ;
  3. téléchargement direct avec `patchForDownload` et `reuploadRequest`.
- Limite connue : lorsque WhatsApp ne livre au compagnon qu'un placeholder
  `<unavailable type="view_once">` sans `mediaKey` ni `directPath`, le média reste sur le
  téléphone principal (`view_once_unavailable_fanout`, même exclusion que WhatsApp Web).
  Dans ce cas, la commande répond explicitement qu'elle ne peut pas encore récupérer le média.
- L'envoi **automatique** (auto-vv) reste actif ; il est désactivable par le réglage interne
  `vv_auto_<chat>`.
- Un profil compagnon `Browsers.android('13')` reste inutilisable : appairage accepté puis
  coupure immédiate du flux (`stream:error 516`).

## Likes de statuts

- Emoji choisi, cœur vert 💚 toujours refusé, like désactivable,
  emoji explicite respecté, 200 tirages aléatoires toujours sûrs, envoi de la réaction
  vers `status@broadcast` confirmé dans `index.js`.

## Conversions média réelles (FFmpeg + Jimp)

`node scripts/test-media.cjs` → **8 / 8 vérifications réussies**

| Commande | Résultat vérifié |
|---|---|
| sticker (image) | WebP généré |
| sticker (vidéo) | WebP animé généré |
| blur | PNG flouté |
| toimg (sticker WebP) | PNG (corrigé : Jimp ne lit pas le WebP → repli FFmpeg) |
| toaudio (vidéo) | MP3 |
| tovideo (sticker animé) | MP4 (corrigé : extraction des trames ANMF puis assemblage FFmpeg) |
| toviewonce | message `viewOnceMessageV2` réel |
| take | sticker renvoyé |

## Vrais téléchargements réseau

`node scripts/test-downloads.cjs` → **11 / 11 vérifications réussies**

- YouTube audio : **MP3 de 5,1 Mo** réellement téléchargé et converti.
- TikTok : **MP4 de 3,3 Mo** réellement téléchargé.
- Paroles : récupérées depuis lrclib.net.
- GitHub : archive ZIP valide d'un dépôt réel.
- Capture de site (`ssweb`) : image réelle reçue.
- Synthèse vocale (`tts`) : audio réel généré.

Non testés faute de lien réel fourni : instagram, facebook, twitter, soundcloud, mediafire, gdrive, apk, shazam. Ces commandes dépendent d'une URL utilisateur.
Vérifiés avec de vrais appels réseau et un socket simulé, en plus de l'audit : `spotify` (recherche réelle, 3 pistes + audio), `play`, `yts`, `ticket` (49 matchs réels), `quiz`.

## Internationalisation

`node scripts/test-i18n.cjs` → **OK** : 111 clés utilisées, catalogues FR/EN complets,
interpolation et pluriels vérifiés.

## Tests réels sur WhatsApp (appareil)

- DM réel : `.ping` → « Pong ! Latence : 1513 ms » ; `.toimg` → avertissement réel.
- Groupes : 94 groupes synchronisés, **75 photos de profil** en cache, conservées après
  une resynchronisation réelle (94 groupes / 75 photos avant et après).

## Limites honnêtes

- Les effets **côté serveurs WhatsApp** (expulsion effective, like d'un vrai statut,
  téléchargement d'un média réellement reçu) ne peuvent pas être simulés entièrement :
  ils exigent une session connectée et un contenu réel. Le code est vérifié jusqu'à
  l'appel socket attendu, et plusieurs commandes ont été testées en DM réel sur l'appareil.
- FFmpeg utilisé pour les tests locaux est hors du projet (jamais embarqué dans l'APK).
