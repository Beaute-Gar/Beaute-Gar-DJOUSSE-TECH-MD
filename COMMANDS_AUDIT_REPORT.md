# RAPPORT D’AUDIT DES COMMANDES — DJOUSSE TECH MD

Généré le 2026-12-06T05:18:01.329Z par `scripts/audit-commands.cjs` (exécution simulée, socket factice, aucune session WhatsApp réelle).

## Synthèse

- Fichiers de commandes examinés : **223**
- Erreurs de syntaxe : **0**
- Échecs de chargement : **0**
- Commandes validées sur les 2 scénarios : **222**
- Commandes en échec sur les 2 scénarios : **0**
- Commandes en délai (réseau/API) : **1**
- Réponses suspectes (vide, variable non remplacée, valeur technique) : **0**
- Commandes sans aucune action observable : **0**
- Actions attendues vérifiées : **10** (échecs : **0**)

| Statut | Signification |
|---|---|
| ✅ TESTÉE ET VALIDÉE | Les 2 scénarios répondent sans exception, avec au moins une action et sans réponse suspecte |
| ⚠️ PARTIELLEMENT TESTÉE | Un scénario échoue (souvent argument manquant, comportement attendu) |
| ⚠️ RÉPONSE À VÉRIFIER | Réponse vide, variable {{…}} non remplacée ou valeur technique (undefined, NaN…) |
| ⚠️ AUCUNE ACTION OBSERVÉE | Aucun envoi ni appel socket dans les 2 scénarios : la commande n’a rien fait |
| ❌ ACTION ATTENDUE NON EXÉCUTÉE | L’appel socket attendu (ex. groupParticipantsUpdate pour kick) n’a pas eu lieu |
| ❌ EN ÉCHEC | Syntaxe, chargement ou exception sur les scénarios |
| ⏳ IMPOSSIBLE À TESTER | Délai dépassé (service externe) ou exécution absente |

> Limite honnête : la simulation prouve que la commande s’exécute et déclenche les appels attendus côté code. Elle ne prouve pas l’effet réel côté serveurs WhatsApp (expulsion effective, téléchargement d’un vrai média, etc.) : cela demande une session connectée et un vrai contenu.

## Détail par commande

