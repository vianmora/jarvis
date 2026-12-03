<div align="center">

<img src="docs/screenshots/sphere.png" alt="Jarvis attend que tu lui parles" width="260">

# Jarvis

**Un assistant vocal gratuit pour ton ordinateur.**
Maintiens deux touches, parle, relâche : Jarvis te répond à voix haute.

<a href="https://github.com/vianmora/jarvis/releases/latest/download/Jarvis-Setup.exe"><img src="https://img.shields.io/badge/%E2%AC%87%20Windows-6c3fe8?style=for-the-badge" alt="Télécharger pour Windows" height="44"></a>&nbsp;<a href="https://github.com/vianmora/jarvis/archive/refs/heads/main.zip"><img src="https://img.shields.io/badge/%E2%AC%87%20macOS-6c3fe8?style=for-the-badge" alt="Télécharger pour macOS" height="44"></a>&nbsp;<a href="https://github.com/vianmora/jarvis/archive/refs/heads/main.zip"><img src="https://img.shields.io/badge/%E2%AC%87%20Linux-6c3fe8?style=for-the-badge" alt="Télécharger pour Linux" height="44"></a>

Windows 10 ou 11, macOS, Linux ([étapes d'installation](#sur-macos-ou-linux)) · gratuit · tes données restent sur ton ordinateur

[Read in English](README.md)

</div>

> Jarvis parle **10 langues** : français, anglais, espagnol, portugais, russe, chinois mandarin, japonais, hindi, bengali et arabe (écrans de droite à gauche).
> Choisis-la dans Réglages > Général. Ses écrans, sa voix, ses réponses et tes notes de réunion suivent.

## Parle-lui comme à quelqu'un

Maintiens **Ctrl + Windows**, pose ta question, relâche. Jarvis répond à voix haute, et par écrit.
Demande-lui ta journée, une explication, un rappel, ou réfléchis à voix haute avec lui.

![Une discussion avec Jarvis sur les rendez-vous du jour](docs/screenshots/dialog.png)

- **Mains libres** : appuie deux fois sur Windows en gardant Ctrl, et Jarvis écoute en continu.
- **Dicte partout** : maintiens Ctrl + Windows dans une autre appli (un e-mail, Notion, Word…) et tes mots s'écrivent là.
- **« Qu'est-ce que tu vois ? »** : Jarvis regarde la fenêtre que tu utilisais et te l'explique.
- **Il se souvient** : confie-lui quelque chose d'important, il le garde en tête pour la suite.

## Fini les notes de réunion à la main

Lance une note quand ta visio commence. Jarvis enregistre ta voix et celle des autres sur deux pistes,
écrit qui a dit quoi pendant la réunion, et transforme tes notes rapides en compte rendu propre à la fin.

![Notes améliorées : tes notes complétées par la transcription](docs/screenshots/note.png)

<table>
<tr>
<td width="50%"><img src="docs/screenshots/notes-home.png" alt="Réunions à venir et notes passées"><br><b>Toutes tes réunions au même endroit</b> : les prochaines (depuis ton agenda) et les passées, avec leurs notes.</td>
<td width="50%"><img src="docs/screenshots/transcript.png" alt="Transcription en direct d'une réunion"><br><b>Une transcription en direct</b>, où tu peux chercher, copier ou poser des questions.</td>
</tr>
</table>

Tu peux envoyer le compte rendu dans Notion en un clic. Pense à prévenir les participants que tu enregistres.

## Sache ce qui t'attend

Relie ton agenda Google une fois. Jarvis affiche tes deux prochaines semaines, te prévient quand un rendez-vous commence,
et répond à « qu'est-ce que j'ai demain ? ».

![Le panneau Agenda avec les prochains rendez-vous](docs/screenshots/agenda.png)

## Reste concentré

Dis sur quoi tu veux travailler et combien de temps. Jarvis découpe la tâche en petites étapes, affiche un chrono dans un coin de l'écran,
et te ramène gentiment à ta tâche si YouTube ou les réseaux sociaux passent devant.

![Mode focus : choisir une tâche et une durée](docs/screenshots/focus.png)

## Démarrer en trois étapes

1. **Installe ce dont Jarvis a besoin** : [Google Chrome](https://www.google.com/chrome/) et [Node.js](https://nodejs.org) (bouton « LTS »). Les deux sont gratuits.
2. **[Télécharge Jarvis](https://github.com/vianmora/jarvis/releases/latest/download/Jarvis-Setup.exe)** et ouvre le fichier.
   Windows peut dire qu'il a protégé ton PC, parce que Jarvis n'est pas signé par une grande entreprise : clique sur **Informations complémentaires**, puis **Exécuter quand même**.
3. **Ouvre Jarvis** depuis ton Bureau. Il te demande une clé gratuite : obtiens-la en une minute sur [aistudio.google.com/apikey](https://aistudio.google.com/apikey) avec ton compte Google, puis colle-la.

C'est tout. Jarvis démarre maintenant avec Windows et attend discrètement près de l'horloge.
Tout ce que Jarvis sait faire, pas à pas, est dans le [guide d'utilisation](docs/user-guide-fr.md).

## Sur macOS ou Linux

Jarvis marche aussi sur Mac ou sur un PC Linux, sans les extras Windows pour l'instant (voir plus bas).

1. **Installe** [Google Chrome](https://www.google.com/chrome/) et [Node.js](https://nodejs.org) 18 ou plus récent.
2. **[Télécharge Jarvis](https://github.com/vianmora/jarvis/archive/refs/heads/main.zip)**, dézippe-le, ouvre un terminal dans le dossier et tape :
   ```sh
   sh install.sh
   ```
3. **Ouvre Jarvis** depuis le Launchpad / Spotlight (Mac) ou le menu des applications (Linux), puis colle ta clé gratuite.

Ajoute `--autostart` pour que Jarvis démarre discrètement à l'ouverture de ta session ; `sh install.sh --uninstall` le désinstalle (tes notes sont gardées).
Parle en cliquant sur la sphère ou en disant « Jarvis ». Notes, agenda, mode focus, synthèses et discussion marchent.
Pas encore là : le raccourci **Ctrl + Windows**, la dictée dans les autres applis, l'enregistrement des réunions et le partage d'écran,
qui passent par le lanceur Windows. Pour activer ou couper le mode mains libres depuis n'importe où,
donne à un raccourci clavier de ton système la commande `~/.local/bin/jarvis --toggle`. Détails dans le [guide d'utilisation](docs/user-guide-fr.md#macos-et-linux).

## Questions

**C'est vraiment gratuit ?**
Oui. Jarvis utilise la reconnaissance vocale de Chrome et une clé Gemini gratuite de Google. La clé gratuite a des limites par jour ; quand l'une est atteinte, Jarvis essaie un autre modèle gratuit.

**Je peux utiliser une autre IA ?**
Oui, dans les réglages : OpenAI, Claude, Mistral, OpenRouter, ou une IA qui tourne sur ton PC avec Ollama.

![Choisir l'IA dans les réglages](docs/screenshots/settings.png)

**Où vont mes données ?**
Tes conversations, tes notes et tes clés sont enregistrées sur ton PC uniquement. Ce que tu demandes est envoyé à l'IA choisie pour obtenir la réponse,
et la reconnaissance vocale de Chrome passe par Google. Avec une clé Gemini gratuite, Google peut utiliser tes demandes pour améliorer ses produits :
évite d'y confier des informations très sensibles.

**Faut-il savoir coder ?**
Non. Si tu es curieux de savoir comment Jarvis fonctionne, ou si tu veux aider, lis [CONTRIBUTING.md](CONTRIBUTING.md) (en anglais).

**Quelque chose ne marche pas ?**
[Ouvre une issue](https://github.com/vianmora/jarvis/issues/new/choose) et décris ce qui s'est passé.

## Licence

Libre et gratuit, sous [licence MIT](LICENSE). Icônes : [Lucide](https://lucide.dev) (licence ISC).
