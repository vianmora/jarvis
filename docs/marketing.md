# Stratégie marketing de Jarvis

> Document de travail (issue #70). Rien n'est publié par ce document : il prépare les messages, les canaux et le calendrier.
> Les règles des communautés changent vite : **relire les règles à jour de chaque communauté le jour de la publication**.
> Date de rédaction : 4 décembre 2026 (v1.20.0).

## 1. Positionnement

**Promesse** : « Tes notes de réunion s'écrivent toutes seules, sans bot dans l'appel. » Gratuit, open source (MIT), sans compte, données sur ton ordinateur.

**Différenciateurs honnêtes** (à ne pas exagérer) :

- Pas de bot dans la réunion : Jarvis écoute le micro et le son de l'ordinateur. Marche aussi en présentiel.
- Gratuit et open source, sans abonnement (les outils comparables, type Otter, Fireflies ou Fathom, sont payants ou limités).
- Pas de serveur ni de compte Jarvis. Choix de l'IA : Gemini (gratuit, par défaut), clé perso (OpenAI, Claude, Mistral, Scaleway, OpenRouter…), ou 100 % local (Ollama + transcription locale).
- Plus qu'un transcripteur : assistant vocal, dictée, agenda, mode focus, connecteurs (Notion, Slack, Teams, Discord, e-mail, CRM), 10 langues, Windows / macOS / Linux.

**Limites à dire d'emblée** (la confiance se gagne là) : projet jeune porté par une personne ; par défaut l'audio passe par Google (Gemini), le mode local est à choisir pour les sujets confidentiels ; il faut prévenir les participants (consentement) ; installateurs non signés tant que la signature de code n'est pas en place (voir `docs/code-signing.md`) ; développement assisté par une IA (à dire, voir section 3).

## 2. Cibles et messages clés

| Cible | Besoin | Message clé | Canaux privilégiés |
|---|---|---|---|
| Indépendants, consultants, coachs | Être présent en séance, garder les verbatims | « Écoute vraiment ton client, Jarvis garde tout, mot pour mot. » | LinkedIn, communautés FR de freelances, newsletters |
| Managers, chefs de projet | Décisions et tâches qui ne se perdent plus | « Compte rendu en un clic, avec qui fait quoi. » | LinkedIn, Product Hunt |
| Commerciaux, recruteurs | Recap d'appel prêt pour le CRM | « Chaque appel se termine par un recap à coller dans ton CRM. » | LinkedIn, Product Hunt |
| Associations, collectivités, étudiants | PV sans désigner de secrétaire | « Gratuit, sans compte, sans bot. » | Forums et groupes FR, bouche-à-oreille |
| Sensibles à la vie privée / auto-hébergement | Ne pas envoyer l'audio chez un tiers | « Mode 100 % local possible, code ouvert, pas de compte. » | r/selfhosted, r/privacy, Hacker News, AlternativeTo |
| Passionnés de productivité / outils | Gagner du temps | « Dictée, agenda, focus, notes : un seul outil. » | r/productivity, Product Hunt |

**Preuves à montrer** : captures de `docs/screenshots/` (note, transcript, accueil), un GIF de 20 s (démarrer une note, transcript en direct, « Améliorer mes notes »), l'exemple de Camille (coach, verbatims) du README.

## 3. Canaux, règles et brouillons

Principes communs : ne rien poster tant que les installateurs Windows, macOS et Linux ne sont pas testés de bout en bout ; répondre à chaque commentaire dans les 24 h ; ne jamais demander de votes ; **dire que le développement est assisté par IA** (plusieurs communautés l'exigent désormais) ; utiliser un compte avec un historique réel, qui participe ailleurs que pour se promouvoir.

### 3.1 Reddit

Règle générale : la norme informelle « 90/10 » (environ 1 contenu promotionnel pour 9 contributions réelles), souvent attribuée à la reddiquette, est appliquée par les modérateurs de chaque sous-reddit. Sources secondaires (blogs marketing, non officielles), consultées le 2026-12-04 : [redship.io](https://redship.io/blog/reddit-self-promotion-rules-2026), [gleam.io](https://gleam.io/faq/marketing-and-growth-strategies/promotion/reddit-90-10-rule-explained). Les règles propres à chaque sous-reddit priment.

| Sous-reddit | Ce que nous savons | Décision |
|---|---|---|
| **r/selfhosted** | D'après des sources secondaires (recherche web du 2026-12-04), les projets de moins de 3 mois vont dans le « New Project Megathread » hebdomadaire et un post isolé est supprimé ; un modérateur cité évoque aussi une mention d'usage de l'IA. Règles exactes : **non vérifiées**, à lire dans la barre latérale. | Poster dans le megathread, en précisant l'usage d'IA et le mode local. Jarvis est une application de bureau sans serveur : pertinent pour le public local-first, mais pas « auto-hébergé » au sens classique, rester honnête là-dessus. |
| **r/opensource** | Modérateurs, vers le 24 octobre 2026 : projets « qui utilisent, sont faits par ou visent l'IA » exclus ; projet d'au moins 1 an, licence OSI, communauté existante, environ 3 contributeurs ou plus, compte Reddit d'au moins 1 an ([Help Net Security, 2026-10-26](https://helpnetsecurity.com/2026/10/26/reddit-r-opensource-ai-ban)). Extraits partiels, application « subjective ». | **Ne pas poster** : Jarvis (solo, jeune, outil d'IA) ne remplit pas les critères. Réévaluer plus tard. Ne pas contacter les modérateurs pour une exception (menace de bannissement rapportée). |
| **r/productivity** | Règles non consultables (Reddit inaccessible). **Non vérifié.** | Lire les règles ; poster seulement si l'auto-promotion est autorisée, sinon répondre utilement aux fils sur les notes de réunion sans spam. |
| **r/software**, **r/windowsapps**, **r/macapps**, **r/linux** | Non vérifié. Beaucoup ont un fil ou un flair dédié aux annonces. | Vérifier un à un ; un seul post par sous-reddit, adapté (pas de copier-coller). |
| **r/privacy**, **r/LocalLLaMA** | Non vérifié. Intérêt : mode 100 % local, Ollama. | Angle technique « local-first » ; lire les règles IA et auto-promo avant. |
| **r/france**, **r/French** | Non vérifié ; r/france est réputé strict sur la promotion. | Éviter ; préférer les canaux FR dédiés. |

**Brouillon EN (r/selfhosted, megathread ; à adapter aux règles du jour)**

> **Jarvis: free, open-source (MIT) desktop notetaker with no bot in the call, local mode available**
>
> I built Jarvis because I was tired of "Notetaker has joined the meeting". It runs on your computer (Windows, macOS, Linux), records your mic and system audio, writes a live transcript that tells speakers apart, and completes your notes with a summary when you hang up.
>
> - No account, no Jarvis server: notes, transcripts and keys stay on your machine.
> - The AI is your choice: free Gemini key (default, audio goes to Google), your own key (OpenAI, Claude, Mistral, Scaleway, OpenRouter, any OpenAI-compatible API) or fully local (local transcription + Ollama).
> - Also a voice assistant, dictation, calendar, focus mode, sharing to Notion/Slack/Teams/Discord/email. 10 UI languages.
>
> Honest notes: it's a young solo project, it is developed with AI assistance, installers are not code-signed yet (SmartScreen/Gatekeeper warnings), and it's a desktop app rather than something you host on a server.
> Repo: https://github.com/vianmora/jarvis. Feedback and bug reports very welcome.

### 3.2 Hacker News (Show HN)

Règles ([Show HN guidelines](https://news.ycombinator.com/showhn.html), consultées le 2026-12-04) : projet que l'on peut essayer facilement, sans inscription ni e-mail ; pas de page d'inscription ni de simple landing page ; pas de mises à jour de routine ; ne pas demander à des amis de voter ; titre commençant par « Show HN ». Le travail inachevé est accepté, la critique honnête aussi.

Stratégie : poster un mardi à jeudi, le matin heure américaine, avec un lien vers le dépôt GitHub (pas de formulaire). Être disponible plusieurs heures. Préparer les réponses aux objections classiques : « pourquoi pas Whisper seul ? », « et la vie privée avec Gemini ? », « le consentement ? ».

**Brouillon**

> **Show HN: Jarvis, a free open-source meeting notetaker with no bot in the call**
>
> Hi HN, I'm Vianney. Jarvis is a desktop app (Windows/macOS/Linux, MIT) that records your microphone and your system audio, transcribes live while telling speakers apart, and completes your notes from a template when the meeting ends. No bot joins the call, no account, no backend: everything is stored locally.
>
> The AI is pluggable: Gemini free tier by default, any OpenAI-compatible API, or fully local (local speech-to-text + Ollama) for sensitive meetings. Audio is transcribed one minute at a time and deleted afterwards.
>
> Known limits: the default free Gemini path sends audio to Google; installers aren't signed yet; I used AI assistance while building it. What would make you trust or distrust a tool like this?
> https://github.com/vianmora/jarvis

Avant publication, relire le code pour confirmer chaque détail technique annoncé.

### 3.3 Product Hunt

Guide officiel : [Launch Guide](https://www.producthunt.com/launch/preparing-for-launch) (consulté le 2026-12-04) : lancement planifiable jusqu'à 1 mois à l'avance ; on peut se faire « hunter » par un tiers, mais payer pour cela est contraire aux règles ; on peut relancer à chaque évolution significative. La formulation exacte de la règle sur les demandes de votes n'a pas pu être confirmée : lire les règles de la communauté avant. Conseils de blogs (non officiels) : lancer un mardi, mercredi ou jeudi ; préparer visuels et premier commentaire une semaine avant.

À préparer : nom, tagline courte, 4 à 6 visuels et un GIF, vidéo courte, premier commentaire du maker, page de téléchargement claire.

**Brouillon**

- Tagline : *Meeting notes that write themselves. No bot in the call.*
- Description : *Jarvis listens to your meeting from your computer, writes who said what, and hands you a clear summary when you hang up. Free, open source, no account. Works with Zoom, Meet, Teams and in person. Run it fully local if you need to.*
- Premier commentaire : *Hi! I'm Vianney, the maker. I built Jarvis after seeing a bot join a client call and everyone go quiet. Jarvis runs on your computer instead. It's free and MIT-licensed. What I most want to know: what does a perfect meeting recap look like for you? I read every comment.*

### 3.4 Autres canaux EN

| Canal | Règle / usage | Action |
|---|---|---|
| **AlternativeTo** | Fiche gratuite, à créer en alternative à Otter, Fireflies, Fathom, Granola (règles du site à relire) | Créer la fiche (mots-clés : open source, no bot, local) ; pas de promotion déguisée dans les avis |
| **GitHub** | Topics (`meeting-notes`, `transcription`, `voice-assistant`, `local-first`), release notes soignées, `FUNDING.yml` (issue #69) | Mettre le dépôt à jour avant tout lancement |
| **Listes de curation (awesome lists, selfh.st)** | Soumission selon leurs consignes | Une candidature par liste |
| **Dev.to / Hashnode** | Article technique « Une prise de notes sans bot » | Après le Show HN |
| **X / Mastodon / Bluesky** | Fil de 5 messages + GIF | Annonce le jour J |

### 3.5 Canaux français

| Canal | Règles | Action |
|---|---|---|
| **LinkedIn** | Pas de règle formelle ; la portée vient de la preuve (GIF, histoire). Mettre le lien en premier commentaire. | Post ci-dessous ; un post par semaine pendant 4 semaines, avec des contenus différents |
| **Communautés FR** (Journal du Hacker, LinuxFr, forums Ubuntu-fr, groupes de freelances, Slack/Discord de coachs) | À vérifier une par une : beaucoup refusent la promotion pure. Non vérifié ici. | Présenter le projet comme un partage honnête, pas une pub |
| **Blogs et newsletters** | Contact individuel | Envoyer le message court ci-dessous à une dizaine de relais ciblés |
| **Associations et formateurs** | Démos en présentiel ou visio | Proposer 3 démos de 30 min |

**Brouillon LinkedIn (FR)**

> « Notetaker a rejoint la réunion. » Et tout le monde se tait.
>
> J'ai voulu une autre approche : Jarvis, un outil gratuit et open source qui écoute la réunion depuis ton ordinateur (micro + son), écrit le compte rendu en direct et le complète quand tu raccroches. Pas de bot dans l'appel, pas de compte, tes notes restent chez toi.
>
> Ce que ça change : tu regardes la personne en face, pas ton clavier. Et si tu es coach, consultant ou manager, tu retrouves les mots exacts de tes interlocuteurs.
>
> Il fonctionne sous Windows, macOS et Linux, en 10 langues, et peut tourner 100 % en local pour les sujets confidentiels.
>
> C'est un projet jeune, développé avec l'aide d'une IA, et j'ai besoin de retours : le lien est en commentaire. Dites-moi ce qui manque.

**Brouillon forum / Journal du Hacker (FR)**

> **Jarvis : prise de notes de réunion libre (MIT), sans bot, avec mode 100 % local**
> Je développe Jarvis, une application de bureau (Windows, macOS, Linux) qui transcrit tes réunions en direct à partir du micro et du son de l'ordinateur, puis complète tes notes avec un résumé. Pas de compte, pas de serveur : tout est stocké sur ta machine. Tu choisis l'IA (Gemini gratuit, ta propre clé, ou Ollama et transcription locale). Limites : projet jeune, installateurs non signés, développement assisté par IA. Code et téléchargement : https://github.com/vianmora/jarvis. Retours bienvenus.

**Message court (blogueurs, newsletters)**

> Bonjour [Prénom], je suis Vianney, auteur de Jarvis, un outil libre et gratuit de prise de notes de réunion sans bot (Windows, macOS, Linux, mode local possible). Vu votre article sur [sujet], je pense qu'il pourrait intéresser vos lecteurs. Je vous envoie volontiers une démo ou un point de 15 min. Merci pour votre temps.

## 4. Plan bêta-testeurs

**Objectif** : trouver les bugs d'installation et d'usage sur les 3 systèmes, vérifier que la promesse est comprise, récolter des citations réelles pour le lancement.

**Profils (15 à 25 personnes, 2 vagues)**

| Profil | Nombre | Pourquoi |
|---|---|---|
| Coach, consultant, freelance (cible principale) | 5 | Usage avec clients, besoin de verbatims |
| Manager, chef de projet | 4 | Réunions d'équipe, tâches |
| Commercial, recruteur | 3 | Appels, CRM |
| Association, étudiant | 3 | Usage sans budget, PC modestes |
| Utilisateur technique sensible à la vie privée (Ollama) | 4 | Mode local, retours sur le code |
| Transverse : au moins 5 sur macOS, 5 sur Linux, 3 non francophones | | Moins testés que Windows ; validation des 10 langues |

**Recrutement** : cercle proche (réseau de coaching, associations, anciens collègues) ; appel à testeurs sur LinkedIn ; fil « Beta testers wanted » dans les Discussions GitHub (à activer) ; communautés FR où la demande de testeurs est acceptée. Promesses claires : gratuit, temps demandé (3 sessions de 30 min sur 2 semaines), retrait possible à tout moment, engagement à ne pas enregistrer de réunion sans consentement.

**Parcours** : message d'accueil et lien de téléchargement, installation (chronométrée), 2 réunions réelles ou simulées, formulaire, appel optionnel de 20 min pour les profils clés.

**Formulaire de retour (10 questions, 5 min)**

1. Quel système (Windows, macOS, Linux, version) ? Quel mode d'IA as-tu choisi ?
2. As-tu réussi à installer et lancer Jarvis seul ? En combien de temps ? Où as-tu bloqué ?
3. Dans quelle situation l'as-tu utilisé (visio, présentiel, appel) ?
4. La transcription était-elle utilisable ? (1 à 5) Que manquait-il (noms, langue, locuteurs) ?
5. « Améliorer mes notes » t'a-t-il fait gagner du temps ? Combien de minutes ?
6. Qu'est-ce qui t'a surpris ou gêné (confidentialité, consentement, clé API) ?
7. Quelle fonction n'as-tu pas trouvée ou pas comprise ?
8. Sur une échelle de 0 à 10, recommanderais-tu Jarvis ? Pourquoi ?
9. Si Jarvis disparaissait demain, serais-tu très déçu, un peu déçu ou indifférent ?
10. Autorises-tu une citation de ton retour (anonyme ou nommée) ?

**Ce qu'on mesure** : taux d'installation réussie sans aide (cible : plus de 80 %) ; délai avant la première note ; notes par testeur et par semaine ; satisfaction de la transcription ; NPS ; part de « très déçus » (repère courant : plus de 40 %) ; bugs ouverts par gravité ; répartition des modes d'IA choisis. Aucune télémétrie n'est ajoutée à l'application : tout vient du formulaire et des entretiens, en cohérence avec la promesse de confidentialité.

**Critères de passage au lancement public** : aucun bug bloquant à l'installation sur les 3 systèmes, 80 % d'installations autonomes, au moins 5 citations autorisées, README et guide à jour.

## 5. Campagne de dons

Principe : Jarvis reste gratuit et open source ; le don finance le temps de développement (et les autres projets de l'auteur). Dépend de l'issue #69 (lien Stripe à prix libre, URL centralisée, `docs/funding.md`). **Cette section spécifie seulement le bandeau ; son implémentation fera l'objet d'un ticket de suivi**, à créer une fois #69 fusionnée.

### 5.1 Spécification du bandeau

- **Fréquence** : une fois tous les 6 mois au plus. Premier affichage au plus tôt 30 jours après la première utilisation ; jamais pendant une note en cours, un enregistrement ou la dictée ; sur l'accueil uniquement.
- **Condition** : affiché **uniquement si une URL de don est configurée** (la constante de #69 est non vide). Sinon, aucun bandeau.
- **Discret** : bandeau fin sur l'accueil, pas de fenêtre modale, pas de son, pas de culpabilisation.
- **Fermable** : bouton « Fermer ». Fermer repousse l'affichage de 6 mois. « Ne plus afficher » désactive définitivement.
- **Désactivable** : option dans Réglages > Général (« Rappel de soutien tous les 6 mois »), activée par défaut.
- **Don déjà fait** : lien « J'ai déjà donné » = désactivation définitive.
- **Stockage** : date du dernier affichage et indicateur d'opt-out dans la configuration locale existante ; aucune donnée envoyée, aucun suivi, aucun secret dans le dépôt.
- **i18n** : textes dans `public/i18n*.js`, 10 langues.
- **Tests** : logique de calendrier testable en unité (jamais affiché, fermé, opt-out, 6 mois écoulés, URL vide).
- **Accessibilité** : navigation clavier, contraste, `role="note"` (pas `alert`).

### 5.2 Textes proposés

| Langue | Texte |
|---|---|
| FR | **Jarvis est gratuit et le restera.** Open source et sans pub. Si tu en tires un vrai bénéfice, un don à prix libre aide à financer son développement (et mes autres projets libres). **[Soutenir Jarvis]** · [Plus tard] · [Ne plus afficher] |
| EN | **Jarvis is free and will stay free.** Open source, ad-free. If it saves you time, a pay-what-you-want donation helps fund its development (and my other open-source projects). **[Support Jarvis]** · [Later] · [Don't show again] |

Un déclencheur lié à l'usage (par exemple après 5 notes) est possible mais demande un compteur ; la version temporelle reste plus sobre.

### 5.3 Autres leviers

README (FR/EN), `.github/FUNDING.yml`, Réglages > À propos, notes de version, page d'accueil du site. Pas de rappel dans les e-mails ou partages envoyés (trop intrusif). Remerciement public des donateurs (avec accord) et bilan annuel (montants reçus, usage) dans `docs/funding.md`.

### 5.4 Mesure et garde-fous

Mesurer hors application : nombre de dons, montant moyen, étoiles GitHub, retours négatifs sur le bandeau (issues). Si les plaintes « intrusif » se répètent, allonger l'intervalle. Vérifier le cadre légal et fiscal des dons selon le statut de l'auteur (particulier, micro-entreprise, association).

## 6. Calendrier de lancement

| Semaine | Actions | Critère |
|---|---|---|
| **S-4** | Prérequis : #69 (don), page d'accueil, README et guide à jour, GIF de démo, installateurs testés sur les 3 systèmes, fiche AlternativeTo en brouillon | Kit média prêt |
| **S-3** | Bêta vague 1 (8 à 10 testeurs), corrections | Bugs bloquants à zéro |
| **S-2** | Bêta vague 2 (macOS, Linux, non francophones), collecte de citations | 5 citations autorisées |
| **S-1** | Version candidate, notes de version, relecture des règles de chaque canal, planification Product Hunt | Go / no-go |
| **S0, mardi** | Lancement : Product Hunt, Show HN, LinkedIn, X/Mastodon/Bluesky, AlternativeTo | Présence toute la journée |
| **S0, jeudi** | Reddit, là où c'est autorisé (megathread r/selfhosted, etc.) | Un sous-reddit à la fois, texte adapté |
| **S+1** | Canaux FR (Journal du Hacker, LinuxFr, forums, newsletters), 2e post LinkedIn (cas du coach) | Premiers retours traités |
| **S+2** | Article technique (Dev.to), démos auprès de 3 associations | Retours priorisés |
| **S+3** | Version de corrections, remerciements aux testeurs, 3e post LinkedIn (vie privée et mode local) | Version 1.x stable |
| **S+4** | Bilan (étoiles, téléchargements, installations réussies, NPS) ; ticket du bandeau de dons si pas déjà fait | Décision sur la suite |
| **Ensuite** | Tous les 6 mois : rappel de don dans l'app et post « quoi de neuf » | Cycle régulier |

**Indicateurs** : téléchargements des releases GitHub, étoiles, issues ouvertes par des inconnus, rétention à 2 semaines (par sondage, sans télémétrie), dons.

## 7. Risques

| Risque | Parade |
|---|---|
| Post supprimé, auto-promotion mal vue | Lire les règles, un seul post par communauté, compte actif, transparence sur l'IA |
| Critique sur la vie privée (audio vers Google par défaut) | Le dire en tête, mettre en avant le mode local |
| Consentement et enregistrement | Rappeler le cadre légal dans chaque message de lancement |
| Avertissements SmartScreen / Gatekeeper | Les annoncer avec la procédure ; avancer sur la signature de code |
| Pic de support pour un projet solo | Docs à jour, modèles d'issues, créneaux de réponse fixes |
| Bandeau de don perçu comme agressif | Spécification sobre (5.1), opt-out, suivi des retours |

## 8. Sources (consultées le 2026-12-04)

- Show HN : https://news.ycombinator.com/showhn.html
- r/opensource, nouvelles règles : https://helpnetsecurity.com/2026/10/26/reddit-r-opensource-ai-ban et https://www.linux-magazine.com/Online/News/r-opensource-Bans-AI-Assisted-and-AI-Related-Projects
- Règle Reddit 90/10 (source secondaire) : https://gleam.io/faq/marketing-and-growth-strategies/promotion/reddit-90-10-rule-explained
- Product Hunt, guide officiel : https://www.producthunt.com/launch/preparing-for-launch
- **Non vérifié** : règles actuelles de r/selfhosted, r/productivity et des autres sous-reddits (Reddit inaccessible depuis cet environnement), règles des communautés françaises. À contrôler avant publication.