| Statut | Commande | Alias | Fichier | Catégorie | Permissions | Dépendances | Actions observées | Action attendue | Résultat sans args | Résultat mention | FR/EN |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ✅ TESTÉE ET VALIDÉE | .alive |  | src/commandes/01-general/alive.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .statut | status, autostatus, autostatut | src/commandes/01-general/autostatus.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .device |  | src/commandes/01-general/device.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .getid | id | src/commandes/01-general/getid.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .helpx |  | src/commandes/01-general/help.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .info |  | src/commandes/01-general/info.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .menu | help, aide | src/commandes/01-general/menu.js | 01-general |  | path, fs | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .owner | proprio | src/commandes/01-general/owner.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .ping |  | src/commandes/01-general/ping.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .profil | fiche, profile | src/commandes/01-general/profil.js | 01-general |  | libphonenumber-js, axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .repo | source, script | src/commandes/01-general/repo.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .runtime |  | src/commandes/01-general/runtime.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .social | links | src/commandes/01-general/social.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .source | repo | src/commandes/01-general/source.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .status |  | src/commandes/01-general/status.js | 01-general |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .story | statuspost, poststory | src/commandes/01-general/story.js | 01-general | owner | @whiskeysockets/baileys | sendMessage×1 / sendMessage×2 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .admins |  | src/commandes/02-groupe/admins.js | 02-groupe |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .demote |  | src/commandes/02-groupe/demote.js | 02-groupe |  |  | groupParticipantsUpdate×1, sendMessage×1 / groupParticipantsUpdate×1, sendMessage×1 | ✔ groupParticipantsUpdate | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .gcfullpp | fullgcpp, setgcpp | src/commandes/02-groupe/gcfullpp.js | 02-groupe | admin, bot-admin, groupe | @whiskeysockets/baileys | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .getjid | jid, numero-cible | src/commandes/02-groupe/getjid.js | 02-groupe |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .groupinfo | gcinfo | src/commandes/02-groupe/groupinfo.js | 02-groupe |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .hidetag | htag | src/commandes/02-groupe/hidetag.js | 02-groupe | admin, groupe |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .invite | gclink, invitelink | src/commandes/02-groupe/invite.js | 02-groupe |  |  | groupInviteCode×1, sendMessage×1 / groupInviteCode×1, sendMessage×1 |  | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .kick |  | src/commandes/02-groupe/kick.js | 02-groupe |  |  | groupParticipantsUpdate×1, sendMessage×1 / groupParticipantsUpdate×1, sendMessage×1 | ✔ groupParticipantsUpdate | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .leave | quitter | src/commandes/02-groupe/leave.js | 02-groupe |  |  | groupLeave×1, sendMessage×1 / groupLeave×1, sendMessage×1 | ✔ groupLeave | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .link | gclink | src/commandes/02-groupe/link.js | 02-groupe |  |  | groupInviteCode×1, sendMessage×1 / groupInviteCode×1, sendMessage×1 | ✔ groupInviteCode | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .members |  | src/commandes/02-groupe/members.js | 02-groupe |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .mute |  | src/commandes/02-groupe/mute.js | 02-groupe |  |  | groupSettingUpdate×1, sendMessage×1 / groupSettingUpdate×1, sendMessage×1 | ✔ groupSettingUpdate | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .num | numeros, contacts | src/commandes/02-groupe/numeros.js | 02-groupe |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .pin |  | src/commandes/02-groupe/pin.js | 02-groupe |  |  | sendMessage×1 / sendMessage×2 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .poll | sondage | src/commandes/02-groupe/poll.js | 02-groupe |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .promote |  | src/commandes/02-groupe/promote.js | 02-groupe |  |  | groupParticipantsUpdate×1, sendMessage×1 / groupParticipantsUpdate×1, sendMessage×1 | ✔ groupParticipantsUpdate | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .revoke |  | src/commandes/02-groupe/revoke.js | 02-groupe |  |  | groupRevokeInvite×1, sendMessage×1 / groupRevokeInvite×1, sendMessage×1 | ✔ groupRevokeInvite | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .setdesc |  | src/commandes/02-groupe/setdesc.js | 02-groupe |  |  | sendMessage×1 / groupUpdateDescription×1, sendMessage×1 | ✔ groupUpdateDescription | ✅ 1 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .setname |  | src/commandes/02-groupe/setname.js | 02-groupe |  |  | sendMessage×1 / groupUpdateSubject×1, sendMessage×1 | ✔ groupUpdateSubject | ✅ 1 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .tagadmin |  | src/commandes/02-groupe/tagadmin.js | 02-groupe |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .tagall | everyone | src/commandes/02-groupe/tagall.js | 02-groupe | admin, groupe |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .unmute |  | src/commandes/02-groupe/unmute.js | 02-groupe |  |  | groupSettingUpdate×1, sendMessage×1 / groupSettingUpdate×1, sendMessage×1 | ✔ groupSettingUpdate | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .unpin |  | src/commandes/02-groupe/unpin.js | 02-groupe |  |  | sendMessage×2 / sendMessage×2 |  | ✅ 2 appel(s) | ✅ 2 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .addword |  | src/commandes/03-protection/addword.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antibadword | antibadwords | src/commandes/03-protection/antibadword.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antibot |  | src/commandes/03-protection/antibot.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .anticontact |  | src/commandes/03-protection/anticontact.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antidelete | antidel, antisupp | src/commandes/03-protection/antidelete.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antidocument |  | src/commandes/03-protection/antidocument.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antiflood |  | src/commandes/03-protection/antiflood.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antiforward |  | src/commandes/03-protection/antiforward.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antilink |  | src/commandes/03-protection/antilink.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antilive |  | src/commandes/03-protection/antilive.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antimedia |  | src/commandes/03-protection/antimedia.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antipoll |  | src/commandes/03-protection/antipoll.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antispam |  | src/commandes/03-protection/antispam.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antistatus |  | src/commandes/03-protection/antistatus.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antisticker |  | src/commandes/03-protection/antisticker.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antitag | antigroupmention | src/commandes/03-protection/antitag.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antivirtex |  | src/commandes/03-protection/antivirtex.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .antivoice |  | src/commandes/03-protection/antivoice.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .blacklist |  | src/commandes/03-protection/blacklist.js | 03-protection |  |  | sendMessage×1 / groupParticipantsUpdate×1, sendMessage×1 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .numero | num, whois | src/commandes/03-protection/numero.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .protection | secu, securite | src/commandes/03-protection/protection.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .removeword |  | src/commandes/03-protection/removeword.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .resetwarn |  | src/commandes/03-protection/resetwarn.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .scamcheck | scanurl | src/commandes/03-protection/scamcheck.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .warn |  | src/commandes/03-protection/warn.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .warnings |  | src/commandes/03-protection/warnings.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .warnlimit |  | src/commandes/03-protection/warnlimit.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .whitelist |  | src/commandes/03-protection/whitelist.js | 03-protection |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .blur |  | src/commandes/04-sticker-media/blur.js | 04-sticker-media |  | @whiskeysockets/baileys, sharp | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .emojimix | mixemoji | src/commandes/04-sticker-media/emojimix.js | 04-sticker-media |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .qc | quotly, quote | src/commandes/04-sticker-media/qc.js | 04-sticker-media |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .readqr |  | src/commandes/04-sticker-media/readqr.js | 04-sticker-media |  | @whiskeysockets/baileys, qrcode-reader, jimp | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .remini |  | src/commandes/04-sticker-media/remini.js | 04-sticker-media |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .removebg | remove-bg, detourer | src/commandes/04-sticker-media/removebg.js | 04-sticker-media |  | @whiskeysockets/baileys | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .steal |  | src/commandes/04-sticker-media/steal.js | 04-sticker-media |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .sticker | s, stiker | src/commandes/04-sticker-media/sticker.js | 04-sticker-media |  | @whiskeysockets/baileys | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .take |  | src/commandes/04-sticker-media/take.js | 04-sticker-media |  | @whiskeysockets/baileys | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .toaudio |  | src/commandes/04-sticker-media/toaudio.js | 04-sticker-media |  | @whiskeysockets/baileys, fs, path, uuid | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .toimg |  | src/commandes/04-sticker-media/toimg.js | 04-sticker-media |  | @whiskeysockets/baileys, fs, path, uuid | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .tourl |  | src/commandes/04-sticker-media/tourl.js | 04-sticker-media |  | @whiskeysockets/baileys, fs, path, uuid | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .tovideo |  | src/commandes/04-sticker-media/tovideo.js | 04-sticker-media |  | @whiskeysockets/baileys, fs, path, uuid | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .toviewonce | vo, ephemere | src/commandes/04-sticker-media/toviewonce.js | 04-sticker-media |  | @whiskeysockets/baileys | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .voice | tts, say | src/commandes/04-sticker-media/voice.js | 04-sticker-media |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .wallpaper |  | src/commandes/04-sticker-media/wallpaper.js | 04-sticker-media |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .base64 |  | src/commandes/05-outils/base64.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .binary | bin | src/commandes/05-outils/binary.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .calc | math | src/commandes/05-outils/calc.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .countdown |  | src/commandes/05-outils/countdown.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .date |  | src/commandes/05-outils/date.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .define | definition, dico, dict | src/commandes/05-outils/define.js | 05-outils |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .fancy | font, styletext, police | src/commandes/05-outils/fancy.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .fetch | get, curl | src/commandes/05-outils/fetch.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .genpass | password, mdp, genmdp | src/commandes/05-outils/genpass.js | 05-outils |  | crypto | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .md5 |  | src/commandes/05-outils/md5.js | 05-outils |  | crypto | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .npm | npmsearch, package | src/commandes/05-outils/npm.js | 05-outils |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .qr |  | src/commandes/05-outils/qr.js | 05-outils |  | qrcode | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .qrcode | qr, genqr | src/commandes/05-outils/qrcode.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .random | rand | src/commandes/05-outils/random.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .say | tts, parle, dit | src/commandes/05-outils/say.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .sha1 |  | src/commandes/05-outils/sha1.js | 05-outils |  | crypto | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .shorten | short, raccourcir, tiny | src/commandes/05-outils/shorten.js | 05-outils |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .shorturl | tinyurl, reducteur, shorten | src/commandes/05-outils/shorturl.js | 05-outils |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .ssweb | screenshot, capture, ss | src/commandes/05-outils/ssweb.js | 05-outils |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .stopwatch | chrono | src/commandes/05-outils/stopwatch.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .time | heure | src/commandes/05-outils/time.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .timer | minuteur | src/commandes/05-outils/timer.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .tr | translate, traduction, traduire | src/commandes/05-outils/tr.js | 05-outils |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .translate | tr | src/commandes/05-outils/translate.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .tts | speak, dire, voix | src/commandes/05-outils/tts.js | 05-outils |  | fs, path, axios | sendMessage×1 / sendMessage×2 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .uuid |  | src/commandes/05-outils/uuid.js | 05-outils |  | uuid | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .weather | meteo | src/commandes/05-outils/weather.js | 05-outils |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .ai | gpt, chat | src/commandes/06-ia/ai.js | 06-ia |  |  | sendMessage×1 / sendMessage×1, sendPresenceUpdate×1 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .analyze | analyse | src/commandes/06-ia/analyze.js | 06-ia |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .gpt |  | src/commandes/06-ia/gpt.js | 06-ia |  |  | sendMessage×1 / sendMessage×1, sendPresenceUpdate×1 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .gpt4 |  | src/commandes/06-ia/gpt4.js | 06-ia |  |  | sendMessage×1 / sendMessage×1, sendPresenceUpdate×1 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .imagine | imagine, dalle | src/commandes/06-ia/imagine.js | 06-ia |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .summarize |  | src/commandes/06-ia/summarize.js | 06-ia |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .transcribe | stt | src/commandes/06-ia/transcribe.js | 06-ia |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .vision |  | src/commandes/06-ia/vision.js | 06-ia |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .8ball |  | src/commandes/07-fun/8ball.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .anime | waifu, neko | src/commandes/07-fun/anime.js | 07-fun |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .choose | choisir | src/commandes/07-fun/choose.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .coin | pile | src/commandes/07-fun/coin.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .compliment | complimente | src/commandes/07-fun/compliment.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .couplepp | couple, ppcouple | src/commandes/07-fun/couplepp.js | 07-fun |  | https | sendMessage×2 / sendMessage×2 |  | ✅ 2 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .dice | de | src/commandes/07-fun/dice.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .emix | emojimix, mixemoji | src/commandes/07-fun/emix.js | 07-fun |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .ephoto | texteffect, fx, effet | src/commandes/07-fun/ephoto.js | 07-fun |  | mumaker | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .fact | funfact | src/commandes/07-fun/fact.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .gaytest |  | src/commandes/07-fun/gaytest.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .horoscope | horo | src/commandes/07-fun/horoscope.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .insult |  | src/commandes/07-fun/insult.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .iq |  | src/commandes/07-fun/iq.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .joke | blague | src/commandes/07-fun/joke.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ⏳ IMPOSSIBLE À TESTER (délai/réseau) | .meme | memegen | src/commandes/07-fun/meme.js | 07-fun |  |  | sendMessage×1 |  | ⏳ délai | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .neverhaveiever | nhie | src/commandes/07-fun/neverhaveiever.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .poem | poeme | src/commandes/07-fun/poem.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .quote |  | src/commandes/07-fun/quote.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .rate |  | src/commandes/07-fun/rate.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .riddle | devinette | src/commandes/07-fun/riddle.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .roast |  | src/commandes/07-fun/roast.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .roll |  | src/commandes/07-fun/roll.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .ship |  | src/commandes/07-fun/ship.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .thisorthat | tst | src/commandes/07-fun/thisorthat.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .truthordare | truth, dare, verite, action | src/commandes/07-fun/truthordare.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .waifu | neko | src/commandes/07-fun/waifu.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .wouldyou |  | src/commandes/07-fun/wouldyou.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .zodiac | zodiaque | src/commandes/07-fun/zodiac.js | 07-fun |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .domain | whois | src/commandes/08-recherche/domain.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .film | movie, imdb | src/commandes/08-recherche/film.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .football | foot, soccer, match | src/commandes/08-recherche/football.js | 08-recherche |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .forex | taux, devise, change | src/commandes/08-recherche/forex.js | 08-recherche |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .github | gh | src/commandes/08-recherche/github.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .githubstalk | ghstalk, github | src/commandes/08-recherche/githubstalk.js | 08-recherche |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .google | search | src/commandes/08-recherche/google.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .igstalk |  | src/commandes/08-recherche/igstalk.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .news | actu | src/commandes/08-recherche/news.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .npm |  | src/commandes/08-recherche/npm.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .pinterest |  | src/commandes/08-recherche/pinterest.js | 08-recherche |  | btch-downloader | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .promo | pronostic, pronostics, prono, pronos, tips, cotes, odds | src/commandes/08-recherche/promo.js | 08-recherche |  |  | sendMessage×2 / sendMessage×2 |  | ✅ 2 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .pronostic |  | src/commandes/08-recherche/pronostic.js | 08-recherche |  | path, url | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .ticket | ticketfoot, ticketcomplet, billet | src/commandes/08-recherche/ticket.js | 08-recherche |  |  | sendMessage×2 / sendMessage×2 |  | ✅ 2 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .weather | meteo, climat | src/commandes/08-recherche/weather.js | 08-recherche |  | axios | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .wiki | wikipedia | src/commandes/08-recherche/wiki.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .wikipedia |  | src/commandes/08-recherche/wikipedia.js | 08-recherche |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .yts | ytsearch | src/commandes/08-recherche/yts.js | 08-recherche |  | btch-downloader | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .alwaysonline | online | src/commandes/09-owner/alwaysonline.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .anticall |  | src/commandes/09-owner/anticall.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .autoreact |  | src/commandes/09-owner/autoreact.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .autoread |  | src/commandes/09-owner/autoread.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .autorecording | recording | src/commandes/09-owner/autorecording.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .autotyping | typing | src/commandes/09-owner/autotyping.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .autoview |  | src/commandes/09-owner/autoview.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .block |  | src/commandes/09-owner/block.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .broadcast |  | src/commandes/09-owner/broadcast.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .eval |  | src/commandes/09-owner/eval.js | 09-owner |  | util | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .exec | shell | src/commandes/09-owner/exec.js | 09-owner |  | child_process | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .fullpp | setfullpp | src/commandes/09-owner/fullpp.js | 09-owner |  | @whiskeysockets/baileys | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .health |  | src/commandes/09-owner/health.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .join |  | src/commandes/09-owner/join.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .public |  | src/commandes/09-owner/public.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .reload |  | src/commandes/09-owner/reload.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .restart |  | src/commandes/09-owner/restart.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .self |  | src/commandes/09-owner/self.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .sessions |  | src/commandes/09-owner/sessions.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .setbio |  | src/commandes/09-owner/setbio.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .setbotname |  | src/commandes/09-owner/setbotname.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .setowner |  | src/commandes/09-owner/setowner.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .setpp |  | src/commandes/09-owner/setpp.js | 09-owner |  | @whiskeysockets/baileys | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .setprefix |  | src/commandes/09-owner/setprefix.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .setstatus | poststatus | src/commandes/09-owner/setstatus.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .shutdown | stop | src/commandes/09-owner/shutdown.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .unblock |  | src/commandes/09-owner/unblock.js | 09-owner |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .updater | update | src/commandes/09-owner/updater.js | 09-owner |  | child_process | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .afk |  | src/commandes/10-divers/afk.js | 10-divers |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .backup |  | src/commandes/10-divers/backup.js | 10-divers |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .bookmark |  | src/commandes/10-divers/bookmark.js | 10-divers |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .note |  | src/commandes/10-divers/note.js | 10-divers |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .pastebin |  | src/commandes/10-divers/pastebin.js | 10-divers |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .remind | rappel | src/commandes/10-divers/remind.js | 10-divers |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .report |  | src/commandes/10-divers/report.js | 10-divers |  |  | sendMessage×1 / sendMessage×2 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .save |  | src/commandes/10-divers/save.js | 10-divers |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .stats |  | src/commandes/10-divers/stats.js | 10-divers |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .todo |  | src/commandes/10-divers/todo.js | 10-divers |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .apk |  | src/commandes/11-telechargement/apk.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×2 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .facebook | fb | src/commandes/11-telechargement/facebook.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .gdrive |  | src/commandes/11-telechargement/gdrive.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .gitclone |  | src/commandes/11-telechargement/gitclone.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .instagram | ig | src/commandes/11-telechargement/instagram.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .lyrics | paroles | src/commandes/11-telechargement/lyrics.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×2 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .mediafire | mf | src/commandes/11-telechargement/mediafire.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .play | song, musique | src/commandes/11-telechargement/play.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×2 |  | ✅ 1 appel(s) | ✅ 2 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .shazam |  | src/commandes/11-telechargement/shazam.js | 11-telechargement |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |
| ✅ TESTÉE ET VALIDÉE | .soundcloud | sc | src/commandes/11-telechargement/soundcloud.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .spotify |  | src/commandes/11-telechargement/spotify.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×3 |  | ✅ 1 appel(s) | ✅ 3 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .tiktok | tt | src/commandes/11-telechargement/tiktok.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .twitter | x | src/commandes/11-telechargement/twitter.js | 11-telechargement |  | fs, path | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .ytmp3 | play, yta, audio | src/commandes/11-telechargement/ytmp3.js | 11-telechargement |  | fs, path, yt-search | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .ytmp4 | ytv, video | src/commandes/11-telechargement/ytmp4.js | 11-telechargement |  | fs, path, yt-search | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .actionverite | start, startgame, jouer, stop, stopgame, dare, defi, défi, truth | src/commandes/12-jeux/actionverite.js | 12-jeux |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .lg | loupgarou, loup-garou, loups, vote, voter | src/commandes/12-jeux/loupgarou.js | 12-jeux |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .modenuit | nightmode, nuit | src/commandes/12-jeux/modenuit.js | 12-jeux |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .quiz | quizz, startquiz, quizstop, stopquiz, quizscore, quizscores, classementquiz, topquiz, quizcat, quizcategories | src/commandes/12-jeux/quiz.js | 12-jeux |  |  | sendMessage×2 / sendMessage×1 |  | ✅ 2 appel(s) | ✅ 1 appel(s) | FR par défaut (à migrer) |
| ✅ TESTÉE ET VALIDÉE | .tictactoe | ttt, morpion | src/commandes/12-jeux/tictactoe.js | 12-jeux |  |  | sendMessage×1 / sendMessage×1 |  | ✅ 1 appel(s) | ✅ 1 appel(s) | FR+EN (module i18n) |

## Échecs de chargement détaillés

Aucun.

## Exceptions d’exécution (2 scénarios)

Aucune.
