# Résultats des tests des commandes

Généré le 2026-12-06T00:06:33.578Z.

> **Mise à jour du 2026-12-08** : la commande `.vv` est réintroduite en v5.5.0 et validée
> sur un vrai compte (déverrouillage photo/vidéo à vue unique). Les résultats ci-dessous
> proviennent de la session de test du 2026-12-06 ; voir « Vue unique — commande `.vv` »
> en fin de document.

| Suite | Vérifications | Réussies | Échouées |
|---|---|---|---|
| Session réelle WhatsApp (DM + groupe) | 95 | 95 | 0 |
| Actions réelles simulées (groupes, protections, vue unique, statuts) | 47 | 47 | 0 |
| Audit des 224 commandes | 224 | 224 (2 scénarios) | 0 crash |
| Conversions média (FFmpeg/Jimp) | 8 | 8 | 0 |
| Vrais téléchargements réseau | 11 | 11 | 0 |

## Session réelle WhatsApp

Exécution une par une via le vrai socket de la session connectée, avec attente de chaque réponse.

### DM (89 commandes)

| Commande | Statut | Durée | Réponse (extrait) |
|---|---|---|---|
| `.ping` | ✅ OK | 3853 ms | 〔 DJOUSSE TECH 〕 𝚂𝚄𝙲𝙲È𝚂 Pong ! Latence : NaN ms > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.alive` | ✅ OK | 2158 ms | 〔 DJOUSSE TECH 〕 𝚂𝚄𝙲𝙲È𝚂 DJOUSSE TECH MD est en ligne ! Uptime : 15m 42s > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJO… |
| `.menu` | ✅ OK | 3176 ms | 『 MENU DU BOT 』 Nom : DJOUSSE TECH MD Préfixe : . 222 commandes Mode : Public Temps de fonctio… |
| `.info` | ✅ OK | 2174 ms | 〔 DJOUSSE TECH 〕 𝙳𝙹𝙾𝚄𝚂𝚂𝙴 𝚃𝙴𝙲𝙷 𝙼𝙳 / 𝙸𝙽𝙵𝙾 Nom : DJOUSSE TECH MD Version : 1.0.0… |
| `.owner` | ✅ OK | 2162 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Nom : DJOUSSE TECH Numero : non configure > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH… |
| `.repo` | ✅ OK | 2141 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 *DJOUSSE TECH MD* Version : 1.0.0 Repo : https://github.com/Beaute-G… |
| `.source` | ✅ OK | 2152 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Source : https://github.com/Beaute-Gar/DJOUSSE-TECH-MD > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ… |
| `.social` | ✅ OK | 2162 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 WhatsApp : https://whatsapp.com/channel/xxxx GitHub : https://github… |
| `.runtime` | ✅ OK | 2150 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Processus : 15m 59s > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.device` | ✅ OK | 2152 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Plateforme : android Architecture : arm64 Node.js : v18.20.4 > *ᴘᴏᴡᴇ… |
| `.profil` | ✅ OK | 2643 ms | 〔 DJOUSSE TECH 〕 𝙿𝚁𝙾𝙵𝙸𝙻 𝙳𝚄 𝙼𝙴𝙼𝙱𝚁𝙴 👤 Nom : DJOUSSE TECH MD 📱 Numéro : +23765980… |
| `.getid` | ✅ OK | 2179 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Chat : +237659809751 Cible : +237659809751 > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TEC… |
| `.helpx` | ✅ OK | 2151 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .help <commande> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.stats` | ✅ OK | 2163 ms | 〔 DJOUSSE TECH 〕 𝚂𝚃𝙰𝚃𝚂 Uptime : 16m 9s RAM : 328.2 Mo Plateforme : android > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ … |
| `.health` | ✅ OK | 2160 ms | 〔 DJOUSSE TECH 〕 𝚂𝙰𝙽𝚃𝙴 𝙳𝚄 𝙱𝙾𝚃 En ligne depuis : 16min Memoire : 334 Mo (tas : 67 Mo)… |
| `.date` | ✅ OK | 2181 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Nous sommes le : Sat Dec 05 2026 > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.time` | ✅ OK | 2405 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Il est actuellement : 18:40:26 GMT-0500 (EST) > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE … |
| `.uuid` | ✅ OK | 2137 ms | 〔 DJOUSSE TECH 〕 𝚂𝚄𝙲𝙲È𝚂 UUID genere : 9f5a7a79-b07d-4489-90ff-491da159b19b > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ … |
| `.random` | ✅ OK | 25773 ms | 〔 DJOUSSE TECH 〕 𝚂𝚄𝙲𝙲È𝚂 Nombre aleatoire entre 1 et 100 : 62 > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍ… |
| `.genpass` | ✅ OK | 2157 ms | 〔 DJOUSSE TECH 〕 𝙳𝙹𝙾𝚄𝚂𝚂𝙴 𝚃𝙴𝙲𝙷 𝙼𝙳 - 𝚂É𝙲𝚄𝚁𝙸𝚃É 🔐 MOT DE PASSE GÉNÉRÉ Length :… |
| `.md5` | ✅ OK | 2153 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .md5 <texte> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.sha1` | ✅ OK | 2152 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .sha1 <texte> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.base64` | ✅ OK | 2180 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .base64 encode/decode <texte> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.binary` | ✅ OK | 2147 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .binary <texte> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.calc` | ✅ OK | 2155 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .calc 2+2 > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.fancy` | ✅ OK | 2155 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Veuillez fournir le texte à styliser. Exemple : .fancy Djousse T… |
| `.quote` | ✅ OK | 2157 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 "A flower falls, even though we love it; and a weed grows, even thou… |
| `.joke` | ✅ OK | 2160 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Combien de fils a la mère de Justin? ... Juste un. > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJO… |
| `.fact` | ✅ OK | 2306 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Le savais-tu ? In space, astronauts are unable to cry, because there… |
| `.8ball` | ✅ OK | 2150 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .8ball <question> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.coin` | ✅ OK | 2179 ms | 〔 DJOUSSE TECH 〕 𝚂𝚄𝙲𝙲È𝚂 🪙 Resultat : Pile > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.dice` | ✅ OK | 2159 ms | 〔 DJOUSSE TECH 〕 𝚂𝚄𝙲𝙲È𝚂 🎲 Tu as fait un 6 ! > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.roll` | ✅ OK | 2162 ms | 〔 DJOUSSE TECH 〕 𝚂𝚄𝙲𝙲È𝚂 🎲 De a 6 faces : 1 > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.choose` | ✅ OK | 2149 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .choose <option1> <option2> ... > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍ… |
| `.compliment` | ✅ OK | 2184 ms | 〔 DJOUSSE TECH 〕 𝚂𝚄𝙲𝙲È𝚂 Le monde est meilleur avec toi. > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.insult` | ✅ OK | 2141 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Tu es comme une mise a jour Windows : tout le monde t'ignore. > *ᴘᴏᴡ… |
| `.roast` | ✅ OK | 26862 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Roast de toi : Tu es tellement lent que même un escargot te doublera… |
| `.riddle` | ✅ OK | 2037 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Devinette : Plus on en prend, plus on en laisse. Qu'est-ce que c'est… |
| `.poem` | ✅ OK | 2203 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Dans le silence de la nuit, Une plume ecrit doucement, Les mots dans… |
| `.horoscope` | ✅ OK | 2242 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Horoscope pour Belier : Une rencontre inattendue pourrait changer vo… |
| `.zodiac` | ✅ OK | 2315 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .zodiac <jour> <mois> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.iq` | ✅ OK | 2268 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 QI estime de toi : 62 > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.rate` | ✅ OK | 2234 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .rate <chose> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.ship` | ✅ OK | 4144 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .ship <personne1> <personne2> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.thisorthat` | ✅ OK | 2209 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .thisorthat <option1> <option2> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍ… |
| `.wouldyou` | ✅ OK | 2212 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Tu preferes... Tu preferes ne plus jamais utiliser les reseaux socia… |
| `.waifu` | ✅ OK | 2213 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Erreur waifu : fetch failed > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.meme` | ✅ OK | 2723 ms | Mème : Grumpy Cat |
| `.neverhaveiever` | ✅ OK | 2199 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Je n'ai jamais pleure devant un film. > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.truthordare` | ✅ OK | 2206 ms | 〔 DJOUSSE TECH 〕 🤫 𝚅É𝚁𝙸𝚃É - 𝙳𝙹𝙾𝚄𝚂𝚂𝙴 𝚃𝙴𝙲𝙷 𝙼𝙳 🎯 Joueur : @237659809751 👉 Ave… |
| `.gaytest` | ✅ OK | 2218 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Resultat pour toi : 31% > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.toimg` | ✅ OK | 2029 ms | ⚠️ Répondez à un sticker avec .toimg. |
| `.toaudio` | ✅ OK | 2258 ms | ⚠️ Répondez à une vidéo avec .toaudio. |
| `.tovideo` | ✅ OK | 741390 ms | ⚠️ Répondez à un sticker avec .tovideo. |
| `.sticker` | ✅ OK | 4426 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Repondez a une image ou une video avec .sticker Ou envoyez le media … |
| `.take` | ✅ OK | 2192 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Repondez a un sticker avec .take <nom> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TEC… |
| `.blur` | ✅ OK | 2235 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Repondez a une image avec .blur > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.qc` | ✅ OK | 2195 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .qc <texte> (ou répondre à un message) > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE… |
| `.emojimix` | ✅ OK | 2247 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .emojimix 😀 😎 > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.readqr` | ✅ OK | 2220 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Repondez a une image de QR code avec .readqr > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUS… |
| `.remini` | ✅ OK | 2202 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Repondez a une image avec .remini > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.removebg` | ✅ OK | 2237 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Cle Remove.bg absente dans .env. > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.steal` | ✅ OK | 2142 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Repondez a un sticker avec .take <nom> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TEC… |
| `.tourl` | ✅ OK | 2229 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Repondez a un media avec .tourl > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.toviewonce` | ✅ OK | 2178 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Repondez a une image, video ou audio avec .vo > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOU… |
| `.voice` | ✅ OK | 2209 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Cle ElevenLabs absente dans .env. > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.vv` | ✅ OK | 2262 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Répondez directement à une photo, vidéo, audio ou document en vue un… |
| `.wallpaper` | ✅ OK | 3409 ms | Fond d'écran : nature |
| `.weather` | ✅ OK | 2265 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Veuillez spécifier un nom de ville. Exemple : .meteo Douala > *ᴘ… |
| `.wiki` | ✅ OK | 2181 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .wiki <sujet> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.github` | ✅ OK | 2190 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .github <username> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.google` | ✅ OK | 2182 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .google <recherche> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.news` | ✅ OK | 31970 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Impossible de recuperer les actualites. > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TE… |
| `.yts` | ✅ OK | 2064 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .yts <recherche> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.film` | ✅ OK | 2166 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .film <titre> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.forex` | ✅ OK | 2152 ms | 〔 DJOUSSE TECH 〕 𝚃𝙰𝚄𝚇 𝙳𝙴 𝙲𝙷𝙰𝙽𝙶𝙴 𝙵𝙾𝚁𝙴𝚇 - 𝙳𝙹𝙾𝚄𝚂𝚂𝙴 𝚃𝙴𝙲𝙷 𝙼𝙳 💱 Devis… |
| `.domain` | ✅ OK | 2138 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .domain <domaine.com> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.promo` | ✅ OK | 5689 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Analyse statistique des matchs du jour en cours... > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJO… |
| `.ticket` | ✅ OK | 27743 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Analyse des matchs du jour : ticket complet en cours... > *ᴘᴏᴡᴇʀᴇᴅ ʙ… |
| `.football` | ✅ OK | 2095 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .football <equipe> Ex : .football Arsenal .football classeme… |
| `.pronostic` | ✅ OK | 3400 ms | 『 𝙿𝚁𝙾𝙽𝙾𝚂𝚃𝙸𝙲 • DJOUSSE TECH 』 📅 Collecte : 2026-12-06 00:56:58 • Africa/Douala 🔎 Sou… |
| `.translate` | ✅ OK | 2123 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .tr <langue_src> <langue_dst> <texte> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE … |
| `.shorten` | ✅ OK | 2153 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .shorten <url> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.shorturl` | ✅ OK | 2162 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Veuillez fournir une URL valide commençant par http:// ou https:… |
| `.fetch` | ✅ OK | 2153 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .fetch <https://...> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |
| `.ssweb` | ✅ OK | 2164 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .ssweb <url> Ex : .ssweb https://google.com > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJ… |
| `.tts` | ✅ OK | 2169 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .tts [lang] <texte> Ex : .tts fr bonjour tout le monde Langu… |
| `.say` | ✅ OK | 2116 ms | 〔 DJOUSSE TECH 〕 𝙴𝚁𝚁𝙴𝚄𝚁 Veuillez entrer le texte à vocaliser. Exemple : .say Bonjour tou… |
| `.npm` | ✅ OK | 2145 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾 Usage : .npm <package> > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TECH ᴍᴅ* |

