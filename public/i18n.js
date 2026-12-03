// The page is written in French; in any other language each interface string is swapped for its translation as it appears.
// English lives in this file; the other languages live in public/i18n-<code>.js, loaded only when chosen.
// A string missing from a language falls back to English. The user's own content (notes, transcript, chat, Notion lists) is never touched.
var LANGS = {
  fr: { name: "Français", locale: "fr-FR" },
  en: { name: "English", locale: "en-GB" },
  es: { name: "Español", locale: "es-ES" },
  pt: { name: "Português", locale: "pt-BR" },
  ru: { name: "Русский", locale: "ru-RU" },
  zh: { name: "中文（简体）", locale: "zh-CN" },
  ja: { name: "日本語", locale: "ja-JP" },
  hi: { name: "हिन्दी", locale: "hi-IN" },
  bn: { name: "বাংলা", locale: "bn-IN" },
  // ar-SA would show dates in the Hijri calendar: dates use ar-EG, speech recognition ar-SA
  ar: { name: "العربية", locale: "ar-EG", speech: "ar-SA", dir: "rtl" },
};
var LANG = (function () { const l = localStorage.getItem("jarvis.lang"); return l && Object.prototype.hasOwnProperty.call(LANGS, l) ? l : "fr"; })();
var LOCALE = LANGS[LANG].locale;
var SPEECH_LOCALE = LANGS[LANG].speech || LOCALE;
document.documentElement.lang = LANG;
document.documentElement.dir = LANGS[LANG].dir || "ltr";
// language packs register themselves here: I18N_PACKS.es = { strings: { "<French>": "…" }, rules: { "<source of a French pattern in RULES>": replacement } }
var I18N_PACKS = {};
// loaded synchronously, so every later script and the first paint already see it
if (LANG !== "fr" && LANG !== "en") document.write('<script src="/i18n-' + LANG + '.js"></script>');

