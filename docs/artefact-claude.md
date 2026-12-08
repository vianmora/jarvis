# Jarvis en artefact Claude : étude

Issue #237. Étude faite le 8 décembre 2026, sans code de production.
Question : peut-on faire de Jarvis un artefact Claude pour utiliser Claude avec un abonnement (Pro, Max) au lieu d'une clé API, sans rien perdre (autres fournisseurs, voix, Whisper et Ollama locaux), sur Windows, macOS et Linux ?

Dans ce document, **[confirmé]** renvoie à une source listée en fin de page. **[supposé]** signale une déduction qui n'a pas été vérifiée.

## En bref

- **Non à la migration de Jarvis dans un artefact.** Un artefact peut appeler Claude sur le quota de l'abonnement, mais il ne peut ni capter le son du PC, ni maintenir une touche pour parler, ni joindre une autre API sans l'« accès complet ». Or cet accès complet est refusé à toute personne qui installe l'artefact d'un autre (pour les offres Free, Pro, Max et Ultra, « hors de l'organisation » veut dire toute personne autre que vous). Distribuer Jarvis de cette façon ne marcherait donc que pour son auteur.
- **Brancher Jarvis sur l'abonnement via l'Agent SDK ou une connexion claude.ai est interdit** aux applications tierces, sauf accord d'Anthropic.
- **Ce qui marche déjà et reste dans les règles :**
  1. Les offres **Max, Ultra et Team** donnent chaque mois **100 $, 200 $ ou jusqu'à 500 $ de crédits API**. Une clé créée dans l'organisation Console liée fonctionne telle quelle dans Jarvis (fournisseur « Claude »). Il n'y a rien à coder, seulement à l'expliquer dans l'interface et le guide. Pro n'y a pas droit.
  2. **Jarvis comme serveur MCP local de Claude Desktop** : on discute avec Claude dans l'app Claude (abonnement), et Claude lit les réunions, notes et mémoires de Jarvis. Jarvis garde la voix et la captation.
- En option, pour son seul auteur : un petit artefact « compagnon » qui appelle Claude (`sample`) et parle à Jarvis par le MCP local (`host:jarvis`). C'est expérimental et ne se distribue pas.

## 1. Ce dont Jarvis a besoin aujourd'hui

D'après [CONTRIBUTING.md](../CONTRIBUTING.md) :

| Besoin | Comment Jarvis le fait | Système |
|---|---|---|
| Parler en maintenant Ctrl + Windows | Hook clavier global de `Jarvis.exe` (appui et relâchement) | Windows seulement |
| Dictée tapée au curseur, captures d'écran, bulle flottante, mode focus | `Jarvis.exe` (`Launcher.cs`, `Actions.cs`) | Windows seulement |
| Micro et son du PC en réunion | WASAPI loopback (`Jarvis.exe`). `recorder.js` avec `parec` / `pw-record` (Linux) ou ScreenCaptureKit (`jarvis-audio.swift`, macOS) | Les trois |
| Transcription | `stt.js` : Gemini, API compatibles OpenAI, whisper.cpp local. `stt-live.js` : WebSocket Gemini Live | Les trois |
| Chat | `providers.js` + `chain.js` : Gemini, Groq, OpenAI, Claude (clé API), Mistral, OpenRouter, Ollama… | Les trois |
| Rappels, agents, tâches planifiées, fenêtre fermée | `scheduler.js`, `planner.js`, `agents.js` dans le serveur Node | Les trois |
| Données | Fichiers locaux (`%APPDATA%\Jarvis`, etc.) | Les trois |

## 2. Ce que permet un artefact Claude (décembre 2026)

| Capacité | Ce qui est possible | Statut |
|---|---|---|
| Appeler Claude depuis la page (`sample`) | Texte et images, flux de réponse, outils définis par la page, choix de niveau de modèle. Sans mémoire d'un appel à l'autre. Pas d'audio | [confirmé] S1, S3 |
| Quota | Les appels sont comptés sur l'offre **de chaque utilisateur**, pas sur celle du créateur. Aucune clé n'est nécessaire | [confirmé] S3, S2 |
| Stockage persistant (`db`) | Données personnelles ou partagées, 100 Mo et 25 000 documents par artefact. Plus `localStorage` dans le navigateur | [confirmé] S3, S1 |
| Connecteurs (`mcp`) | Connecteurs claude.ai de l'utilisateur. Un **serveur MCP local** est accessible par `host:NOM`, dans l'app Claude seulement | [confirmé] S1 |
| Dictée (`dictation`) et voix Claude (`tts`) | Reconnaissance vocale et lecture à voix haute fournies par Claude. **Pas pour les personnes hors de l'organisation de l'artefact.** La dictée n'est disponible que dans la fenêtre principale de l'app, pas dans une app installée | [confirmé] S1 |
| Réseau | `fetch`, XHR et WebSocket vers d'autres hôtes sont **bloqués** (CSP). Seuls quelques CDN de scripts sont permis | [confirmé] S1 |
| Micro, caméra, capture d'écran | Refusés dans un artefact ouvert dans claude.ai | [confirmé] S1 |
| Installer comme app (`desktop`) | « Installer comme app » depuis Claude Desktop : fenêtre propre, icône, notifications, menu bar ou zone de notification, fenêtres flottantes, raccourcis globaux. En bêta sur toutes les offres. macOS et Windows (6.28899.0+), **Linux (18.19841.1+)**. Connexion internet et compte connecté exigés pour ouvrir l'app | [confirmé] S2, S4 |
| Micro dans l'app installée | `getUserMedia` est permis si la page déclare `microphone` | [confirmé] S1 |
| Fichiers, programmes, terminal | `fs`, `childProcess`, `pty`, avec l'**accès complet** (« full-access ») | [confirmé] S1, S2 |
| Qui peut accorder l'accès complet | Seulement pour un artefact écrit dans **sa propre organisation**. En Free/Pro/Max/Ultra, cela veut dire **par soi-même**. Sinon, il faut un auteur approuvé par Anthropic. Chaque nouvelle version redemande l'autorisation | [confirmé] S1, S2 |
| Raccourcis globaux | `globalShortcut.register(accélérateur, rappel)` : au moins deux modificateurs et une touche. Sous Windows, ni touche Windows ni Ctrl + Alt, donc Ctrl + Maj ou Alt + Maj seulement. **Ignorés sous Wayland** | [confirmé] S1 |
| Durée de vie | Les processus et raccourcis s'arrêtent quand la fenêtre se ferme ou que la page se recharge, sauf si l'app a une icône de menu bar ou de zone de notification | [confirmé] S1, S2 |

## 3. Ce qui ne passe pas

- **Maintenir une touche pour parler** : `globalShortcut` ne signale que l'appui, pas le relâchement [confirmé par la signature S1]. On ne peut faire qu'un appui pour démarrer et un appui pour arrêter. Ctrl + Windows est interdit sous Windows. Sous Linux Wayland, il n'y a aucun raccourci global.
- **Son du PC en réunion** : il n'y a pas de `getDisplayMedia` ni de capture d'écran ou de son système [confirmé S1]. La seule voie est de lancer un programme natif (WASAPI, ScreenCaptureKit, `parec`) par `childProcess`, ce qui exige l'accès complet.
- **Autres fournisseurs** (Gemini, Groq, OpenAI, Mistral, OpenRouter, Gemini Live) : la CSP bloque le réseau. Il faut passer par un processus local (`node`, `curl`), donc par l'accès complet.
- **whisper.cpp, Ollama, serveur Node** : ce sont des processus locaux, avec la même condition. Ollama sur `127.0.0.1` est lui aussi bloqué par la CSP [supposé : la règle « autres hôtes » s'applique aussi à localhost].
- **Tâches planifiées et agents fenêtre fermée** : ils ne marchent que si l'app garde une icône de menu bar. Elle doit aussi rester ouverte et connectée [confirmé S2]. Le serveur Node actuel tourne sans fenêtre.
- **Prompt et cache** : `sample` n'a ni paramètre système ni `cache_control` [confirmé S1]. Le prompt stable de Jarvis (#199) serait renvoyé à chaque appel et compté sur le quota.
- **Pièces jointes PDF, captures** : `sample` accepte des images, pas de PDF [confirmé S1].
- **Dictée tapée au curseur, lecture de la fenêtre active** : elles demandent `Jarvis.exe` ou un équivalent, donc l'accès complet.

## 4. Ce que disent les conditions d'Anthropic

| Usage | Règle | Source |
|---|---|---|
| Artefact qui appelle Claude, utilisé par d'autres | Permis. Le coût est compté sur le quota de chaque utilisateur | S3 |
| App tierce qui propose la connexion claude.ai, ou qui fait passer ses requêtes par les identifiants Free/Pro/Max/Ultra de ses utilisateurs | **Interdit** : « Anthropic does not permit third-party developers to offer Claude.ai login into their own applications, or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users » | S5 |
| Agent SDK avec la connexion claude.ai dans un produit | **Interdit sauf accord préalable** : « Unless previously approved, Anthropic does not allow third party developers to offer claude.ai login or rate limits for their products, including agents built on the Claude Agent SDK » | S6 |
| Accès automatisé aux services grand public | Interdit, sauf par clé API ou avec une permission explicite (Consumer Terms, section 3.7, en vigueur au 8 octobre 2025) | S7 |
| Utilisateur qui se connecte lui-même au binaire Claude Code non modifié | Permis (S5). L'article d'aide indique que l'usage des « third-party app » reste compté sur l'abonnement (S8). Faire lancer `claude -p` par Jarvis reste **zone grise** : rien ne l'autorise explicitement pour une app tierce | S5, S8 |
| Crédits API inclus (Max 100 $, Ultra 200 $, Team jusqu'à 500 $ par mois) | Permis pour « build and run your own applications ». Ils couvrent l'API Claude et l'Agent SDK avec une clé API. Pas de rollover. Pro, Free et Enterprise n'y ont pas droit | S9 |

Anthropic se réserve le droit d'agir « sans préavis » (S5) : le risque d'une zone grise retombe sur le compte de l'utilisateur.

## 5. Pistes comparées

**(a) Artefact seul.** Jarvis est réécrit en page HTML et installé comme app.
**(b) Artefact + serveur local Jarvis.** L'artefact sert d'interface et de « cerveau Claude ». Le serveur Node reste pour le reste. Deux variantes :
- (b1) l'artefact lance `node server.js` par `childProcess`, ce qui demande l'accès complet ;
- (b2) Jarvis s'expose comme **serveur MCP local** déclaré dans Claude Desktop, et l'artefact l'appelle par `mcp` (`host:jarvis`), sans accès complet.

**(c) Jarvis garde son app** et accède à Claude autrement :
- (c1) Agent SDK ou OAuth claude.ai dans Jarvis ;
- (c2) Jarvis lance le `claude -p` installé et connecté par l'utilisateur ;
- (c3) Jarvis devient un serveur MCP local pour Claude Desktop et Claude Code, et l'utilisateur parle à Claude dans l'app Claude ;
- (c4) clé API issue des crédits mensuels Max, Ultra ou Team.

| Piste | Claude sur l'abonnement | Autres fournisseurs, Whisper, Ollama | Son du PC en réunion | Maintenir pour parler | Tâches fenêtre fermée | Distribuable à d'autres | Conditions | Effort |
|---|---|---|---|---|---|---|---|---|
| (a) | Oui (`sample`) | Seulement avec accès complet | Seulement avec accès complet | Non (appui/appui) | Non (app ouverte requise) | **Non** sans accès complet, qui est refusé aux autres | OK | L (tout réécrire) |
| (b1) | Oui | Oui | Oui (par les outils actuels) | Non dans l'artefact, oui si `Jarvis.exe` reste | Seulement si l'app tourne | **Non** (accès complet) | OK | L |
| (b2) | Oui | Oui (côté Jarvis) | Oui (côté Jarvis) | Oui (`Jarvis.exe` reste) | Oui côté Jarvis, mais Claude n'est joignable que si l'artefact est ouvert | Oui en théorie [supposé : MCP `host:` accordé aux autres] | Zone grise si l'artefact traite une file de requêtes sans personne | M |
| (c1) | Oui | Oui | Oui | Oui | Oui | Oui | **Interdit** | M |
| (c2) | Oui | Oui | Oui | Oui | Oui | Oui (Claude Code requis) | **Zone grise**, à faire confirmer | S |
| (c3) | Oui, dans l'app Claude | Oui | Oui | Oui | Oui (Jarvis) | Oui | OK (MCP natif) | M |
| (c4) | Crédits inclus (Max, Ultra, Team), pas le quota du chat | Oui | Oui | Oui | Oui | Oui | OK | S |

Risques par piste :
- **(a), (b1)** : beaucoup de travail. Distribution bloquée par la règle d'accès complet. Bêta qui peut changer. Chaque mise à jour redemande les autorisations. L'app ne s'ouvre pas hors ligne, alors que Whisper et Ollama visent justement l'usage local.
- **(b2)** : latence (sondage d'une file par l'artefact) et usage « automatisé » discutable. Il faut aussi que l'artefact reste ouvert dans Claude Desktop.
- **(c2)** : démarrage de `claude -p` en quelques secondes, trop lent pour un dialogue vocal [supposé, non mesuré]. Risque de sanction du compte en cas de lecture stricte de S5 et S6.
- **(c3)** : le dialogue vocal reste dans Jarvis avec les autres fournisseurs. Claude via l'abonnement ne sert que dans l'app Claude, donc sans la voix de Jarvis.
- **(c4)** : Pro exclu. Crédits plafonnés et perdus en fin de mois. Ce n'est pas le quota du chat.

## 6. Captation de la voix par OS et par piste

| | Windows | macOS | Linux |
|---|---|---|---|
| **Micro, (a) et (b)** | `getUserMedia` dans l'app installée | Idem | Idem (app installée 18.19841.1+) |
| **Son du PC, (a) et (b)** | Programme WASAPI lancé par `childProcess` (accès complet) | `jarvis-audio` (ScreenCaptureKit) lancé par `childProcess`. L'autorisation « Enregistrement de l'écran » serait demandée pour Claude ou pour l'app [supposé] | `parec` / `pw-record` par `childProcess` |
| **Raccourci global, (a) et (b)** | Ctrl + Maj + touche ou Alt + Maj + touche, appui seulement, sans touche Windows | Appui seulement | X11 : appui seulement. **Wayland : aucun** |
| **Transcription, (a) et (b)** | `dictation` absente de l'app installée et pour les autres utilisateurs. Gemini, Groq et whisper.cpp seulement par processus local | Idem | Idem |
| **(c) toutes** | Inchangé : `Jarvis.exe` (hook, WASAPI) | Inchangé : `recorder.js` + ScreenCaptureKit, pas de raccourci global (déjà le cas) | Inchangé : `recorder.js` + PulseAudio/PipeWire, pas de raccourci global (déjà le cas) |

Seules les pistes (c) gardent la captation actuelle sans régression, sur les trois systèmes.

## 7. Recommandation et étapes

1. **(c4) Crédits API des offres Max, Ultra et Team** (effort S, docs et interface seulement) :
   - dans Réglages > IA, sous la clé Claude, une ligne : « Abonné Max, Ultra ou Team ? Vos crédits API mensuels inclus marchent ici » ;
   - lien vers S9 et étapes (lier une organisation Console, créer une clé) ;
   - ajout au guide utilisateur (`docs/user-guide*.md`) ;
   - le tableau de pauses de `chain.js` gère déjà le message « credit balance too low » (402, ou 400 à vérifier).
2. **(c3) Jarvis comme serveur MCP local** (effort M), dans une issue dédiée :
   - commande `node mcp-server.js` (stdio) qui expose en lecture les réunions, notes, mémoires, savoir-faire et l'agenda, puis en écriture « créer un rappel » et « ajouter une note » ;
   - bouton « Ajouter Jarvis à Claude Desktop » qui écrit dans `claude_desktop_config.json`, dont le chemin est déjà connu de `mcp-import.js` ;
   - ajouter le nouveau fichier à `installer/Setup.cs` et `build-installer.ps1`.
3. **Ne pas faire (c1).** **Ne faire (c2) qu'après une réponse écrite d'Anthropic** (formulaire « contact sales » de S5) qui confirme qu'une app tierce peut lancer le `claude -p` de l'utilisateur.
4. **(a) et (b1) écartés.** **(b2)** seulement en prototype personnel si l'envie est forte. À revoir si Anthropic ouvre l'accès complet aux artefacts d'auteurs approuvés pour les autres, ou un équivalent de `sample` accessible hors artefact.

## 8. Points à trancher

- Accepter que « Claude via abonnement » passe par l'app Claude (c3) et pas par la voix de Jarvis ?
- Écrire à Anthropic pour (c2) ?
- Prototyper (b2) pour un usage personnel, ou l'abandonner ?
- Ordre : (c4) d'abord (rapide), puis (c3) ?

## 9. Non vérifié

- Aucun artefact n'a été publié ni installé. Les comportements viennent de la documentation, rien n'a été testé dans l'app réelle.
- Pas de test du micro (`getUserMedia`) dans une app installée sous Linux. Pas de test de l'autorisation ScreenCaptureKit sous macOS pour un processus lancé par une app d'artefact.
- Pas de test de la CSP vers `127.0.0.1` dans l'app installée.
- Non vérifié : un MCP `host:` déclaré par un artefact est-il proposé à un autre utilisateur ?
- Latence de `claude -p` non mesurée.
- Le code de pause exact renvoyé quand les crédits sont épuisés n'est pas vérifié dans `chain.js`.
- Les conditions ont changé plusieurs fois en 2026 (S8 : changements annoncés puis suspendus le 15 juin 2026). À relire avant toute décision.

## Sources (consultées le 8 décembre 2026)

- S1 : documentation du runtime des artefacts Claude, contrat 0.2.109 (capacités `sample`, `desktop` et `desktop.d.ts`, `dictation`, `tts`, `mcp`, `db`, règles des pages : CSP et cadre sandboxé), lue par le serveur MCP « claude-artifacts ».
- S2 : [Install an artifact as an app](https://support.claude.com/en/articles/18516354-install-an-artifact-as-an-app), support.claude.com, mis à jour le 7 décembre 2026 (« Updated yesterday »).
- S3 : [What are artifacts and how do I use them?](https://support.claude.com/en/articles/9487310-what-are-artifacts-and-how-do-i-use-them), support.claude.com, mis à jour le 8 décembre 2026.
- S4 : [Turn artifacts into Mac and Windows apps](https://claude.com/blog/install-as-app), blog Claude, 24 novembre 2026 (au lancement : Mac et Windows ; Linux ajouté depuis selon S2).
- S5 : [Legal and compliance, Authentication and credential use](https://code.claude.com/docs/en/legal-and-compliance), code.claude.com, non daté, lu le 8 décembre 2026.
- S6 : [Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview), code.claude.com, note sur la connexion claude.ai, lu le 8 décembre 2026.
- S7 : [Consumer Terms of Service](https://www.anthropic.com/legal/consumer-terms), section 3.7, en vigueur au 8 octobre 2025.
- S8 : [Use the Claude Agent SDK with your Claude plan](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-plan), support.claude.com, 30 octobre 2026 (mises à jour du 15 juin et du 7 octobre 2026).
- S9 : [API credits for Max, Ultra, and Team plans](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers), platform.claude.com, lu le 8 décembre 2026.