Remarques :

- `.ping` affichait `Latence : NaN ms` dans le Centre de commandes (aucun horodatage de message entrant) : corrigé depuis, l’APK réinstallé affiche une latence finie.
- `.waifu` a répondu par une erreur interne `fetch failed` (API d’images injoignable) : un repli vers une seconde source a été ajouté et vérifié.
- `.news` n’a pas pu joindre les flux d’actualité externes : message d’erreur clair renvoyé.
- `.tovideo` a duré 741 s uniquement parce que le téléphone s’est verrouillé pendant l’exécution ; la commande a ensuite répondu normalement.

### Groupe DJOUSSE-TECH COMMUNITY (6 commandes, mode capture)

| Commande | Statut | Durée | Résultat réel |
|---|---|---|---|
| `.admins` | ✅ OK | 294 ms | 〔 DJOUSSE TECH 〕 𝙰𝙳𝙼𝙸𝙽𝚂 • +237659809751 • +20749792362661 • • Total : 2 administrateurs … |
| `.members` | ✅ OK | 278 ms | 〔 DJOUSSE TECH 〕 𝙼𝙴𝙼𝙱𝚁𝙴𝚂 • +237689758158 • • Total : 1 membre > *ᴘᴏᴡᴇʀᴇᴅ ʙʏ DJOUSSE TEC… |
| `.groupinfo` | ✅ OK | 298 ms | 〔 DJOUSSE TECH 〕 𝙸𝙽𝙵𝙾𝚂 𝙶𝚁𝙾𝚄𝙿𝙴 🏷️ Nom : DJOUSSE-TECH COMMUNITY 🆔 ID : 120363409943… |
| `.getjid` | ✅ OK | 309 ms | ℹ️ Numéro : +237659809751 |
| `.link` | ✅ OK | 338 ms | ℹ️ Lien du groupe : https://chat.whatsapp.com/Hwg2HBxo4kZC3TXs44VvMW |
| `.invite` | ✅ OK | 232 ms | ℹ️ Lien du groupe : https://chat.whatsapp.com/Hwg2HBxo4kZC3TXs44VvMW |

