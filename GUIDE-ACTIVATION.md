# Guide d'activation — DJOUSSE TECH MD (Ed25519)

> Document vendeur. Ne contient aucun secret. La clé privée ne doit
> **jamais** être copiée dans ce projet ni dans Git.

## 1. Principe (rappel)
- L'application affiche un **code d'appareil** `DTM-XXXX-XXXX-XXXX` (dérivé de
  l'Android ID, inchangé entre les versions).
- Le **code d'activation** est une signature Ed25519 de `DTM1|<codeDTM>`,
  en base64url sans padding (86 caractères). Il n'est valable que pour
  l'appareil correspondant.
- L'application embarque uniquement la **clé publique** (32 octets bruts,
  extraits de `public.pem`) et vérifie la signature en Java
  (BouncyCastle) à chaque lancement. JavaScript ne fait que transmettre
  la saisie et recevoir le verdict.

## 2. Emplacements
| Élément | Emplacement |
|---|---|
| Clé privée `private.pem` | **Hors projet** : `C:\Users\<vous>\DTM-cle\` — ne jamais ouvrir/afficher/copier dans le projet |
| Générateur opérationnel | `DTM-cle\generateur.js` (copies identiques dans `Downloads\` et à la racine du projet, **sans** la clé privée à côté dans le projet) |
| Clé publique | `public.pem` (racine du projet, publique) |
| Liste de blocage | `activation.json` + `activation.sig` (racine du projet, publiés sur la branche `master`) |
| Ancien générateur HMAC (rollback) | `DTM-cle\Generateur-Codes.html.bak` |

Initialisation (une seule fois, par le vendeur) :
```powershell
cd $env:USERPROFILE\DTM-cle
node generateur.js init   # crée private.pem (600) + public.pem ; ne jamais régénérer si la paire existe
```
**Sauvegardez `DTM-cle` hors de ce PC** (clé USB, coffre chiffré…). Si
`private.pem` est perdu, aucun code ne peut plus être émis ni la liste
signée : il faudra une nouvelle paire de clés et une nouvelle APK.

## 3. Créer un code d'activation pour un client
```powershell
cd $env:USERPROFILE\DTM-cle
node generateur.js DTM-XXXX-XXXX-XXXX
```
Présentez le code au client (86 caractères). Dans l'application, le champ
accepte les espaces/retours de ligne en trop (ils sont retirés) ; la casse
compte (base64url). Après saisie réussie, l'écran se déverrouille ;
le code est conservé sur l'appareil et revérifié à chaque lancement.

Saisie du code DTM tolérante : les tirets sont **optionnels** et la casse
est ignorée — `DTM-XXXX-XXXX-XXXX`, `dtmxxxxxxxxxxxxxxxx`, `DTM XXXX XXXX XXXX`
donnent le même code. Sans argument, `node generateur.js` demande le code
de façon interactive.

## 4. Bloquer un appareil
1. Ajoutez son code `DTM-XXXX-XXXX-XXXX` dans le tableau `blocked` de
   `activation.json` (conservez le format JSON existant).
2. Gardez des fins de ligne **LF** (`.gitattributes` les impose au commit).
3. Signez le fichier **exact** (octets tels que publiés) :
   ```powershell
   cd $env:USERPROFILE\DTM-cle
   node generateur.js signer "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK\activation.json"
   ```
   Cela (ré)écrit `activation.sig` à côté du JSON.
4. Committez et poussez **les deux fichiers ensemble sur `master`** :
   ```powershell
   cd "C:\Users\Djousse Uriel\Desktop\DJOUSSE-TECH-APK"
   git add activation.json activation.sig
   git commit -m "activation: liste de blocage mise à jour"
   git push origin master
   ```
5. Effet : au prochain lancement **avec réseau**, l'application vérifie la
   signature de la liste en Java ; si elle est valide et que le DTM y figure,
   l'écran « Application désactivée » s'affiche. Hors ligne, la dernière
   liste valide en cache s'applique. Une liste falsifiée (modifiée sans
   re-signature) est ignorée au profit du cache.

## 5. Publier une nouvelle version de l'app
- Construire : `assembleDebug` (clé debug, `signatureOk` exempté via
  `BuildConfig.DEBUG`) ou `assembleRelease` (votre keystore release ;
  `signatureOk` strict : empreinte du certificat release épinglée dans le
  plugin — **ne pas changer de certificat de signature** sans mettre à jour
  cette empreinte).
- Publier les APK signés comme d'habitude (GitHub Releases) ; les
  activations Ed25519 restent valides par-dessus les mises à jour (même
  clé publique, même DTM).

## 6. Revenir en arrière (rollback)
- **App** : réinstallez l'ancien APK publié (ex. v5.5.10) — les données et
  sessions sont conservées. Avec l'ancienne version, l'ancien système
  HMAC reprend : les codes se génèrent avec
  `DTM-cle\Generateur-Codes.html.bak` (clé post-rotation 5.5.10).
- **Code** : la branche `feat/activation-ed25519` peut être abandonnée
  (`git checkout master`) ; rien n'a été poussé sur `master` sans accord.
- **Liste de blocage** : restaurez l'ancien couple
  `activation.json`/`activation.sig` depuis l'historique git et re-poussez
  sur `master` (le cache des appareils se mettra à jour au prochain
  lancement en ligne).

## 7. Interdits
- Ne jamais placer `private.pem` dans le projet, dans Git, dans un APK,
  ni l'envoyer (message, mail, cloud partagé non chiffré).
- Ne jamais régénérer les clés si la paire existe (`init` refuse).
- Ne pas modifier `activation.json` publié sans re-signer (la signature
  deviendrait invalide et les appareils garderaient l'ancienne liste).

## 8. Réactions d'action : réglages et journal
Réglables **par groupe**, uniquement déclenchées par la session du bot :
- Dans l'APK : page de détail du groupe → boutons ON/OFF par réaction
  (🗑️ supprimer, 📌 épingler, ⭐ enregistrer, ⚠️ avertir, ❤️ pardonner,
  🔒 verrouiller, 🔓 déverrouiller, ⏰ rappeler, 🔗 lien, 🚫 exclure).
- Par commande dans le groupe (admin ou propriétaire) :
  `.reactions` (état), `.reactions on|off` (tout), `.reactions <action> on|off`,
  `.reactions emoji <action> <emoji>`, `.reactions delai <minutes>` (délai du ⏰).
- Chaque action de modération réussie (suppression, pin/unpin, avertissement,
  pardon, verrouillage/déverrouillage, exclusion) est **rapportée dans le
  chat privé de la session** (journal de modération).
- `.autovv on|off` active/coupe le renvoi automatique des vues uniques
  dans la discussion courante.

## 9. Génération par lot
```powershell
cd $env:USERPROFILE\DTM-cle
node generateur.js lot <fichier.txt>   # un DTM par ligne, tirets optionnels, # = commentaire
```
Produit `<fichier>-codes.txt` (`DTM -> code` par ligne, erreurs signalées).
L'exe `Generateur-Codes.exe` offre la même fonction via « Lot depuis un
fichier… », un champ « Client » optionnel, et consigne chaque génération
dans `DTM-cle\journal-codes.txt` (date, DTM, client, code).

## 10. Service IA (Cloudflare Worker)
Le code source vit dans `C:\Users\Djousse Uriel\Desktop\DJOUSSE-AI-SERVICE`
(hors dépôt APK). Déploiement :
```powershell
cd C:\Users\Djousse Uriel\Desktop\DJOUSSE-AI-SERVICE
npm install
npx wrangler login
npx wrangler secret put DJ_TOKEN        # jeton partagé (bot), au choix
# clés fournisseurs optionnelles (sinon Pollinations gratuit est utilisé)
npx wrangler secret put GEMINI_API_KEY
npm run deploy                            # affiche l'URL *.workers.dev
```
Côté application : Assistant → carte « Mode en ligne » → activez
l'interrupteur. L'URL du Worker est pré-remplie
(`https://djousse-ai.beautegar.workers.dev`, modifiable), le DTM est lu
automatiquement et le code d'activation déjà saisi au démarrage de
l'app est récupéré automatiquement (champ modifiable si besoin). Sans correspondance dans les
guides locaux, la question est envoyée au service ; hors-ligne, les guides
restent disponibles.
Côté bot WhatsApp : définissez `DJOUSSE_AI_URL` (+ `DJOUSSE_AI_TOKEN` ou
`DJOUSSE_AI_DTM`/`DJOUSSE_AI_CODE`) dans l'environnement du bot pour que
`.ai` passe en priorité par notre service (chaîne `lib/ai-text.js`).
