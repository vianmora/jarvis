# Bourses et financements pour autofinancer Jarvis

Recensement des fonds et programmes de soutien à l'open source utilisables par Jarvis (licence MIT, application de bureau, mainteneur individuel basé en France). Répond à l'issue #71.

**Date de vérification : 4 décembre 2026.** Les sources sont des pages officielles lorsque c'était possible. Les montants et dates peuvent changer : toujours revérifier la page officielle avant de candidater.

Légende de fiabilité : **[V]** lu sur la page officielle le 2026-12-04 ; **[T]** information de seconde main (agrégateur, presse, moteur de recherche), non confirmée sur la page officielle ; **[?]** inconnu ou contradictoire, à vérifier.

## Points d'attention propres à Jarvis

- **Jarvis est un produit d'IA générative** (résumés et chat via Gemini, Mistral, Claude, Ollama...). Plusieurs fonds européens excluent ou limitent l'IA générative (voir NLnet Restack). Il faut cadrer les candidatures sur les briques **non génératives et locales** : capture audio, transcription locale, confidentialité, packaging, signature des installateurs, accessibilité.
- **Mainteneur individuel en France** : les fonds allemands (Prototype Fund) exigent la résidence fiscale en Allemagne ; les fonds publics français ciblent surtout des entreprises ou des associations. Les fonds privés/européens ouverts aux individus sont les plus réalistes.
- **Traction** : plusieurs fonds demandent un projet « établi » (utilisateurs, étoiles, releases régulières). Les chiffres d'adoption de Jarvis ne sont pas dans ce dépôt : les relever (téléchargements des releases, étoiles, issues, contributeurs) avant toute candidature.
- **Traitement fiscal en France** (bourse versée à une personne physique, micro-entreprise, TVA, déclaration) : **[?]** non étudié ici, à faire valider par un comptable avant de signer un contrat.

## Tableau comparatif