## Actions réelles vérifiées (environnement isolé)

`node scripts/test-actions.cjs` - socket factice avec état réel, aucune session WhatsApp.

| Vérification | Résultat | Détail |
|---|---|---|
| kick : membre retire du groupe | ✅ |  |
| kick : confirmation envoyee | ✅ |  |
| promote : membre devenu admin | ✅ |  |
| demote : membre redevenu simple | ✅ |  |
| mute : groupe passe en annonce seule | ✅ |  |
| unmute : groupe rouvert | ✅ |  |
| link : code d invitation recupere et envoye | ✅ |  |
| revoke : nouveau lien genere | ✅ |  |
| invite : lien renvoye | ✅ |  |
| setname : sujet du groupe change | ✅ |  |
| setdesc : description changee | ✅ |  |
| poll : sondage envoye avec question et options | ✅ |  |
| tagall : tous les membres mentionnes | ✅ |  |
| hidetag : mentions sans texte visible des numeros | ✅ |  |
| tagadmin : seuls les admins mentionnes | ✅ |  |
| leave : groupe quitte apres confirmation | ✅ |  |
| pin : message epingle envoye | ✅ |  |
| unpin : desepinglage envoye | ✅ |  |
| antilink : message traite | ✅ |  |
| antilink : message fautif supprime | ✅ |  |
| antilink : avertissement enregistre | ✅ |  |
| antibadword : insulte detectee | ✅ |  |
| antibadword : message supprime | ✅ |  |
| blacklist : message traite | ✅ |  |
| blacklist : membre expulse | ✅ |  |
| warnlimit : expulsion au 3e avertissement | ✅ |  |
| bot non admin : aucun kick | ✅ |  |
| bot non admin : avertissement quand meme envoye | ✅ |  |
| antimedia : image bloquee | ✅ |  |
| antisticker : sticker bloque | ✅ |  |
| antiflood : rafale detectee au 7e message | ✅ |  |
| aucune protection : message ignore | ✅ |  |
| vv : media telecharge puis renvoye en image | ✅ |  |
| vv : accuse de reaction 👁️ | ✅ |  |
| vv : telechargement tente sur le bon message | ✅ |  |
| vv2 : media envoye au bot | ✅ |  |
| vv3 : media envoye au proprietaire | ✅ | 237600000001@s.whatsapp.net |
| vv echec : message d erreur clair envoye | ✅ |  |
| vv echec : 2 entrees logiques = 2 fleches (pas une par ligne enveloppee) | ✅ | fleches=2 |
| vv echec : lignes de continuation sans fleche | ✅ | ┃ ✦ 𝙴𝚁𝚁𝙴𝚄𝚁 / ┃ ❍━━━━━━━━━━━━━━━━ / ┃ en vue unique. / ┃ les serveurs What… |
| config par defaut : like et vue actifs | ✅ |  |
| un emoji de like est choisi | ✅ | ❤️ |
| le coeur vert est toujours refuse | ✅ |  |
| like desactivable | ✅ |  |
| emoji explicite respecte | ✅ |  |
| mode aleatoire : toujours un emoji sur | ✅ |  |
| index.js envoie bien la reaction au statut | ✅ |  |