(function () {
  const EN = {
    // guided first launch (welcome.js)
    "Bienvenue !": "Welcome!",
    "Quatre petites étapes et Jarvis est prêt à te répondre.": "Four quick steps and Jarvis is ready to answer you.",
    "Télécharger Google Chrome": "Download Google Chrome",
    "Ta langue": "Your language",
    "Continuer": "Continue",
    "Ta clé gratuite": "Your free key",
    "Jarvis réfléchit avec Gemini, l'intelligence artificielle de Google. Il lui faut une clé gratuite, liée à ton compte Google : ça prend une minute.": "Jarvis thinks with Gemini, Google's artificial intelligence. It needs a free key linked to your Google account: it takes one minute.",
    "Ouvre la page des clés de Google AI Studio": "Open the Google AI Studio keys page",
    "et connecte-toi avec ton compte Google.": "and sign in with your Google account.",
    ", puis copie la clé.": ", then copy the key.",
    "Colle-la ici :": "Paste it here:",
    "Vérifier": "Check",
    "← Retour": "← Back",
    "Plus tard": "Later",
    "Ton micro": "Your microphone",
    "Pour t'entendre, Jarvis a besoin de ton micro. Ton navigateur va te demander la permission : clique sur « Autoriser ».": "To hear you, Jarvis needs your microphone. Your browser will ask for permission: click “Allow”.",
    "Autoriser le micro": "Allow the microphone",
    "Passer": "Skip",
    "Essai de la voix": "Voice test",
    "1. Écoute Jarvis. Tu ne l'entends pas ? Monte le son de ton ordinateur.": "1. Listen to Jarvis. Can't hear it? Turn up your computer's volume.",
    "Écouter Jarvis": "Listen to Jarvis",
    "2. Parle-lui : clique, puis dis une phrase.": "2. Talk to it: click, then say a sentence.",
    "Parler": "Talk",
    "C'est prêt ! Pour parler à Jarvis, clique sur la sphère.": "All set! To talk to Jarvis, click the sphere.",
    "Tu peux aussi maintenir Ctrl + Windows, depuis n'importe quelle fenêtre.": "You can also hold Ctrl + Windows, from any window.",
    "C'est parti !": "Let's go!",
    "Revoir le guide de démarrage": "Replay the getting-started guide",
    "Ce navigateur ne sait pas reconnaître la voix. Installe Google Chrome (gratuit), puis rouvre Jarvis : il s'ouvrira tout seul dans Chrome. En attendant, tu peux écrire à Jarvis.": "This browser can't recognise speech. Install Google Chrome (free), then open Jarvis again: it will open in Chrome by itself. Meanwhile, you can write to Jarvis.",
    "Ce navigateur ressemble à Chrome, mais sa reconnaissance vocale risque de ne pas marcher. Google Chrome est recommandé.": "This browser looks like Chrome, but its speech recognition may not work. Google Chrome is recommended.",
    "Colle d'abord ta clé dans la case.": "First paste your key in the box.",
    "Je vérifie ta clé auprès de Google…": "Checking your key with Google…",
    "✓ Clé vérifiée et enregistrée.": "✓ Key checked and saved.",
    "✓ Clé enregistrée (pas de connexion Internet pour la vérifier).": "✓ Key saved (no Internet connection to check it).",
    "Ton micro est déjà utilisé par une autre application (Zoom, Teams…). Ferme-la, puis réessaie.": "Your microphone is already used by another app (Zoom, Teams…). Close it, then try again.",
    "Micro refusé. Sur Mac : ouvre Réglages Système > Confidentialité et sécurité > Micro, coche Google Chrome, puis réessaie.": "Microphone blocked. On a Mac: open System Settings > Privacy & Security > Microphone, turn on Google Chrome, then try again.",
    "Micro refusé. Sur Windows : ouvre Paramètres > Confidentialité et sécurité > Microphone, autorise les applications de bureau, puis réessaie.": "Microphone blocked. On Windows: open Settings > Privacy & security > Microphone, allow desktop apps, then try again.",
    "Micro refusé. Autorise le micro pour Jarvis dans les paramètres du site (menu ⋮ de la fenêtre), puis réessaie.": "Microphone blocked. Allow the microphone for Jarvis in the site settings (the window's ⋮ menu), then try again.",
    "Clique sur « Autoriser » si ton navigateur te le demande.": "Click “Allow” if your browser asks.",
    "Réessayer": "Try again",
    "✓ Micro autorisé. Dis quelque chose : la barre doit bouger.": "✓ Microphone allowed. Say something: the bar should move.",
    "✓ Je t'entends bien.": "✓ I can hear you.",
    "Je n'entends rien. Vérifie que le bon micro est choisi et qu'il n'est pas coupé, puis réessaie.": "I can't hear anything. Check the right microphone is selected and not muted, then try again.",
    "Aucune voix n'est installée : Jarvis répondra par écrit. Pour l'entendre, installe le paquet « speech-dispatcher », puis rouvre Jarvis.": "No voice is installed: Jarvis will answer in writing. To hear it, install the “speech-dispatcher” package, then open Jarvis again.",
    "Aucune voix n'est installée sur cet ordinateur : Jarvis répondra par écrit.": "No voice is installed on this computer: Jarvis will answer in writing.",
    "Je n'ai rien entendu. Rapproche-toi du micro et réessaie.": "I didn't hear anything. Move closer to the microphone and try again.",
    "La reconnaissance vocale a besoin d'Internet. Si tu es bien connecté, utilise Google Chrome : les autres navigateurs n'ont souvent pas la reconnaissance vocale de Google.": "Speech recognition needs the Internet. If you are connected, use Google Chrome: other browsers often lack Google's speech recognition.",
    "La reconnaissance vocale n'a pas marché. Réessaie dans un instant.": "Speech recognition didn't work. Try again in a moment.",
    "✓ J'ai bien entendu :": "✓ I heard:",
    "Je t'écoute… dis une phrase.": "Listening… say a sentence.",
    "Dialogue": "Chat", "Notes": "Notes", "Nouvelle session": "New session", "+ Nouvelle session": "+ New session",
    "Prendre des notes": "Take notes", "Ignorer": "Dismiss",
    "Clique sur la sphère, ou maintiens Ctrl + Windows pour parler": "Click the sphere, or hold Ctrl + Windows to talk",
    "Dis « Jarvis »": "Say “Jarvis”", "Longueur des réponses": "Answer length", "Court": "Short", "Normal": "Normal", "Détaillé": "Detailed",
    "Modèle": "Model", "Automatique (recommandé)": "Automatic (recommended)",
    "maintenus : parler (dans une autre fenêtre : dictée)": "held: talk (in another window: dictation)",
    ": mains libres ·": ": hands-free ·", ": arrêter": ": stop", "« nouvelle session » : repartir de zéro": "“new session”: start over",
    "Toutes les notes": "All notes", "Historique des sessions": "Session history", "Mode de Jarvis": "Jarvis mode",
    "Enregistrement en cours": "Recording", "Nouvelle session (repartir de zéro)": "New session (start over)",
    "Activer le mode mains libres": "Turn on hands-free mode", "Jarvis écoute son nom. Désactivable dans Réglages > Voix.": "Jarvis is listening for its name. You can turn this off in Settings > Voice.",
    "Mode mains libres (parler à Jarvis)": "Hands-free mode (talk to Jarvis)", "Mode mains libres": "Hands-free mode", "Écris à Jarvis…": "Write to Jarvis…",
    "Montrer mon écran à Jarvis (la fenêtre que tu utilisais juste avant)": "Show my screen to Jarvis (the window you were using just before)",
    "Montrer mon écran à Jarvis": "Show my screen to Jarvis", "Réglages de la discussion": "Chat settings", "Envoyer": "Send",
    "Jarvis · écoute": "Jarvis · listening", "Jarvis · réfléchit": "Jarvis · thinking",
    "Dis « Jarvis » suivi de ta question, ou maintiens Ctrl + Windows": "Say “Jarvis” followed by your question, or hold Ctrl + Windows",
    "Jarvis parle… (clique sur la sphère pour l'interrompre)": "Jarvis is speaking… (click the sphere to interrupt)",
    "Micro refusé : clique sur l'icône à gauche de l'adresse, autorise le micro, puis recharge (F5).": "Microphone blocked: click the icon left of the address, allow the microphone, then reload (F5).",
    "Aucun micro détecté. Branches-en un, puis réessaie.": "No microphone found. Plug one in, then try again.",
    "La reconnaissance vocale a besoin d'Internet.": "Speech recognition needs the Internet.",
    "Dictée… (relâche : j'écris dans ta fenêtre)": "Dictation… (release: I'll type in your window)",
    "Je t'écoute… (relâche pour envoyer)": "Listening… (release to send)",
    "Mode mains libres désactivé.": "Hands-free mode off.", "Mode mains libres : je t'écoute… (Ctrl + Windows pour arrêter)": "Hands-free mode: listening… (Ctrl + Windows to stop)",
    "Oui ? Je t'écoute…": "Yes? I'm listening…", "Ce navigateur ne gère pas la voix : ouvre Jarvis dans Google Chrome ou Microsoft Edge.": "This browser doesn't support voice: open Jarvis in Google Chrome or Microsoft Edge.",
    "Nouvelle session. Je t'écoute.": "New session. I'm listening.", "Je regarde ton écran…": "Looking at your screen…", "Je réfléchis…": "Thinking…",
    "Gemini ne répond pas pour le moment. Réessaie dans un instant.": "Gemini isn't responding right now. Try again in a moment.",
    "— Question annulée —": "— Question cancelled —", "C'est noté.": "Noted.", "Salut ! C'est Jarvis. Je suis là si tu as besoin de moi.": "Hi! It's Jarvis. I'm here if you need me.",
    "Regarde mon écran : qu'est-ce que tu vois, et qu'est-ce qui pourrait m'être utile ?": "Look at my screen: what do you see, and what could be useful to me?",
    "Je te propose ceci, confirme à l'écran.": "Here's my suggestion, confirm on screen.", "Je n'ai pas de réponse à ça, désolé.": "I don't have an answer to that, sorry.",
    "Historique": "History", "← Toutes les sessions": "← All sessions", "Reprendre cette session": "Resume this session",
    "Aucune session pour l'instant. Parlez à Jarvis, vos conversations apparaîtront ici.": "No sessions yet. Talk to Jarvis and your conversations will appear here.",
    "Supprimer définitivement cette session ?": "Delete this session permanently?",
    "Nouvelle note": "New note", "Une note enregistre ton micro (toi) et le son de ton PC (les autres). Pense à prévenir les participants.": "A note records your microphone (you) and your PC's sound (the others). Remember to tell the participants.",
    "Moi": "Me", "La synthèse": "The summary", "La transcription": "The transcript", "Mes notes": "My notes", "Tout (synthèse, notes, transcription)": "Everything (summary, notes, transcript)",
    "Envoyer vers": "Send to", "‹ Envoyer vers": "‹ Send to", "Envoyer vers…": "Send to…", "Destinataire": "Recipient", "Objet": "Subject",
    "Créer les tâches dans Notion": "Create the tasks in Notion", "Ranger cette réunion dans Notion": "File this meeting in Notion", "Nouvelle page": "New page",
    "Réunion déjà préparée": "Already prepared meeting", "Réunion préparée": "Prepared meeting", "ou colle son lien Notion": "or paste its Notion link",
    "Jarvis y ajoute la synthèse, tes notes et la transcription, et complète les champs choisis ci-dessous.": "Jarvis adds the summary, your notes and the transcript, and fills in the fields chosen below.",
    "Actualiser les listes": "Refresh the lists", "Supprimer définitivement cette note et son enregistrement ?": "Delete this note and its recording permanently?",
    "Annuler": "Cancel", "Supprimer": "Delete", "Améliorées": "Improved", "Notes améliorées": "Improved notes", "foncé": "dark", "= tes notes ·": "= your notes ·", "gris": "grey",
    "= ajouté depuis la transcription": "= added from the transcript", "Toi (micro)": "You (microphone)", "Les autres (son du PC)": "The others (PC sound)",
    "Rejoindre la visio": "Join the video call", "Améliorer mes notes": "Improve my notes", "Régénérer les notes améliorées": "Regenerate the improved notes", "Transcription": "Transcript",
    "Copier": "Copy", "Où ranger la réunion": "Where to file the meeting", "Relire mes listes Notion": "Reload my Notion lists", "Supprimer la note": "Delete the note",
    "Affichage des notes": "Notes view", "Écris tes notes…   # titre · - liste · **gras** · *italique*": "Write your notes…   # heading · - list · **bold** · *italic*",
    "Rechercher dans la transcription": "Search the transcript", "Résultat précédent": "Previous result", "Résultat suivant (Entrée)": "Next result (Enter)", "Résultat suivant": "Next result",
    "Copier la transcription": "Copy the transcript", "Fermer la transcription": "Close the transcript", "Modèle de synthèse": "Summary template", "Modifier les modèles": "Edit templates",
    "Enregistrer la réunion": "Record the meeting", "Arrêter l'enregistrement": "Stop recording", "Afficher / masquer la transcription": "Show / hide the transcript",
    "Pose une question sur cette réunion…": "Ask a question about this meeting…", "Pas d'enregistrement": "No recording", "Nouvelle note sans titre": "New untitled note",
    "À venir": "Upcoming", "Tes notes": "Your notes", "En cours": "Ongoing", "Bientôt": "Soon", "Démarrer": "Start", "Préparer": "Prepare", "Ouvrir la note": "Open the note",
    "Sans titre": "Untitled", "Enregistrement": "Recording", "Enregistrée": "Recorded", "Note": "Note", "Aujourd'hui": "Today", "Demain": "Tomorrow", "Hier": "Yesterday",
    "Enregistré": "Saved", "Non enregistré": "Not saved", "Non enregistré (moteur injoignable)": "Not saved (engine unreachable)",
    "Impossible de joindre le moteur de Jarvis.": "Can't reach the Jarvis engine.", "Impossible d'ouvrir cette note.": "Can't open this note.",
    "Bloc retiré de la transcription.": "Block removed from the transcript.", "Supprimer ce bloc de la transcription": "Remove this block from the transcript", "Moteur injoignable.": "Engine unreachable.",
    "Réunion": "Meeting", "Point client / projet": "Client / project update", "Séance de coaching": "Coaching session", "Entretien découverte": "Discovery call",
    "Lecture de tes listes Notion…": "Reading your Notion lists…", "— Aucun —": "— None —", "— Choisir —": "— Choose —", "Compléter la réunion": "Complete the meeting",
    "Envoi vers Notion…": "Sending to Notion…", "Choisis la réunion préparée, ou colle son lien Notion.": "Choose the prepared meeting, or paste its Notion link.",
    "Ouvrir dans Notion": "Open in Notion", "Chargement…": "Loading…", "Aucun connecteur branché pour l'instant.": "No connector set up yet.", " En brancher un dans les réglages": " Set one up in the settings",
    "E-mail": "E-mail", "Envoyer les notes améliorées aux participants": "Send the improved notes to the participants", "Notion": "Notion",
    "Ranger la réunion dans ta base de réunions": "File the meeting in your meetings database", "Tâches Notion": "Notion tasks",
    "Créer les tâches à partir des actions de la réunion": "Create tasks from the meeting's action items", "Envoyer les notes améliorées par e-mail": "Send the improved notes by e-mail",
    "Envoi en cours…": "Sending…", "Envoyé.": "Sent.",
    "Jarvis envoie à ce webhook le titre, la date, les participants, les notes améliorées, tes notes et la transcription.": "Jarvis sends this webhook the title, date, participants, improved notes, your notes and the transcript.",
    "Jarvis envoie les notes améliorées (ou tes notes s'il n'y en a pas encore). Rien ne part avant que tu cliques « Envoyer ».": "Jarvis sends the improved notes (or your notes if there are none yet). Nothing leaves before you click “Send”.",
    "Envoyer par e-mail": "Send by e-mail", "Fermer (le brouillon est gardé)": "Close (the draft is kept)", "Fermer": "Close",
    "Pour envoyer des e-mails, indique d'abord le serveur d'envoi de ta messagerie (Gmail, Outlook, OVH…).": "To send e-mails, first enter your mailbox's outgoing server (Gmail, Outlook, OVH…).",
    "Configurer l'envoi": "Set up sending", "À": "To", "Cc": "Cc", "Destinataires": "Recipients", "Copie à": "Copy to", "Mise en forme": "Formatting",
    "Gras (Ctrl+B)": "Bold (Ctrl+B)", "Italique (Ctrl+I)": "Italic (Ctrl+I)", "Souligné (Ctrl+U)": "Underline (Ctrl+U)", "Titre": "Heading", "Liste à puces": "Bulleted list",
    "Liste numérotée": "Numbered list", "Lien": "Link", "Effacer la mise en forme": "Clear formatting", "Contenu de l'e-mail": "E-mail content", "Les deux": "Both",
    "Adresse du lien :": "Link address:", "Ajoute au moins un destinataire.": "Add at least one recipient.", "Envoi…": "Sending…", "Adresse invalide": "Invalid address", "adresse@exemple.fr": "address@example.com",
    "Agenda": "Calendar", "Actualiser": "Refresh", "Relire l'agenda": "Reload the calendar", "Toute la journée": "All day", "Pas d'autre détail.": "No other details.",
    "Rejoindre la réunion ↗": "Join the meeting ↗", "Rejoindre": "Join", "Ouvre la note, lance l'enregistrement et la visio": "Opens the note, starts recording and the video call",
    "Ouvre la note pour préparer la réunion": "Opens the note to prepare the meeting", "Aucun agenda relié pour l'instant.": "No calendar linked yet.", "Lecture de l'agenda…": "Reading the calendar…",
    "Aucun agenda relié. Ajoute ton agenda Google dans les réglages (roue dentée), partie « Agenda Google ».": "No calendar linked. Add your Google Calendar in the settings (gear icon), “Google Calendar” section.",
    "Aucun rendez-vous dans les 15 prochains jours.": "No appointments in the next 15 days.",
    "Mode focus": "Focus mode", "Dis-moi sur quoi tu veux travailler et combien de temps. Je découpe ta tâche en petites étapes ; une petite fenêtre reste au-dessus de tes fenêtres avec le chrono et l'étape en cours.": "Tell me what you want to work on and for how long. I'll break your task into small steps; a small window stays on top of your windows with the timer and the current step.",
    "Sur quoi veux-tu travailler ?": "What do you want to work on?", "Pendant combien de temps ?": "For how long?", "min": "min",
    "Sites et applis qui me distraient": "Sites and apps that distract me", "Si l'un d'eux passe au premier plan pendant la session, un rappel s'affiche en grand par-dessus ton écran. Sépare-les par des virgules.": "If one of them comes to the front during the session, a big reminder appears over your screen. Separate them with commas.",
    "Démarrer le focus": "Start focusing", "Terminer maintenant": "Finish now", "Mes sessions": "My sessions", "Par exemple : préparer la proposition pour l'atelier de jeudi": "For example: prepare the proposal for Thursday's workshop",
    "Durée en minutes": "Duration in minutes", "Aucun décrochage pour l'instant": "No distractions so far", "étapes faites": "steps done", "décrochages": "distractions", "décrochage": "distraction",
    "Jarvis prépare ton bilan…": "Jarvis is preparing your review…", "Je découpe ta tâche…": "Breaking down your task…",
    "Réglages": "Settings", "Catégories de réglages": "Settings categories", "Profil et mémoire": "Profile & memory", "Voix": "Voice", "Intelligence artificielle": "Artificial intelligence",
    "Connecteurs et outils": "Connectors & tools", "Modèles de synthèse": "Summary templates", "Général": "General", "Ton profil": "Your profile",
    "Qui tu es : prénom, âge, ville, métier, projets, proches, habitudes… Jarvis s'en sert pour personnaliser ses réponses.": "Who you are: first name, age, city, job, projects, family, habits… Jarvis uses it to personalise its answers.",
    "Tes préférences": "Your preferences", "Comment Jarvis doit te répondre.": "How Jarvis should answer you.", "Enregistrer": "Save", "Ce que Jarvis a retenu": "What Jarvis remembers",
    "Quand tu lui confies quelque chose d'important, il s'en souvient. Tu peux aussi lui dire « oublie que… ».": "When you tell it something important, it remembers. You can also say “forget that…”.",
    "Tout effacer": "Erase everything", "Rien pour l'instant.": "Nothing yet.", "Oublier ce souvenir": "Forget this memory", "Effacer tout ce que Jarvis a retenu ?": "Erase everything Jarvis remembers?",
    "Exemple : Je m'appelle Alex, j'ai 34 ans, je vis à Lyon. Je suis coach indépendant et je lance un nouveau site. J'ai deux enfants, Léa (8 ans) et Tom (5 ans). Je fais du vélo le week-end.": "Example: My name is Alex, I'm 34 and I live in Lyon. I'm a freelance coach launching a new website. I have two children, Léa (8) and Tom (5). I cycle at weekends.",
    "Exemple : Va droit au but. Donne-moi toujours un exemple concret. Si tu n'es pas sûr, dis-le. Évite le jargon.": "Example: Get to the point. Always give me a concrete example. If you're not sure, say so. Avoid jargon.",
    "Voix de Jarvis": "Jarvis's voice", "Écouter": "Listen", "Appeler Jarvis par son nom": "Call Jarvis by its name",
    "Quand la fenêtre de Jarvis est ouverte, dire « Jarvis, … » suffit pour lui parler": "When the Jarvis window is open, just say “Jarvis, …” to talk to it",
    "Exemple : « Jarvis, quel temps fera-t-il demain ? ». Le micro reste alors ouvert en permanence et la reconnaissance vocale de Chrome envoie le son à Google pour repérer le mot « Jarvis ». L'écoute se met en pause pendant l'enregistrement d'une réunion.": "Example: “Jarvis, what will the weather be like tomorrow?”. The microphone then stays open and Chrome's speech recognition sends the sound to Google to spot the word “Jarvis”. Listening pauses while a meeting is being recorded.",
    "Durées proposées": "Suggested durations", "Les durées sur lesquelles il suffit de cliquer au lancement du mode focus. Clique sur une durée pour en faire celle par défaut (★), sur × pour la retirer.": "The durations you can just click when starting focus mode. Click a duration to make it the default (★), × to remove it.",
    "minutes": "minutes", "Ajouter": "Add", "Durée à ajouter, en minutes": "Duration to add, in minutes", "Durée par défaut": "Default duration", "En faire la durée par défaut": "Make it the default duration",
    "Retirer": "Remove", "Garde au moins une durée.": "Keep at least one duration.", "Choisis une durée entre 5 et 240 minutes.": "Choose a duration between 5 and 240 minutes.",
    "Ce qui te distrait": "What distracts you", "Sites et applis repérés dans le titre de la fenêtre au premier plan, séparés par des virgules.": "Sites and apps spotted in the title of the front window, separated by commas.",
    "Par défaut, Jarvis utilise Gemini (gratuit). Tu peux brancher une autre IA avec ta propre clé d'API : elle répondra dans la discussion, aux questions sur tes notes et rédigera les synthèses. La transcription des réunions passe toujours par Gemini.": "By default Jarvis uses Gemini (free). You can plug in another AI with your own API key: it will answer in the chat and questions about your notes, and write the summaries. Meeting transcription always goes through Gemini.",
    "Fournisseur d'IA": "AI provider", "Déjà paramétré": "Already set up", "Clé Gemini": "Gemini key", "Ouvre": "Open", "et connecte-toi.": "and sign in.", "Clique sur": "Click",
    ", puis copie la clé (elle commence par": ", then copy the key (it starts with", "ou": "or", "Colle-la ci-dessous.": "Paste it below.", "Colle ta clé ici": "Paste your key here",
    "Utiliser cette IA": "Use this AI", "Adresse du service, par exemple https://…/v1": "Service address, for example https://…/v1", "Colle ta clé d'API": "Paste your API key",
    "✓ Une clé est enregistrée. Colles-en une autre pour la remplacer.": "✓ A key is saved. Paste another one to replace it.", "Aucune clé enregistrée pour l'instant.": "No key saved yet.",
    "Clé enregistrée (colles-en une autre pour la remplacer)": "Key saved (paste another one to replace it)", "Clé d'API (si le service en demande une)": "API key (if the service needs one)",
    "Installe Ollama sur ce PC et télécharge un modèle (par exemple « ollama pull llama3.2 »). Rien ne sort de ton ordinateur.": "Install Ollama on this PC and download a model (for example “ollama pull llama3.2”). Nothing leaves your computer.",
    "Tout service qui accepte le format d'OpenAI (LM Studio, Groq, DeepSeek, un serveur de ton entreprise…).": "Any service that accepts the OpenAI format (LM Studio, Groq, DeepSeek, your company's server…).",
    "Mettre à jour": "Update", "Vérification…": "Checking…", "✓ C'est branché. Le modèle se choisit sous la barre de texte.": "✓ Connected. Choose the model under the text bar.",
    "Clé Gemini enregistrée.": "Gemini key saved.", "Impossible d'enregistrer la clé.": "Couldn't save the key.",
    "Agenda Google": "Google Calendar", "les paramètres de Google Agenda": "the Google Calendar settings", "À gauche, sous « Paramètres de mes agendas », clique sur ton agenda.": "On the left, under “Settings for my calendars”, click your calendar.",
    "Descends jusqu'à « Intégrer l'agenda » et copie l'": "Scroll down to “Integrate calendar” and copy the", "Adresse secrète au format iCal": "Secret address in iCal format",
    "Colle-la ci-dessous. Elle reste sur ton PC : ne la partage avec personne.": "Paste it below. It stays on your PC: don't share it with anyone.", "Retirer l'agenda": "Remove the calendar",
    "Jarvis range tes réunions et crée tes tâches directement dans Notion, avec ta propre clé. Tu choisis ici tes bases : rien n'est figé.": "Jarvis files your meetings and creates your tasks directly in Notion, with your own key. You choose your databases here: nothing is fixed.",
    ", clique sur": ", click", "Nouvelle intégration": "New integration", "(type « Interne »), appelle-la « Jarvis » et choisis ton espace.": "(“Internal” type), name it “Jarvis” and choose your workspace.",
    "Copie le": "Copy the", "Secret": "Secret", "(il commence par": "(it starts with", ") et colle-le ci-dessous.": ") and paste it below.",
    "Dans Notion, ouvre la page qui contient tes bases (réunions, tâches, contacts, projets…), clique sur": "In Notion, open the page that holds your databases (meetings, tasks, contacts, projects…), click",
    "Connexions": "Connections", "et ajoute « Jarvis ». Toutes les bases rangées dessous deviennent visibles.": "and add “Jarvis”. Every database under it becomes visible.",
    "Brancher": "Connect", "Base des réunions": "Meetings database", "Base des tâches": "Tasks database", "(facultatif : pour « Créer les tâches »)": "(optional: for “Create tasks”)",
    "Tu ne vois pas une base ? Dans Notion, ouvre-la (ou la page au-dessus), ⋯ > Connexions > ajoute « Jarvis », puis": "Can't see a database? In Notion, open it (or the page above), ⋯ > Connections > add “Jarvis”, then",
    "actualise la liste": "refresh the list", "Champs proposés quand tu envoies une réunion": "Fields offered when you send a meeting",
    "Lus dans ta base de réunions. Décoche ceux que tu ne veux pas voir. Le titre, la date et le compte rendu sont toujours remplis.": "Read from your meetings database. Untick the ones you don't want to see. The title, date and report are always filled in.",
    "Débrancher Notion": "Disconnect Notion", "Confirmer : débrancher Notion": "Confirm: disconnect Notion", "— Choisis ta base de réunions —": "— Choose your meetings database —", "— Aucune —": "— None —",
    "Aucune base visible : ajoute « Jarvis » aux connexions de ta page dans Notion, puis actualise.": "No database visible: add “Jarvis” to your page's connections in Notion, then refresh.",
    "✓ Notion est branché.": "✓ Notion is connected.", "Notion est branché : choisis maintenant ta base de réunions.": "Notion is connected: now choose your meetings database.",
    "Colle d'abord le secret de ton intégration.": "First paste your integration's secret.", "Lecture de la base…": "Reading the database…", "Actualisation…": "Refreshing…",
    " : ajoute « Jarvis » aux connexions de cette base dans Notion": ": add “Jarvis” to this database's connections in Notion", "(liste de choix)": "(choice list)",
    "Pour envoyer tes notes améliorées par e-mail depuis une note (« Envoyer vers » > « E-mail »), Jarvis passe par ta propre boîte mail. Indique ici son serveur d'envoi.": "To e-mail your improved notes from a note (“Send to” > “E-mail”), Jarvis uses your own mailbox. Enter its outgoing server here.",
    "Ta messagerie": "Your mailbox", "— Choisis pour pré-remplir —": "— Choose to pre-fill —", "Autre": "Other", "Serveur d'envoi": "Outgoing server", "Port": "Port", "Sécurité": "Security",
    "Aucune": "None", "Identifiant": "Username", "Mot de passe": "Password", "Adresse d'expéditeur": "Sender address", "Nom affiché": "Display name", "Envoyer un test": "Send a test",
    "souvent ton adresse e-mail": "often your e-mail address", "ex. Vianney": "e.g. Alex", "Mot de passe enregistré (caché)": "Password saved (hidden)", "✓ Prêt à envoyer": "✓ Ready to send",
    "Enregistrement…": "Saving…", "✓ Enregistré. Clique sur « Envoyer un test » pour vérifier.": "✓ Saved. Click “Send a test” to check.", "Envoi du test…": "Sending the test…", "✓ Enregistré": "✓ Saved", "Confirmer": "Confirm",
    "Gmail : crée un « mot de passe d'application » sur myaccount.google.com/apppasswords (la validation en deux étapes doit être active) et colle-le comme mot de passe.": "Gmail: create an “app password” at myaccount.google.com/apppasswords (2-Step Verification must be on) and paste it as the password.",
    "Microsoft 365 : ton administrateur doit autoriser l'envoi SMTP ; avec la validation en deux étapes, utilise un mot de passe d'application.": "Microsoft 365: your administrator must allow SMTP sending; with 2-step verification, use an app password.",
    "Outlook.com : avec la validation en deux étapes, crée un mot de passe d'application sur account.live.com/proofs/AppPassword.": "Outlook.com: with 2-step verification, create an app password at account.live.com/proofs/AppPassword.",
    "Brevo : identifiant et clé SMTP dans Brevo > SMTP et API > SMTP. L'expéditeur doit être validé dans Brevo.": "Brevo: SMTP login and key in Brevo > SMTP & API > SMTP. The sender must be verified in Brevo.",
    "Outils": "Tools", "Branche des outils que Jarvis peut utiliser pour toi : un workflow n8n (webhook), Brevo… Jarvis te": "Plug in tools Jarvis can use for you: an n8n workflow (webhook), Brevo… Jarvis",
    "propose": "suggests", "l'action dans la discussion ; rien ne part tant que tu n'as pas cliqué sur « Confirmer ».": "the action in the chat; nothing leaves until you click “Confirm”.",
    "+ Ajouter un outil": "+ Add a tool", "Nouvel outil": "New tool", "Type": "Type", "Nom": "Name", "Quand Jarvis doit-il s'en servir ?": "When should Jarvis use it?",
    "(et quelles informations envoyer)": "(and what information to send)", "Adresse du webhook": "Webhook address", "(gardée dans MES_CLES.txt)": "(kept in MES_CLES.txt)", "Méthode": "Method",
    "POST (les informations dans le corps, en JSON)": "POST (information in the body, as JSON)", "GET (les informations dans l'adresse)": "GET (information in the address)",
    "Compte Brevo": "Brevo account", "Enregistrer le compte Brevo": "Save the Brevo account", "Ajouter l'outil": "Add the tool", "Exemple : Ajouter une tâche": "Example: Add a task",
    "Exemple : quand je demande d'ajouter une tâche. Champs : titre, échéance (AAAA-MM-JJ), projet.": "Example: when I ask to add a task. Fields: title, due date (YYYY-MM-DD), project.",
    "Aucun outil branché pour l'instant.": "No tools set up yet.", "✓ Clé Brevo enregistrée (cachée).": "✓ Brevo key saved (hidden).", "Pas encore de clé Brevo.": "No Brevo key yet.",
    "Envoyer un e-mail": "Send an e-mail", "Ajouter un contact Brevo": "Add a Brevo contact", "Webhook (n8n, Make, Zapier…)": "Webhook (n8n, Make, Zapier…)",
    "Brevo : envoyer un e-mail": "Brevo: send an e-mail", "Brevo : ajouter un contact": "Brevo: add a contact", "adresse manquante": "address missing", "clé Brevo manquante": "Brevo key missing",
    // connectors catalogue (Settings > Connectors & tools > Tools)
    "Des actions que Jarvis peut faire pour toi pendant la discussion : publier un message sur Slack ou Teams, envoyer un e-mail, créer une tâche Notion, lancer un scénario n8n… Jarvis te": "Actions Jarvis can take for you during the chat: post a message on Slack or Teams, send an e-mail, create a Notion task, run an n8n scenario… Jarvis",
    "Que doit pouvoir faire Jarvis ?": "What should Jarvis be able to do?", "‹ Changer de type": "‹ Change type", "Comment le brancher": "How to set it up", "Ouvrir la page ↗": "Open the page ↗",
    "Messages d'équipe": "Team messages", "E-mail et tâches": "E-mail and tasks", "Automatisation": "Automation", "Brevo (marketing)": "Brevo (marketing)",
    "E-mail (ta messagerie)": "E-mail (your mailbox)", "Notion : créer une tâche": "Notion: create a task",
    "Publier un message dans un canal Slack.": "Post a message to a Slack channel.", "Publier un message dans un canal Teams.": "Post a message to a Teams channel.",
    "Publier un message dans un salon Discord.": "Post a message to a Discord channel.",
    "Publier un message dans un espace Google Chat (comptes Google Workspace).": "Post a message to a Google Chat space (Google Workspace accounts).",
    "Envoyer un e-mail depuis ta propre boîte (Gmail, Outlook, OVH…), sans service en plus.": "Send an e-mail from your own mailbox (Gmail, Outlook, OVH…), with no extra service.",
    "Ajouter une tâche (titre, échéance, détail) dans ta base de tâches Notion.": "Add a task (title, due date, details) to your Notion tasks database.",
    "Lancer n'importe quel scénario d'automatisation : Jarvis envoie les informations en JSON à l'adresse que tu donnes.": "Run any automation scenario: Jarvis sends the information as JSON to the address you give.",
    "Envoyer un e-mail avec ton compte Brevo (l'expéditeur doit être validé dans Brevo).": "Send an e-mail with your Brevo account (the sender must be verified in Brevo).",
    "Ajouter ou mettre à jour un contact dans tes listes Brevo.": "Add or update a contact in your Brevo lists.",
    "Message Slack": "Slack message", "Message Teams": "Teams message", "Message Discord": "Discord message", "Message Google Chat": "Google Chat message", "Créer une tâche Notion": "Create a Notion task",
    "Adresse du webhook Slack": "Slack webhook address", "Adresse du workflow Teams": "Teams workflow address", "Adresse du webhook Discord": "Discord webhook address", "Adresse du webhook Google Chat": "Google Chat webhook address",
    "Sur api.slack.com/apps, clique « Create New App » > « From scratch » et choisis ton espace de travail.": "On api.slack.com/apps, click “Create New App” > “From scratch” and pick your workspace.",
    "Dans « Incoming Webhooks », active l'option, puis « Add New Webhook to Workspace » et choisis le canal.": "In “Incoming Webhooks”, turn the option on, then “Add New Webhook to Workspace” and pick the channel.",
    "Copie l'adresse (https://hooks.slack.com/services/…) et colle-la ci-dessous.": "Copy the address (https://hooks.slack.com/services/…) and paste it below.",
    "Dans Teams, clique sur « ⋯ » à côté du canal > « Workflows ».": "In Teams, click “⋯” next to the channel > “Workflows”.",
    "Choisis le modèle « Publier dans un canal lorsqu'une requête webhook est reçue » et suis les étapes.": "Pick the “Post to a channel when a webhook request is received” template and follow the steps.",
    "Copie l'adresse donnée à la fin et colle-la ci-dessous.": "Copy the address given at the end and paste it below.",
    "Dans Discord, ouvre les paramètres du salon (roue dentée) > « Intégrations » > « Webhooks ».": "In Discord, open the channel settings (gear icon) > “Integrations” > “Webhooks”.",
    "Clique « Nouveau webhook », puis « Copier l'URL du webhook ».": "Click “New Webhook”, then “Copy Webhook URL”.",
    "Colle l'adresse (https://discord.com/api/webhooks/…) ci-dessous.": "Paste the address (https://discord.com/api/webhooks/…) below.",
    "Dans Google Chat, ouvre l'espace, clique sur son nom > « Applications et intégrations ».": "In Google Chat, open the space, click its name > “Apps & integrations”.",
    "Clique « Ajouter des webhooks », donne-lui un nom puis « Enregistrer ».": "Click “Add webhooks”, give it a name, then “Save”.",
    "Copie l'adresse (https://chat.googleapis.com/v1/spaces/…) et colle-la ci-dessous.": "Copy the address (https://chat.googleapis.com/v1/spaces/…) and paste it below.",
    "Configure ta messagerie dans la partie « E-mail » plus haut (pour Gmail ou Outlook : un mot de passe d'application).": "Set up your mailbox in the “E-mail” part above (for Gmail or Outlook: an app password).",
    "Clique « Envoyer un test » pour vérifier que tout fonctionne, puis ajoute l'outil.": "Click “Send a test” to check everything works, then add the tool.",
    "Branche Notion dans la partie « Notion » plus haut.": "Connect Notion in the “Notion” part above.",
    "Choisis ta « Base des tâches » : Jarvis y remplit le titre, l'échéance et le détail.": "Choose your “Tasks database”: Jarvis fills in the title, due date and details.",
    "n8n : ajoute un nœud « Webhook » (méthode POST), copie la « Production URL » et active le workflow.": "n8n: add a “Webhook” node (POST method), copy the “Production URL” and activate the workflow.",
    "Make : module « Webhooks » > « Custom webhook », puis copie l'adresse.": "Make: “Webhooks” module > “Custom webhook”, then copy the address.",
    "Zapier : déclencheur « Webhooks by Zapier » > « Catch Hook », puis copie l'adresse.": "Zapier: “Webhooks by Zapier” trigger > “Catch Hook”, then copy the address.",
    "Décris ci-dessous quand t'en servir et quels champs envoyer : Jarvis les remplira.": "Describe below when to use it and which fields to send: Jarvis will fill them in.",
    "Renseigne ta clé API Brevo et ton adresse d'expéditeur ci-dessous.": "Enter your Brevo API key and sender address below.", "Renseigne ta clé API Brevo ci-dessous.": "Enter your Brevo API key below.",
    "Pour ranger le contact dans une liste, dis à Jarvis son numéro (visible dans Brevo > Contacts > Listes).": "To put the contact in a list, tell Jarvis its number (shown in Brevo > Contacts > Lists).",
    "messagerie pas configurée": "mailbox not set up", "base de tâches Notion manquante": "Notion tasks database missing", "type inconnu": "unknown type",
    "Précision pour Jarvis": "Note for Jarvis", "(facultatif)": "(optional)", "Exemple : seulement quand je parle de l'équipe commerciale.": "Example: only when I talk about the sales team.",
    "✓ Ta messagerie est configurée.": "✓ Your mailbox is set up.", "⚠ Ta messagerie n'est pas encore configurée : remplis la partie « E-mail » plus haut.": "⚠ Your mailbox isn't set up yet: fill in the “E-mail” part above.",
    "✓ Notion est branché, avec une base de tâches.": "✓ Notion is connected, with a tasks database.", "⚠ Branche Notion et choisis ta base des tâches plus haut.": "⚠ Connect Notion and choose your tasks database above.",
    "Choisis d'abord ce que Jarvis doit pouvoir faire.": "First choose what Jarvis should be able to do.", "Tâche": "Task", "Détail": "Details", "Message": "Message", "Liste": "List",
    "Publier les notes améliorées dans ce canal": "Post the improved notes to this channel",
    "Jarvis publie le titre, la date et les notes améliorées (ou tes notes s'il n'y en a pas encore). Rien ne part avant que tu cliques « Envoyer ».": "Jarvis posts the title, date and improved notes (or your notes if there are none yet). Nothing leaves before you click “Send”.",
    "Une adresse Slack commence par https://hooks.slack.com/…": "A Slack address starts with https://hooks.slack.com/…",
    "Une adresse Discord commence par https://discord.com/api/webhooks/…": "A Discord address starts with https://discord.com/api/webhooks/…",
    "Une adresse Google Chat commence par https://chat.googleapis.com/v1/spaces/…": "A Google Chat address starts with https://chat.googleapis.com/v1/spaces/…",
    "Colle l'adresse donnée par le workflow Teams (elle contient logic.azure.com, powerplatform.com ou webhook.office.com).": "Paste the address given by the Teams workflow (it contains logic.azure.com, powerplatform.com or webhook.office.com).",
    "L'adresse de ce canal manque : rebranche l'outil dans les réglages.": "This channel's address is missing: set the tool up again in the settings.",
    "Il manque le titre de la tâche.": "The task title is missing.", "Le message est vide.": "The message is empty.",
    "Prénom": "First name", "En cours…": "In progress…", "C'est fait.": "Done.", "Annulé.": "Cancelled.",
    "Le plan que Jarvis suit pour rédiger le compte rendu d'une réunion. Écris un titre de section par ligne (commençant par": "The outline Jarvis follows to write a meeting report. Write one section heading per line (starting with",
    "), avec si besoin une consigne entre parenthèses en dessous.": "), with an instruction in brackets below if needed.", "+ Nouveau modèle": "+ New template",
    "modèle de Jarvis, modifié": "Jarvis template, edited", "modèle de Jarvis": "Jarvis template", "ton modèle": "your template", "Nom du modèle": "Template name", "Plan du modèle": "Template outline",
    "✓ Modèle enregistré.": "✓ Template saved.", "Rétablir l'original": "Restore the original", "Confirmer la suppression": "Confirm deletion", "Nouveau modèle": "New template",
    "Démarrage": "Startup", "Disponible dans l'application installée.": "Available in the installed app.", "Lancer Jarvis au démarrage de Windows (discret, dans la barre des tâches)": "Start Jarvis with Windows (quietly, in the taskbar)",
    "Ton profil, tes préférences, les souvenirs de Jarvis, tes rendez-vous des 7 prochains jours et tes notes de réunion restent sur ton PC, mais ils sont envoyés à l'IA choisie (Gemini par défaut) à chaque question pour qu'il puisse s'en servir. N'y mets rien de très sensible.": "Your profile, preferences, Jarvis's memories, your appointments for the next 7 days and your meeting notes stay on your PC, but they are sent to the chosen AI (Gemini by default) with each question so it can use them. Don't put anything very sensitive in them.",
    "À propos": "About", " · assistant vocal gratuit, tes données restent sur ton PC.": " · free voice assistant, your data stays on your PC.",
    "Langue": "Language", "La langue de l'interface, de la voix de Jarvis, de ses réponses et de tes notes améliorées.": "The language of the interface, Jarvis's voice, its answers and your improved notes.",
    "Pomodoro interrompu (fenêtre fermée).": "Pomodoro interrupted (window closed).", "Note non enregistrée (moteur injoignable).": "Note not saved (engine unreachable).",
    "Jarvis relit la réunion…": "Jarvis is reading the meeting…", "Je ne vois aucune action à faire dans cette réunion.": "I don't see any action items in this meeting.",
    "Décoche ce que tu ne veux pas, corrige si besoin :": "Untick what you don't want, correct if needed:", "Échéance": "Due date", "Créer les tâches": "Create the tasks",
    "Aucune tâche cochée.": "No tasks ticked.", "Création dans Notion…": "Creating in Notion…",
    "Action inconnue.": "Unknown action.", "Adresse d'expéditeur invalide.": "Invalid sender address.", "Adresse du destinataire invalide.": "Invalid recipient address.",
    "Adresse e-mail du contact invalide.": "Invalid contact e-mail address.", "Ajoute d'abord ta clé Gemini.": "First add your Gemini key.", "Aucune session en cours.": "No session in progress.",
    "Aucune tâche à créer.": "No tasks to create.", "Base invalide.": "Invalid database.",
    "Ce lien Notion n'est pas reconnu : copie le lien de la page de la réunion (Partager → Copier le lien).": "This Notion link isn't recognised: copy the meeting page's link (Share → Copy link).",
    "Cet outil n'existe plus.": "This tool no longer exists.", "Cet outil ne sait pas recevoir une réunion.": "This tool can't receive a meeting.", "Cette adresse n'est pas valide.": "This address isn't valid.",
    "Cette clé ne ressemble pas à une clé Gemini. Recopiez-la depuis Google AI Studio.": "This doesn't look like a Gemini key. Copy it again from Google AI Studio.",
    "Cette clé ne ressemble pas à une clé Notion (elle commence par ntn_ ou secret_).": "This doesn't look like a Notion key (it starts with ntn_ or secret_).",
    "Cette clé ne ressemble pas à une clé d'API (copie-la en entier, sans espace).": "This doesn't look like an API key (copy all of it, with no spaces).",
    "Cette réunion n'a pas encore de notes ni de transcription.": "This meeting has no notes or transcript yet.",
    "Choisis ta base de réunions dans Réglages > Connecteurs et outils.": "Choose your meetings database in Settings > Connectors & tools.", "Choisis ta base de réunions dans les réglages.": "Choose your meetings database in the settings.",
    "Choisis ta base de tâches dans Réglages > Connecteurs et outils.": "Choose your tasks database in Settings > Connectors & tools.", "Choisis une durée entre 5 minutes et 4 heures.": "Choose a duration between 5 minutes and 4 hours.",
    "Choix invalide.": "Invalid choice.", "Colle l'adresse complète, elle commence par https://": "Paste the full address, it starts with https://",
    "Configure d'abord le serveur d'envoi dans Réglages > Connecteurs et outils > E-mail.": "First set up the outgoing server in Settings > Connectors & tools > E-mail.",
    "Dis-moi sur quoi tu veux travailler.": "Tell me what you want to work on.", "Donne un nom et un plan au modèle.": "Give the template a name and an outline.", "Donne un nom à l'outil.": "Give the tool a name.",
    "Erreur interne de Jarvis.": "Jarvis internal error.", "Explique en une phrase quand Jarvis doit s'en servir (et quelles informations envoyer).": "Explain in one sentence when Jarvis should use it (and what information to send).",
    "Fournisseur inconnu.": "Unknown provider.", "Google refuse l'accès avec cette clé. Vérifie qu'elle vient bien de Google AI Studio.": "Google refuses access with this key. Check it comes from Google AI Studio.",
    "IA indisponible.": "AI unavailable.", "Impossible d'enregistrer.": "Couldn't save.", "Indique l'adresse d'expéditeur Brevo dans les réglages.": "Enter the Brevo sender address in the settings.",
    "Indique l'adresse du serveur d'envoi (par exemple smtp.gmail.com).": "Enter the outgoing server address (for example smtp.gmail.com).",
    "Indique l'adresse du service (elle commence par http:// ou https://, souvent terminée par /v1).": "Enter the service address (it starts with http:// or https://, often ending in /v1).",
    "J'ai atteint la limite gratuite de Gemini pour le moment. Réessaie dans une minute.": "I've hit Gemini's free limit for now. Try again in a minute.",
    "Je n'arrive pas à voir ton écran : Jarvis.exe (l'icône près de l'horloge) doit être lancé. Relance Jarvis depuis le menu Démarrer.": "I can't see your screen: Jarvis.exe (the icon near the clock) must be running. Restart Jarvis from the Start menu.",
    "L'adresse d'expéditeur n'est pas valide.": "The sender address isn't valid.", "L'adresse de ce webhook manque : rebranche l'outil dans les réglages.": "This webhook's address is missing: set the tool up again in the settings.",
    "L'adresse du webhook doit commencer par https://": "The webhook address must start with https://", "La capture d'écran est illisible.": "The screenshot is unreadable.",
    "La clé Brevo manque : ajoute-la dans les réglages (Connecteurs et outils).": "The Brevo key is missing: add it in the settings (Connectors & tools).", "La synthèse est déjà en cours.": "The summary is already in progress.",
    "Le certificat du serveur d'envoi n'est pas reconnu. Si ton antivirus analyse les e-mails (Avast, AVG…), choisis STARTTLS avec le port 587 ; sinon vérifie l'adresse du serveur.": "The outgoing server's certificate isn't recognised. If your antivirus scans e-mails (Avast, AVG…), choose STARTTLS with port 587; otherwise check the server address.",
    "Le mot de passe du serveur d'envoi manque : ajoute-le dans les réglages.": "The outgoing server password is missing: add it in the settings.",
    "Le serveur d'envoi ne répond pas sur ce port : vérifie le port et la sécurité (465 = SSL, 587 = STARTTLS).": "The outgoing server doesn't answer on this port: check the port and security (465 = SSL, 587 = STARTTLS).",
    "Le serveur refuse l'identifiant ou le mot de passe. Pour Gmail ou Outlook, il faut un « mot de passe d'application ».": "The server refuses the username or password. Gmail and Outlook need an “app password”.",
    "Les serveurs de Gemini ne répondent pas. Réessaie dans un instant.": "Gemini's servers aren't responding. Try again in a moment.", "Limite gratuite de Gemini atteinte. Réessaie dans une minute.": "Gemini's free limit reached. Try again in a minute.",
    "Ma clé Gemini est refusée. Ouvre les réglages, en haut à droite, pour la remplacer.": "My Gemini key is refused. Open the settings, top right, to replace it.",
    "Mauvaise sécurité pour ce port : essaie STARTTLS avec le port 587, ou SSL avec le port 465.": "Wrong security for this port: try STARTTLS with port 587, or SSL with port 465.",
    "Message vide.": "Empty message.", "Note introuvable.": "Note not found.", "Note vide.": "Empty note.", "Notion demande de ralentir : réessaie dans une minute.": "Notion asks to slow down: try again in a minute.",
    "Notion n'est pas branché (Réglages > Connecteurs et outils).": "Notion isn't connected (Settings > Connectors & tools).",
    "Notion n'est pas encore branché : ajoute ta clé dans Réglages > Connecteurs et outils.": "Notion isn't connected yet: add your key in Settings > Connectors & tools.",
    "Notion n'est pas encore branché : ajoute ta clé dans les réglages.": "Notion isn't connected yet: add your key in the settings.",
    "Notion ne trouve pas cette page ou cette base : ouvre-la dans Notion, ⋯ > Connexions, et ajoute ton intégration.": "Notion can't find this page or database: open it in Notion, ⋯ > Connections, and add your integration.",
    "Notion refuse la clé : vérifie-la dans les réglages (elle commence par ntn_ ou secret_).": "Notion refuses the key: check it in the settings (it starts with ntn_ or secret_).",
    "Impossible de joindre Notion (vérifie ta connexion).": "Can't reach Notion (check your connection).",
    "Outil introuvable.": "Tool not found.", "Pas de clé Gemini : ajoute-la dans les réglages.": "No Gemini key: add it in the settings.", "Port invalide.": "Invalid port.", "Question vide.": "Empty question.",
    "Rien à synthétiser : la note et la transcription sont vides.": "Nothing to summarise: the note and the transcript are empty.", "Serveur d'envoi introuvable : vérifie son adresse (et ta connexion).": "Outgoing server not found: check its address (and your connection).",
    "Session introuvable.": "Session not found.", "Session invalide.": "Invalid session.", "Trop de destinataires (50 au maximum).": "Too many recipients (50 at most).", "Type d'outil inconnu.": "Unknown tool type.",
    "Une clé API Brevo commence par « xkeysib- » (Brevo → SMTP & API → Clés API).": "A Brevo API key starts with “xkeysib-” (Brevo → SMTP & API → API keys).",
    "Une session de focus est déjà en cours.": "A focus session is already in progress.", "Étape inconnue.": "Unknown step.",
    // e-mail sent with a meeting report
    "Bonjour,": "Hello,", "Bonne journée,": "Best regards,", "Compte rendu": "Report", "(pas encore de notes)": "(no notes yet)",
    // notes folder (Settings > General)
    "Dossier de tes notes": "Your notes folder",
    "Tes notes de réunion (texte, transcription et audio) sont enregistrées sur ton ordinateur, dans ce dossier. Un sous-dossier par note.": "Your meeting notes (text, transcript and audio) are saved on your computer, in this folder. One subfolder per note.",
    "Parcourir…": "Browse…", "Déplacer mes notes existantes dans le nouveau dossier": "Move my existing notes to the new folder",
    "Utiliser ce dossier": "Use this folder", "Ouvrir le dossier": "Open folder", "Revenir au dossier par défaut": "Back to the default folder",
    "✓ Dossier enregistré.": "✓ Folder saved.", "C'est déjà le dossier utilisé.": "This is already the folder in use.",
    "Choisis le dossier dans la fenêtre qui vient de s'ouvrir…": "Choose the folder in the window that just opened…",
    "Où Jarvis doit-il enregistrer tes notes ?": "Where should Jarvis save your notes?",
    "Tape le chemin complet du dossier, puis clique sur « Utiliser ce dossier ».": "Type the full path of the folder, then click “Use this folder”.",
    "Indique le chemin complet du dossier.": "Enter the full path of the folder.",
    "Jarvis ne peut pas écrire dans ce dossier. Choisis-en un autre.": "Jarvis can't write to this folder. Choose another one.",
    "Impossible d'enregistrer ce réglage.": "Couldn't save this setting.",
    // features that need Jarvis.exe (Windows only for now)
    "Montrer ton écran à Jarvis n'est disponible que sur Windows pour l'instant.": "Showing your screen to Jarvis is only available on Windows for now.",
    "L'enregistrement des réunions n'est disponible que sur Windows pour l'instant. Tu peux quand même écrire tes notes ici.": "Recording a meeting is only available on Windows for now. You can still type your notes here.",
  };
  // sentences with a variable part
  const RULES = [
    [/^Rappel prévu à (.+?) : (.+) \(fenêtre de Jarvis ouverte\)$/, "Reminder set for $1: $2 (Jarvis window open)"],
    [/^Rappel manqué : (.+)$/, "Missed reminder: $1"], [/^Rappel : (.+)$/, "Reminder: $1"], [/^Rappel (\d.+?) · (.+)$/, "Reminder $1 · $2"],
    [/^Minuteur lancé : (.+), (.+) min$/, "Timer started: $1, $2 min"],
    [/^C'est l'heure ! Le minuteur « (.+) » est terminé\.$/, "Time's up! The “$1” timer is done."],
    [/^Le minuteur « (.+) » s'est terminé pendant que la fenêtre était fermée\.$/, "The “$1” timer ended while the window was closed."],
    [/^Pomodoro lancé : (\d+) × (\d+) min de travail, (\d+) min de pause$/, "Pomodoro started: $1 × $2 min of work, $3 min break"],
    [/^Pomodoro (travail|pause) (\d+)\/(\d+) · (.+)$/, (m, a, b, c, d) => "Pomodoro " + (a === "travail" ? "work" : "break") + " " + b + "/" + c + " · " + d],
    [/^Pause de (\d+) minutes\. Lève-toi, respire\.$/, "$1-minute break. Stand up, breathe."],
    [/^On reprend : cycle (\d+) sur (\d+), (\d+) minutes de travail\.$/, "Back to it: cycle $1 of $2, $3 minutes of work."],
    [/^Pomodoro terminé : (\d+) cycles, bravo ! Fais une vraie pause\.$/, "Pomodoro done: $1 cycles, well done! Take a real break."],
    [/^Noté dans « (.+?) » : (.+)$/, "Noted in “$1”: $2"], [/^Note non enregistrée : (.+)$/, "Note not saved: $1"],
    [/^Retenu : (.+)$/, "Remembered: $1"], [/^Oublié : (.+)$/, "Forgotten: $1"], [/^Regardé : (.+)$/, "Looked at: $1"],
    [/^Action proposée : (.+)$/, "Suggested action: $1"], [/^Tâches Notion : (.+)$/, "Notion tasks: $1"],
    [/^✓ (\d+) tâches? créées? dans Notion( \((\d+) en échec\))?(, liées aux mêmes pages que la réunion)?\.?$/, (m, n, f, nf, l) => "✓ " + n + " task" + (n > 1 ? "s" : "") + " created in Notion" + (f ? " (" + nf + " failed)" : "") + (l ? ", linked to the same pages as the meeting." : ".")],
    [/^✓ Déjà envoyée le (.+?) · $/, "✓ Already sent on $1 · "], [/^✓ Réunion complétée dans Notion · $/, "✓ Meeting completed in Notion · "], [/^✓ Réunion créée dans Notion · $/, "✓ Meeting created in Notion · "],
    [/^✓ E-mail envoyé à (.+)\.$/, "✓ E-mail sent to $1."], [/^E-mail envoyé à (.+)\.$/, "E-mail sent to $1."], [/^Adresse invalide : (.+)$/, "Invalid address: $1"],
    [/^Ton rendez-vous « (.+) » commence à (.+)\.$/, "Your appointment “$1” starts at $2."], [/^Avec : (.+)$/, "With: $1"],
    [/^Agenda relié : (\d+) rendez-vous sur les 15 prochains jours\. Jarvis peut répondre à tes questions sur ton agenda\.$/, "Calendar linked: $1 appointments in the next 15 days. Jarvis can answer questions about your calendar."],
    [/^Agenda relié, mais illisible pour l'instant : (.+)$/, "Calendar linked, but unreadable for now: $1"],
    [/^Commencée le (.+) · (\d+) messages$/, "Started on $1 · $2 messages"], [/^Décroché (\d+) fois$/, "Distracted $1 times"],
    [/^(\d+)\/(\d+) étapes · (\d+) décrochages?$/, (m, a, b, c) => a + "/" + b + " steps · " + c + " distraction" + (c > 1 ? "s" : "")],
    [/^Ta clé se crée ici : (.+)$/, "Create your key here: $1"], [/^Adresse \(par défaut : (.+)\)$/, "Address (default: $1)"],
    [/^Compte rendu : (.+)$/, "Report: $1"],
    [/^Voici le compte rendu de notre réunion « (.+) » du (.+)\.$/, "Here is the report of our meeting “$1” on $2."],
    [/^Voici le compte rendu de notre réunion « (.+) »\.$/, "Here is the report of our meeting “$1”."],
    [/^Transcription en cours…(.*)$/, "Transcribing…$1"],
    [/^Enregistrement en cours : (.+?)\. L'audio est découpé en morceaux d'une minute\.$/, "Recording: $1. Audio is split into one-minute chunks."],
    [/^Outil ajouté, mais (.+)$/, "Tool added, but $1"], [/^E-mail de test envoyé à (.+) : vérifie ta boîte\.$/, "Test e-mail sent to $1: check your inbox."],
    [/^Enregistré · (.+)$/, "Saved · $1"],
    [/^Jarvis (\S*) · assistant vocal gratuit, tes données restent sur ton PC\.$/, "Jarvis $1 · free voice assistant, your data stays on your PC."],
    [/^Envoi impossible : (.+)$/, "Couldn't send: $1"], [/^Le serveur d'envoi refuse le message : (.+)$/, "The outgoing server refuses the message: $1"],
    [/^Brevo refuse (l'envoi|le contact) : (.+)$/, (m, a, b) => "Brevo refuses the " + (a === "l'envoi" ? "e-mail" : "contact") + ": " + b],
    [/^Je n'ai pas pu joindre Gemini\. (.*)$/, "I couldn't reach Gemini. $1"],
    [/^(✓ )?Tâche « (.+) » créée dans Notion\.$/, "$1Task “$2” created in Notion."], [/^(✓ )?Message publié sur (.+)\.$/, "$1Message posted on $2."],
    [/^(.+) ne reconnaît pas cette adresse : elle a peut-être été supprimée\. Recrée-la et rebranche l'outil\.$/, "$1 doesn't recognise this address: it may have been deleted. Create it again and set the tool up again."],
    [/^(.+) refuse le message \((\d+)\)(.*)$/, "$1 refuses the message ($2)$3"],
    [/^Le dossier choisi est introuvable \((.+)\) : tes notes vont dans le dossier par défaut en attendant\.$/, "The chosen folder can't be found ($1): your notes go to the default folder in the meantime."],
    [/^✓ Dossier enregistré · (\d+) note\(s\) déplacée\(s\)(?:, (\d+) laissée\(s\) à l'ancien endroit)?$/, (m, a, b) => "✓ Folder saved · " + a + " note(s) moved" + (b ? ", " + b + " left in the old place" : "")],
    [/^Modèles (.+)$/, "$1 models"], [/^Automatique \((.+)\)$/, "Automatic ($1)"],
  ];
  // French month/day names in dates built by the page are already localised through LOCALE.
  function tr(s) {
    if (LANG === "fr" || !s) return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const core = m[2];
    if (!core) return s;
    const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
    const pack = LANG !== "en" ? I18N_PACKS[LANG] : null;
    if (pack && own(pack.strings, core)) return m[1] + pack.strings[core] + m[3];
    // missing in this language: English
    if (own(EN, core)) return m[1] + EN[core] + m[3];
    // a pack's rules are keyed by the French pattern's source, so the patterns live only here
    for (const [re, rep] of RULES) if (re.test(core)) return m[1] + core.replace(re, pack && own(pack.rules, re.source) ? pack.rules[re.source] : rep) + m[3];
    return s;
  }
  window.tr = tr;
  if (LANG === "fr") return;

  // never translate the user's own content
  const SKIP = '[contenteditable], [data-noi18n], textarea, script, style, .msg.user, .msg.assistant, .home-title-text, .home-meta, #note-summary, #summary-body, #transcript, #memory-list, #drawer-list, #np-fields, #notion-fields, #notion-meetings, #notion-tasks, #tools-list .tool-item strong, #tools-list .tool-item div, #sv-items .sv-item, #note-answers-list, .agenda-item .agenda-title, #focus-task, .chip-mail, #tpl-list .tpl-name, #session-label';
  const ATTRS = ["placeholder", "title", "aria-label"];
  const skip = (el) => !el || (el.closest && el.closest(SKIP));
  // labels (placeholder, tooltip) are always interface text, even on a text box or inside the transcript;
  // only exact known sentences are replaced, so the user's own words are never touched
  const skipAttr = (el) => !!(el.closest && el.closest("[data-noi18n]"));
  function doText(n) {
    const p = n.parentElement;
    if (skip(p)) return;
    const t = tr(n.nodeValue);
    if (t !== n.nodeValue) n.nodeValue = t;
  }
  function doEl(el) {
    if (el.nodeType !== 1 || skipAttr(el)) return;
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } }
    if (skip(el)) return;   // option labels inside Notion lists etc. are the user's own names
    if (el.tagName === "OPTION") { const t = tr(el.text); if (t !== el.text) el.text = t; }
    if (el.tagName === "INPUT" && (el.type === "button" || el.type === "submit")) { const t = tr(el.value); if (t !== el.value) el.value = t; }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    doEl(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  function start() {
    walk(document.body);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "characterData") doText(m.target);
        else if (m.type === "attributes") doEl(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    // spoken sentences and alerts
    if (typeof window.speak === "function") { const o = window.speak; window.speak = (t) => o(tr(t)); }
    const al = window.alert; window.alert = (t) => al(tr(String(t)));
    const cf = window.confirm; window.confirm = (t) => cf(tr(String(t)));
    const pr = window.prompt; window.prompt = (t, d) => pr(tr(String(t)), d);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