| Programme | Éligibilité (individu / France) | Montant | Calendrier (au 2026-12-04) | Effort | Pertinence pour Jarvis | Source |
|---|---|---|---|---|---|---|
| **NLnet Restack** (Open Internet Stack, successeur de NGI Zero) | Individus acceptés, pas besoin de société ; dimension européenne requise (au moins 60 % des fonds à des personnes de pays éligibles Horizon Europe : la France l'est) **[V]**. **IA générative hors périmètre** sauf projets de plus d'1 million d'utilisateurs actifs **[V]** | 5 000 à 50 000 € par projet, extensible si fort potentiel **[V]** ; 7 M€ au total d'ici 2030 **[V]** | 2e appel ouvert, **échéance 3 janvier 2027 à 12h CET** **[V]** ; décision en 3 à 5 mois après l'échéance **[V]** ; paiement par jalons, pas d'avance **[V]** | Faible (formulaire léger, jalons) | **Moyenne et risquée** : candidature recevable uniquement si on la cadre sur des briques non génératives (capture audio locale, confidentialité, builds reproductibles, accessibilité). Un dossier centré « résumés par IA » serait hors périmètre | [nlnet.nl/restack](https://nlnet.nl/restack/), [éligibilité](https://nlnet.nl/restack/eligibility/), [FAQ](https://nlnet.nl/restack/faq/) |
| **NLnet NGI Zero Commons Fund** | Idem | 5 000 à 50 000 € | **Terminé** : dernier appel clos le 1er juin 2026 **[T]** ; NGI Taler / Fediversity clos le 1er août 2026 **[T]**. Remplacé par Restack | n/a | n/a | [nlnet.nl/commonsfund](https://www.nlnet.nl/commonsfund) |
| **GitHub Secure Open Source Fund** | Mainteneur de 18 ans ou plus, région supportée par GitHub Sponsors (la France l'est), équipe de 2 maximum, licence open source claire, « traction et adoption » démontrées, gouvernance claire **[V]** | **10 000 $** par projet, versés en tranches 6 000 / 2 000 / 2 000 $ (programme, +6 mois, +12 mois) **[V]** ; crédits et formation en plus **[T]** | Candidatures **au fil de l'eau**, pas de date de prochaine cohorte publiée **[V]** ; 3 semaines de programme, environ 15 h puis 2 suivis de 2,5 h, réunions en heure du Pacifique **[V]** | Moyen : formulaire, entretien vidéo, jalons de sécurité | **Bonne** si on dispose d'une traction crédible : Jarvis manipule du son, des clés API et des notes privées, donc le volet sécurité est légitime (SignPath pour la signature Windows, politique de sécurité à documenter) | [page du fonds](https://github.com/open-source/github-secure-open-source-fund) |
| **FLOSS/fund (Zerodha)** | Individus, groupes, organisations ; compte bancaire et documents fiscaux de sa juridiction ; **projets établis et très utilisés uniquement, les projets très récents ou peu utilisés ne sont pas considérés pour l'instant** **[V]** | 10 000 $ minimum, puis par paliers de 25 000 $, jusqu'à 100 000 $ par an **[V]** | Comité d'investissement **à la fin de chaque trimestre** ; paperasse jusqu'à 4 semaines **[V]** ; dernière actualité publiée sur le site : 18 octobre 2025 **[V]** (statut 2026 non confirmé) | Faible : fichier `funding.json` publié et soumis | **Faible à court terme** (adoption probablement insuffisante), **bonne option plus tard** ; préparer le `funding.json` dès maintenant ne coûte rien | [floss.fund](https://floss.fund), [FAQ](https://floss.fund/faq) |
| **Prototype Fund** (Allemagne) | Développeurs individuels ou équipes de 4 maximum, **résidents allemands, indépendants et imposés en Allemagne** ; équipes via une GbR allemande (un tiers des membres peut résider ailleurs) ; dossier formel en allemand ; **le « vibe coding » est interdit** **[V]** | Jusqu'à 47 500 € (individu, 6 mois) ou 79 167 € (10 mois) ; équipes jusqu'à 95 000 € / 158 000 € **[V]** ; taux plafonné à 50 €/h **[V]** | Candidatures du **1er octobre au 30 novembre** pour un financement démarrant le 1er juin suivant **[V]** ; la fenêtre 2026 vient de se fermer, **prochaine : octobre-novembre 2027** (déduit du calendrier annuel) | Élevé | **Non éligible tant que le mainteneur n'est pas résident fiscal allemand**. Ne pas candidater en l'état | [FAQ](https://www.prototypefund.de/en/faq) |
| **Sovereign Tech Fund** (Sovereign Tech Agency, Allemagne) | Projets d'infrastructure numérique de base, **établis**, avec des dépendances open source nommables ; coûts estimés **supérieurs à 50 000 €** ; signature d'un contrat de droit allemand **[V]** | Minimum de 50 000 € de coûts ; plafond non publié **[V]** | Plateforme ouverte, processus d'environ 6 mois **[V]** | Élevé (manifestation d'intérêt, proposition, entretien) | **Faible** : Jarvis n'est pas une brique d'infrastructure dont dépendent d'autres logiciels | [sovereign.tech/programs/fund](https://sovereign.tech/programs/fund) |
| **Sovereign Tech Fellowship** | Freelances de n'importe quel pays ; mainteneur de 3 projets FOSS ou plus (dont 1 en tant que mainteneur), community manager ou rédacteur technique ; bon anglais **[V]** | Taux horaire négocié, 3 à 12 mois, 6 à 32 h par semaine **[V]** | **Clos** : échéance 6 avril 2026 **[V]** ; prochain tour **[?]** | Moyen | **Faible** : finance du travail sur des projets d'infrastructure, pas sur Jarvis lui-même. À surveiller comme source de revenu si le profil colle | [sovereign.tech/programs/fellowship](https://sovereign.tech/programs/fellowship) |
| **Mozilla Foundation** (appel « IA ouverte construite autour des communautés ») | **[?]** non lu sur la page officielle ; la presse indique 7 projets jusqu'à 500 000 $ chacun | Jusqu'à 500 000 $ par projet **[T]** | **Clos** le 20 novembre 2026 **[T]** | Élevé | Faible à moyenne : orientation « communautés / démocratie », pas outil de productivité individuel. Surveiller les prochains appels | [communiqué](https://www.mozillafoundation.org/fr/meet-mozilla/press-center/mozilla-foundation-opens-funding-call-for-ai-built-around-communities/), [Incubator](https://www.mozillafoundation.org/en/what-we-do/grantmaking/incubator/) |
| **Open Technology Fund, FOSS Sustainability Fund** | Maintenance à long terme de projets open source établis qui sous-tendent l'internet ouvert, ou outils anti-censure à grande échelle **[V]** | **[?]** | Candidature en ligne, calendrier **[?]** | Moyen | **Très faible** : Jarvis n'est ni infrastructure d'internet ouvert ni outil anti-censure | [opentech.fund/funds](https://www.opentech.fund/funds/) |
| **FUTO Grants** | **[?]** « Legendary grants » réservés aux projets et organisations établis **[T]** | Plus de 5 M$ distribués au total **[T]**, montants par projet **[?]** | **[?]** | **[?]** | Faible à moyenne : FUTO finance la reprise de pouvoir sur la tech centralisée et le traitement local de la voix ; à contacter en second temps | [futo.org/grants](https://www.futo.org/grants) |
| **Code Lutin, Rétribution Copie Publique** (France) | Projets ou organisations, logiciel libre, sans restriction géographique mentionnée **[V]** | **[?]** non publié | Édition 2026 **close le 17 mai 2026** **[V]** ; reconduction 2027 **[?]** | Très faible (formulaire Framaforms) | **Moyenne** : à surveiller au printemps 2027, vote à main levée des salariés de Code Lutin | [LinuxFr](https://linuxfr.org/news/code-lutin-x-retribution-copie-publique-2026) |
| **« En commun la tech libre » (Share it, Fondation Free)** | **Organisations uniquement**, au moins 2 salariés permanents, action en France **[V]** | Accompagnement gratuit (expertise), pas de financement **[V]** | Saison 2 : 15 octobre au 16 novembre 2026 **[V]** | n/a | **Non éligible** (individu) | [Carenews](https://www.carenews.com/appels-a-projet/en-commun-la-tech-libre-saison-2-share-it-et-fondation-free) |
| **ADEME, Mobiliser les communs pour la transition écologique** | Porteurs de communs numériques à visée écologique ; deux pages de l'ADEME se contredisent (ouvert / clos) **[T]** | **[?]** | **[?]** | Élevé | **Faible** : pas de lien avec la transition écologique | [ADEME](https://agirpourlatransition.ademe.fr/collectivites/aides-financieres/catalogue/aap/mobiliser-les-communs-pour-la-transition-ecologique-4-edition) |
| **Bpifrance, Bourse French Tech** | Porteurs de projets innovants, personnes physiques ou dirigeants d'une entreprise de moins d'un an, selon une source tierce **[T]** ; suppose en pratique une structure et un projet à croissance (modèle de revenus) | Plafond 30 000 € ou 50 000 € selon les sources **[T]** (contradiction), jusqu'à 70 % des dépenses **[T]** ; version Émergence jusqu'à 90 000 € pour la deeptech **[T]** | Instruction de 2 à 4 mois **[T]** ; guichet régional **[?]** | Élevé (business plan, société) | **Incertaine** : logique de subvention d'amorçage pour startup, peu compatible avec un projet MIT gratuit sans modèle commercial. À explorer seulement si un volet commercial (version pro, support) est envisagé | [Bpifrance](https://www.bpifrance.fr/catalogue-offres/bourse-french-tech) (page non lue), [guide tiers](https://subventions.fr/insights/bourse-french-tech-guide/) |

## Financement récurrent (en complément des bourses)

| Option | Détails | Source |
|---|---|---|
| **GitHub Sponsors** | La France est une région supportée ; sponsoring depuis un compte personnel sans frais, jusqu'à 6 % de frais sur les comptes d'organisation **[V]**. Prérequis : déposer un `.github/FUNDING.yml` (absent du dépôt aujourd'hui) | [docs GitHub](https://docs.github.com/en/sponsors/getting-started-with-github-sponsors/about-github-sponsors) |
| **Hébergeur fiscal (Open Source Europe, ex-Open Collective Europe)** | Association belge ; frais annoncés de 8 % (+ frais Stripe/PayPal) sur les contributions en ligne et 10 % sur les virements, dons déductibles et subventions **[T]**. Utile pour recevoir des subventions et des dons d'entreprises sans société, avec factures et transparence. Mission statutaire à vérifier avant d'y candidater | [opencollective.com/europe/apply](https://opencollective.com/europe/apply) |
| **Mécénat et sponsoring d'entreprises** | Pas de source vérifiée ici ; à tester via GitHub Sponsors / Open Collective une fois la traction établie | n/a |

## Recommandations : top 5

Ordre de priorité, du plus immédiat au plus long terme.

### 1. Mettre en place la base de dons (cette semaine, 0 euro, 2 à 3 h)

Action : créer `.github/FUNDING.yml`, activer GitHub Sponsors, ajouter une section « Soutenir le projet » dans les README (EN et FR), ouvrir un compte chez un hébergeur fiscal si l'on veut recevoir des subventions sans créer de structure. C'est aussi un prérequis implicite pour FLOSS/fund et pour la crédibilité des autres dossiers.

### 2. NLnet Restack, échéance 3 janvier 2027 (candidature légère, à tenter avec un cadrage non génératif)

Pourquoi : seul programme **ouvert**, accessible à un individu français, avec un dépôt rapide (le FAQ annonce un appel tous les deux mois, ce qui permet de réitérer après un refus, même si la page ne liste que celui du 3 janvier 2027).

Risque principal : l'**IA générative est hors périmètre** (sauf au-delà d'un million d'utilisateurs actifs). Ne pas présenter « un assistant IA ». Cadrer plutôt sur des jalons précis et vérifiables, par exemple :

- capture locale audio (micro et son système) multiplateforme, sans bot, et son durcissement ;
- transcription et dictée 100 % locales (mode « Privé, sur votre ordinateur »), packaging reproductible Windows / macOS / Linux ;
- sécurité : audit de la gestion des clés API et du stockage des notes, chaîne de signature (SignPath), builds reproductibles ;
- accessibilité et i18n (10 langues) ;
- documentation d'une architecture « local-first » réutilisable.

Contenu du dossier : problème et public, état actuel (version, plateformes, licence MIT), lien avec « Open Internet Stack / local-first / autonomie numérique », 4 à 6 jalons avec livrables et montant par jalon, comparaison à l'existant (bots de réunion propriétaires), plan de maintenance. Budget indicatif à construire sur 5 000 à 25 000 € : nombre d'heures par jalon × taux horaire que vous justifiez (le taux n'est pas imposé, mais NLnet attend des coûts raisonnables). Si NLnet juge le dossier hors périmètre, ne pas insister : passer au point 3.

Vérifier avant dépôt : le guide du candidat (la page `/restack/guide/` renvoyait 404 lors de ma vérification, utiliser le lien depuis la page principale) et le fait que les briques proposées ne relèvent pas de « GenAI ».

### 3. GitHub Secure Open Source Fund (au fil de l'eau)

Pourquoi : 10 000 $ garantis par projet accepté, formation sécurité, mentors, candidature acceptée en continu. Plus accessible que les fonds européens pour un mainteneur seul.

À préparer :

- une **politique de sécurité** (`SECURITY.md`, contact de signalement) ;
- activer Dependabot, code scanning, secret scanning, et documenter les résultats ;
- un **modèle de menaces** court : données traitées (audio, transcriptions, clés), où elles vont (déjà documenté dans le README, section « Where your data goes ») ;
- des **preuves de traction** : téléchargements par release, étoiles, issues, utilisateurs connus ;
- une **gouvernance** minimale (`CONTRIBUTING.md` existe ; ajouter licence, code de conduite, processus de release) ;
- jalons de sécurité réalistes pour les 3 semaines et les suivis à 6 et 12 mois ;
- disponibilité sur les créneaux horaires du Pacifique (fuseau décalé depuis la France).

Incertitude : « traction et adoption démontrées » n'est pas chiffré ; la page ne donne pas de seuil. Un refus est possible si le projet est jugé trop jeune.

### 4. FLOSS/fund : préparer le dossier, candidater quand la traction est là

Le fonds privilégie des projets existants, largement utilisés. Préparer dès maintenant un `funding.json` (voir [fundingjson.org](https://fundingjson.org)) avec un budget annuel crédible (10 000 $ minimum ; au-delà, paliers de 25 000 $), l'inclure dans le dépôt, et le soumettre après le premier gros palier d'adoption. Le comité statue chaque fin de trimestre. Particularité : le versement implique des formalités fiscales qui varient selon la juridiction (demander ce que cela implique pour un résident français).

### 5. Veille et pistes opportunistes

- **Code Lutin, Rétribution Copie Publique** : surveiller le printemps 2027 (l'édition 2026 s'est close le 17 mai).
- **Prototype Fund** : uniquement en cas de déménagement ou de partenariat avec un développeur résident allemand ; calendrier suivant octobre-novembre 2027.
- **Sovereign Tech Fellowship** : revenu possible en tant que freelance si le profil correspond (mainteneur de plusieurs projets FOSS), pas un financement de Jarvis.
- **Bpifrance** : ne creuser que si un modèle économique (version pro, support) est décidé, après consultation de Bpifrance ou d'un conseiller régional.
- **Mozilla, FUTO** : suivre leurs appels ; non prioritaires.

## Prochaines étapes concrètes

1. Créer `FUNDING.yml`, activer GitHub Sponsors, ajouter la section « Soutenir » (semaine 1).
2. Relever les chiffres de traction et les consigner (téléchargements, étoiles, contributeurs).
3. Rédiger et déposer la candidature Restack avant le **3 janvier 2027 midi CET**, cadrée hors IA générative (décision go / no-go après lecture du guide du candidat).
4. Ajouter `SECURITY.md`, activer les outils de sécurité GitHub, puis déposer la candidature GitHub Secure Open Source Fund.
5. Préparer `funding.json` pour FLOSS/fund et reporter la candidature à un palier de traction.
6. Faire valider par un comptable le régime fiscal des bourses (micro-entreprise ou autre) avant toute signature.
7. Revoir ce document tous les trimestres (dates et montants évoluent vite).

## Limites de cette recherche

- Plusieurs informations proviennent de moteurs de recherche et d'agrégateurs ; elles sont marquées **[T]**.
- La page Mozilla et la page officielle Bpifrance n'ont pas pu être lues directement.
- Les traitements fiscaux français et les chiffres d'adoption de Jarvis n'ont pas été vérifiés.
- Aucun montant ou calendrier n'a été extrapolé, sauf la mention « prochaine fenêtre du Prototype Fund en octobre-novembre 2027 », déduite d'un cycle annuel clairement documenté.