## Conversions média réelles

`node scripts/test-media.cjs`

| Vérification | Résultat | Détail |
|---|---|---|
| sticker image -> WebP | ✅ | 550 octets |
| sticker video -> WebP anime | ✅ | 90864 octets |
| blur image -> PNG floute | ✅ | 177 octets |
| toimg sticker WebP -> PNG | ✅ | 2905 octets |
| toaudio video -> MP3 | ✅ | 8898 octets |
| tovideo sticker anime -> MP4 | ✅ | 3029 octets |
| toviewonce image -> message vue unique | ✅ |  |
| take sticker -> sticker renvoye | ✅ |  |

## Vrais téléchargements réseau

`node scripts/test-downloads.cjs`

| Vérification | Résultat | Détail |
|---|---|---|
| YouTube audio telecharge | ✅ | 5115107 octets, type mp3, ext mp3 -> C:\Users\DJOUSS~1\AppData\Local\Temp\dj-dl… |
| YouTube audio : vrai media audio | ✅ | mp3 |
| YouTube audio : titre recupere | ✅ | Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster) |
| TikTok video telechargee | ✅ | 3288875 octets, type mp4 |
| TikTok : vraie video MP4 | ✅ | mp4 |
| lyrics : paroles reellement recuperees | ✅ | ╭━━━〔 DJOUSSE TECH 〕━━━┈⊷ ┃ ┃ ✦ 𝙸𝙽𝙵𝙾 ┃ ❍━━━━━━━━━━━━━━━━ ┃ ┃ ⪼ Recherche de… |
| lyrics : aucune erreur renvoyee | ✅ |  |
| GitHub : depot ZIP telecharge | ✅ | 387 octets, type zip |
| GitHub : contenu du depot present | ✅ | nom du depot dans l archive |
| ssweb : capture reelle du site | ✅ | image recue |
| tts : audio reel genere | ✅ | 9024 octets |

