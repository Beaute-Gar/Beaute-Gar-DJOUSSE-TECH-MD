# Mentions de tiers (THIRD_PARTY_NOTICES.md)

## Audit des licences — module Jarvis (fait avant toute écriture de code)

Date de l'audit : vérification en ligne des 8 dépôts (page GitHub + mention de licence), le jour de l'implémentation.

| Dépôt | Licence relevée | Décision | Pourquoi |
|---|---|---|---|
| open-jarvis/OpenJarvis | MIT (relevée en ligne ; le cahier des charges indiquait Apache-2.0 — licence permissive dans les deux cas) | S'inspirer seulement | Projet Rust/TS de bureau : ne peut pas tourner dans le runtime mobile. Idées reprises : IA « locale d'abord », briefing du matin, connecteurs optionnels, presets. |
| isair/jarvis | MIT | S'inspirer seulement | Application desktop (Python/Rust). Idées reprises : outils découpés en modules individuels, mémoire personnelle, routage conscient des fournisseurs, transcription vocale locale (ici : service distant à la place). |
| AnubhavChaturvedi-GitHub/jarvis-ai-assistant | MIT | S'inspirer seulement | Python, non portable. Idées reprises : mot d'éveil, recherche web, génération d'images, vision, rappels, automatisation WhatsApp. |
| sujankim/jarvis-ai-platform | MIT | S'inspirer seulement | Projet Python en couches. Idées reprises : architecture modulaire (moteur, fournisseurs, outils, mémoire), abstraction des fournisseurs avec repli, limites de débit. |
| TopMyster/Jarvis | MIT | S'inspirer seulement | Idée reprise : mot d'éveil « jarvis, … » et commande de sortie d'aide. |
| Sami21234/JARVIS | MIT | S'inspirer seulement | Idées reprises : repli conversationnel quand aucun outil ne correspond, lecture des actualités. |
| Shailesh103/Jarvis | MIT | S'inspirer seulement | Idées reprises : réponses de base (heure, date, blagues, présentation). |
| Ibzo1/Jarvis | MIT | S'inspirer seulement | Idées reprises : routeur d'intentions (mots-clés → outil → contexte → IA), connecteurs optionnels désactivés par défaut. |

## Décision globale

- **Aucun code des dépôts listés n'est copié.** Tout le module Jarvis (`www/nodejs/modules/jarvis/`, `www/nodejs/src/commandes/11-assistant/`) est une implémentation originale en JavaScript pour le runtime du bot, écrite pour ce projet.
- **Aucun texte de README, aucun nom de marque, aucune image** de ces dépôts n'est repris. Le nom « Jarvis » est utilisé comme nom d'usage de la fonction dans l'application, à l'initiative de l'éditeur de l'application.
- Les dépôts étant tous sous licence MIT, la réutilisation de code aurait été permise sous réserve de mentions ; le choix a néanmoins été fait de tout réécrire (portage Python/TS → JavaScript, intégration aux mécanismes existants du bot), ce qui rend toute obligation de mentions inapplicable. Ce fichier documente néanmoins l'audit et les idées retenues, par transparence.

## Composants tiers déjà présents dans l'application

- Icônes Lucide (licence ISC) — déjà mentionné dans Paramètres → À propos.
- Composants Android / Apache-2.0 — déjà mentionné dans Paramètres → À propos.
