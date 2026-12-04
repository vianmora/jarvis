// "Le saviez-vous ?" banner: one short tip each time Jarvis opens, to discover features little by little.
// Tips are written in French like the rest of the page: i18n.js (and the i18n-<code>.js packs) translate them.
// Not shown during the guided first launch (welcome.js) or a tutorial, and it can be turned off in Settings > General.
(function () {
  const TIPS = [
  "Maintiens Ctrl + Windows, parle, puis relâche : Jarvis te répond.",
  "Dans une autre appli (Notion, mail…), maintiens Ctrl + Windows : ta phrase s'écrit là où est ton curseur.",
  "Maintiens Ctrl et appuie deux fois sur Windows pour dicter en continu ; un simple Ctrl + Windows l'arrête.",
  "Dis « nouvelle session » pour repartir d'une conversation vierge.",
  "Clique sur la sphère pendant que Jarvis parle pour l'interrompre.",
  "Le bouton ☰ en haut à gauche te rend tes anciennes conversations : reprends-les ou supprime-les.",
  "Dis « fais plus court » ou « développe » pour changer la longueur de la réponse.",
  "Le bouton curseurs sous la barre de texte règle la longueur des réponses et le modèle d'IA.",
  "Le bouton pause de la barre de texte arrête Jarvis quand il parle ou réfléchit.",
  "Dans Réglages > Voix, coche « Appeler Jarvis par son nom » pour lui parler sans rien toucher : « Jarvis, … ».",
  "Quand tu fermes la fenêtre, une petite sphère reste en bas à droite : clique dessus pour rouvrir Jarvis, glisse-la pour la déplacer.",
  "Demande « qu'est-ce que tu vois ? » : Jarvis regarde la dernière fenêtre que tu utilisais et te répond.",
  "Dis « Rappelle-moi dans 20 minutes d'appeler Paul » : Jarvis te le dit à voix haute à l'heure dite.",
  "Dis « Lance un minuteur de 10 minutes » ou « Lance un Pomodoro » : le temps restant s'affiche en haut à droite.",
  "Jarvis sait calculer : « Combien font 18 % de 2 450 ? » ou « 5 miles en kilomètres ? ».",
  "Dis « Jarvis, note que je dois rappeler le garage » : la ligne s'ajoute à ta note ouverte, ou à « Notes rapides ».",
  "Jarvis retient ce que tu lui confies d'important ; dis « oublie que… » ou efface un souvenir dans les Réglages.",
  "Dans Réglages > Ton profil, dis qui tu es : Jarvis adaptera ses réponses.",
  "Le mode Notes (bascule Dialogue / Notes en haut) sert à prendre des notes de réunion.",
  "« + Nouvelle note » ouvre une note et lance l'enregistrement : ton micro et le son de ton PC sont enregistrés à part.",
  "Pense à prévenir les participants avant d'enregistrer une réunion.",
  "Dans Notes, tes rendez-vous du jour ont un bouton « Démarrer » : il ouvre la note et lance l'enregistrement.",
  "« Préparer » ouvre la note d'un rendez-vous sans enregistrer : idéal pour écrire ton ordre du jour à l'avance.",
  "Tes notes se mettent en forme en direct : « # » pour un titre, « - » pour une liste, « > » pour une citation.",
  "Tab et Maj + Tab décalent un point de liste ; tout est enregistré automatiquement.",
  "La transcription apparaît environ une minute après les paroles, avec « Moi » et les autres séparés.",
  "Avec Gemini, la transcription distingue chaque voix : « Interlocuteur 1 », « Interlocuteur 2 »…",
  "Dans le panneau de transcription, la recherche ignore les accents et Entrée passe au résultat suivant.",
  "« Améliorer mes notes » complète tes notes avec la transcription une fois la réunion terminée.",
  "« Mes notes / Améliorées » bascule entre tes notes et la version améliorée : ce qui vient de la transcription est en gris.",
  "Survole le bouton « Améliorer mes notes » vers la droite pour changer de modèle de synthèse ou le modifier.",
  "Réglages > Modèles de synthèse te permet de modifier les modèles de Jarvis ou de créer les tiens.",
  "Dans une note, « Pose une question sur cette réunion… » interroge l'IA à partir de tes notes et de la transcription.",
  "En mode Dialogue, demande « qu'est-ce qu'on a décidé à ma dernière réunion avec… ? » : Jarvis connaît tes notes.",
  "L'icône « copier » d'une note garde la mise en forme : colle-la directement dans Notion.",
  "« Envoyer vers » publie tes notes dans Notion, Slack, Teams, Discord, Google Chat, par e-mail ou vers un webhook.",
  "« Tâches Notion » relit ta réunion et propose les actions à faire : décoche ou corrige avant de créer les tâches.",
  "Relie ton agenda Google (adresse secrète iCal) dans les Réglages pour retrouver tes rendez-vous dans Jarvis.",
  "Demande « qu'est-ce que j'ai demain ? » : Jarvis connaît tes rendez-vous des 7 prochains jours.",
  "Quand un rendez-vous commence, un bandeau te propose de prendre des notes ou de rejoindre la visio.",
  "Le mode focus (bouton cible) découpe ta tâche en 3 à 5 étapes et garde un chrono au-dessus de tes fenêtres.",
  "En mode focus, Jarvis te rappelle ta tâche quand un site qui distrait (YouTube, Instagram…) passe devant.",
  "Réglages > Connecteurs et outils > Outils : branche Slack, Teams, un webhook, Brevo… pour que Jarvis agisse pour toi.",
  "Jarvis ne fait jamais partir une action tout seul : rien n'est envoyé avant que tu cliques « Confirmer ».",
  "Dans Réglages > Intelligence artificielle, le mode « Confidentiel, sur ton ordinateur » garde ta voix et tes réunions chez toi.",
  "Le cadre « Où vont tes données » te dit, pour chaque usage, où part ce que tu dis.",
  "Jarvis parle dix langues : change-la dans Réglages > Général, l'interface, la voix et les réponses suivent.",
  "Réglages > Mon ordinateur montre la mémoire, le processeur et l'espace libre : utile pour le mode local.",
  "Tu peux choisir le dossier où sont rangées tes notes dans Réglages > Général > Dossier de tes notes.",
  "Bandeau orange « La transcription est bloquée » ? Corrige la cause puis clique « Réessayer les morceaux en échec ».",
  "Jarvis te prévient quand une nouvelle version sort : « Voir les nouveautés » montre ce qui a changé.",
  "Tu peux revoir le guide de démarrage à tout moment dans Réglages > Général.",
  ];
  const $ = (id) => document.getElementById(id);
  const box = $("tip-banner");
  if (!box) return;
  const OFF_KEY = "jarvis.tips";           // "0" = tips turned off
  const SEEN_KEY = "jarvis.tipsSeen";      // indexes of the tips shown lately, oldest first
  const on = () => localStorage.getItem(OFF_KEY) !== "0";
  const busy = () => {
    const h = document.documentElement.classList;
    return h.contains("welcoming") || h.contains("tutorial") || localStorage.getItem("jarvis.welcome") !== "done";
  };

  function seen() {
    try { const a = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); return Array.isArray(a) ? a.filter((n) => Number.isInteger(n) && n >= 0 && n < TIPS.length) : []; } catch (_) { return []; }
  }
  // random tip, never one of the last ones shown (the memory covers two thirds of the list)
  function pick() {
    const recent = seen();
    const fresh = TIPS.map((_, i) => i).filter((i) => !recent.includes(i));
    const i = fresh[Math.floor(Math.random() * fresh.length)];
    localStorage.setItem(SEEN_KEY, JSON.stringify([...recent, i].slice(-Math.floor(TIPS.length * 2 / 3))));
    return i;
  }
  function hide() { box.hidden = true; }
  function show() {
    if (!on() || busy() || !TIPS.length) return;
    $("tip-text").textContent = TIPS[pick()];
    box.hidden = false;
  }

  $("tip-x").addEventListener("click", hide);
  $("tip-off").addEventListener("click", () => {
    localStorage.setItem(OFF_KEY, "0");
    if ($("tips-check")) $("tips-check").checked = false;
    hide();
  });
  const check = $("tips-check");
  if (check) {
    check.checked = on();
    check.addEventListener("change", () => {
      if (check.checked) localStorage.removeItem(OFF_KEY); else { localStorage.setItem(OFF_KEY, "0"); hide(); }
    });
  }
  // the welcome guide decides asynchronously (it asks the server first): wait for it before showing anything
  setTimeout(show, 2500);
})();