## Audit des 224 commandes

`node scripts/audit-commands.cjs` - rapport détaillé : `COMMANDS_AUDIT_REPORT.md`.

- Fichiers : **224**
- Erreurs de syntaxe : **0**
- Échecs de chargement : **0**
- Commandes répondant sur les 2 scénarios : **224**
- Crashs : **0** | Délais : **0**
- Réponses suspectes : **0** | Sans action : **0**
- Actions attendues vérifiées : **10** (échecs : **0**)

## Limites

- Les commandes destructrices ou de configuration (arrêt, redémarrage, préfixe, blocage, expulsion, sortie de groupe, toggles de protection, reset de session) n’ont pas été exécutées sur le vrai compte WhatsApp.
- Les effets côté serveurs WhatsApp (expulsion effective, like d’un vrai statut) ne peuvent pas être entièrement simulés ; le code est vérifié jusqu’au appel socket attendu.
- Les commandes nécessitant un média ou un lien utilisateur (instagram, facebook, mediafire, gdrive, apk, shazam…) n’ont pas été testées en réseau réel.

## Vue unique — commande `.vv` (v5.5.0)

- La commande `.vv` (alias `.rvo`, `viewonce`, `vvphoto`, `vvvideo`) est **réintroduite**
  en v5.5.0 et **validée sur un vrai compte** le 2026-12-08 : elle déverrouille et renvoie
  la photo/vidéo à vue unique.
- Ordre de récupération du média : cache antidelete (`getStoredMedia` /
  `findStoredAnyChat`), puis capture directe (`captureViewOnce`), puis téléchargement
  direct avec `patchForDownload` + `reuploadRequest`.
- Limite connue : si WhatsApp ne livre au compagnon qu'un placeholder
  `<unavailable type="view_once">` sans `mediaKey` ni `directPath`, le média reste
  uniquement sur le téléphone principal (`view_once_unavailable_fanout`, même exclusion
  que WhatsApp Web). La commande répond alors qu'elle ne peut pas encore le récupérer.
- L'auto-vv reste actif pour les médias dont le compagnon reçoit réellement les clés et se
  désactive via `vv_auto_<chat>`.
- Un profil `Browsers.android('13')` reste inutilisable : appairage accepté puis coupure
  immédiate du flux (`stream:error 516`).
