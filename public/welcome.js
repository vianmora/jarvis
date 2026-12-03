// Guided first launch: language, browser check, free Gemini key, microphone, voice test.
// Shown once, on a fresh install (no key yet); it can be replayed from Settings > General.
// Texts are written in French like the rest of the page: i18n.js translates them.
(function () {
  const $ = (id) => document.getElementById(id);
  const box = $("welcome");
  if (!box) return;
  const STEPS = ["lang", "key", "mic", "voice"];
  const store = (v) => localStorage.setItem("jarvis.welcome", v);
  const OS = /Win/i.test(navigator.platform) ? "win" : /Mac/i.test(navigator.platform) ? "mac" : "linux";
  const SRC = window.SpeechRecognition || window.webkitSpeechRecognition;
  let micStream = null, micTimer = null, audioCtx = null, testRec = null;

  // ---------- navigation ----------
  function show(step) {
    if (!STEPS.includes(step)) step = "lang";
    store(step);
    box.hidden = false;
    document.documentElement.classList.add("welcoming");   // the update card waits until the guide is closed
    for (const s of box.querySelectorAll(".wel-step")) s.hidden = s.dataset.step !== step;
    box.querySelectorAll(".wel-dots li").forEach((li, i) => li.classList.toggle("on", i <= STEPS.indexOf(step)));
    if (step !== "mic") stopMic();
    if (step === "lang") checkBrowser();
    if (step === "voice") checkVoices();
  }
  function close() {
    stopMic();
    if (testRec) { try { testRec.abort(); } catch (_) {} testRec = null; }
    store("done");
    box.hidden = true;
    document.documentElement.classList.remove("welcoming");
  }
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (b) show(b.dataset.go);
  });
  $("wel-x").addEventListener("click", close);
  $("wel-finish").addEventListener("click", close);
  if ($("welcome-again")) $("welcome-again").addEventListener("click", () => { $("setup").hidden = true; show("lang"); });

  // ---------- 1. language (and browser) ----------
  const sel = $("wel-lang");
  for (const code of Object.keys(LANGS)) {
    const o = document.createElement("option");
    o.value = code;
    o.textContent = LANGS[code].name;
    sel.appendChild(o);
  }
  sel.value = LANG;
  async function setLanguage(l) {
    if (!Object.prototype.hasOwnProperty.call(LANGS, l) || l === LANG) return;
    try { await fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: l }) }); } catch (_) {}
    localStorage.setItem("jarvis.lang", l);
    localStorage.removeItem("jarvis.voice");
    location.reload();
  }
  sel.addEventListener("change", () => setLanguage(sel.value));
  function browserLanguage() {
    for (const l of navigator.languages || [navigator.language || ""]) {
      const code = String(l).slice(0, 2).toLowerCase();
      if (Object.prototype.hasOwnProperty.call(LANGS, code)) return code;
    }
    return null;
  }
  function checkBrowser() {
    const brands = ((navigator.userAgentData && navigator.userAgentData.brands) || []).map((b) => b.brand).join(" ");
    const chromeOrEdge = /Google Chrome|Microsoft Edge/.test(brands);
    const msg = $("wel-browser");
    msg.hidden = false;
    $("wel-chrome").hidden = true;
    if (!SRC) {
      msg.className = "wel-alert";
      msg.textContent = "Ce navigateur ne sait pas reconnaître la voix. Installe Google Chrome (gratuit), puis rouvre Jarvis : il s'ouvrira tout seul dans Chrome. En attendant, tu peux écrire à Jarvis.";
      $("wel-chrome").hidden = false;
    } else if (brands && !chromeOrEdge) {
      msg.className = "wel-alert";
      msg.textContent = "Ce navigateur ressemble à Chrome, mais sa reconnaissance vocale risque de ne pas marcher. Google Chrome est recommandé.";
      $("wel-chrome").hidden = false;
    } else {
      msg.hidden = true;
    }
  }

  // ---------- 2. free key ----------
  async function checkKeyWithGoogle(key) {
    // Asked straight from this page, so a mistyped key is caught now rather than at the first question.
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=" + encodeURIComponent(key));
      if (r.status === 400 || r.status === 401 || r.status === 403) return "bad";
      return "ok";
    } catch (_) { return "unknown"; }
  }
  $("wel-key-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = $("wel-key").value.trim();
    const msg = $("wel-key-msg");
    if (!key) { msg.className = "warn"; msg.textContent = "Colle d'abord ta clé dans la case."; return; }
    msg.className = "muted";
    msg.textContent = "Je vérifie ta clé auprès de Google…";
    const check = await checkKeyWithGoogle(key);
    if (check === "bad") { msg.className = "warn"; msg.textContent = "Google refuse l'accès avec cette clé. Vérifie qu'elle vient bien de Google AI Studio."; return; }
    try {
      const r = await (await fetch("/api/key", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key }) })).json();
      if (!r.ok) { msg.className = "warn"; msg.textContent = r.error || "Impossible d'enregistrer la clé."; return; }
    } catch (_) { msg.className = "warn"; msg.textContent = "Impossible de joindre le moteur de Jarvis."; return; }
    $("wel-key").value = "";
    msg.className = "ok-msg";
    msg.textContent = check === "ok" ? "✓ Clé vérifiée et enregistrée." : "✓ Clé enregistrée (pas de connexion Internet pour la vérifier).";
    $("wel-key-next").disabled = false;
  });

  // ---------- 3. microphone ----------
  function micHelp(err) {
    const name = err && err.name;
    if (name === "NotFoundError" || name === "OverconstrainedError") return "Aucun micro détecté. Branches-en un, puis réessaie.";
    if (name === "NotReadableError" || name === "AbortError") return "Ton micro est déjà utilisé par une autre application (Zoom, Teams…). Ferme-la, puis réessaie.";
    if (OS === "mac") return "Micro refusé. Sur Mac : ouvre Réglages Système > Confidentialité et sécurité > Micro, coche Google Chrome, puis réessaie.";
    if (OS === "win") return "Micro refusé. Sur Windows : ouvre Paramètres > Confidentialité et sécurité > Microphone, autorise les applications de bureau, puis réessaie.";
    return "Micro refusé. Autorise le micro pour Jarvis dans les paramètres du site (menu ⋮ de la fenêtre), puis réessaie.";
  }
  function stopMic() {
    clearInterval(micTimer);
    micTimer = null;
    if (micStream) { micStream.getTracks().forEach((t) => t.stop()); micStream = null; }
    if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
    $("wel-meter-bar").style.width = "0";
  }
  $("wel-mic-btn").addEventListener("click", async () => {
    const msg = $("wel-mic-msg");
    stopMic();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.className = "warn"; msg.textContent = "Ce navigateur ne sait pas reconnaître la voix. Installe Google Chrome (gratuit), puis rouvre Jarvis : il s'ouvrira tout seul dans Chrome. En attendant, tu peux écrire à Jarvis."; return; }
    msg.className = "muted";
    msg.textContent = "Clique sur « Autoriser » si ton navigateur te le demande.";
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      msg.className = "warn";
      msg.textContent = micHelp(err);
      $("wel-mic-btn").textContent = "Réessayer";
      return;
    }
    msg.className = "ok-msg";
    msg.textContent = "✓ Micro autorisé. Dis quelque chose : la barre doit bouger.";
    $("wel-mic-next").disabled = false;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const an = audioCtx.createAnalyser();
    an.fftSize = 512;
    audioCtx.createMediaStreamSource(micStream).connect(an);
    const data = new Uint8Array(an.fftSize);
    let heard = false;
    const started = Date.now();
    micTimer = setInterval(() => {
      an.getByteTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
      $("wel-meter-bar").style.width = Math.min(100, peak * 1.6) + "%";
      if (peak > 18 && !heard) { heard = true; msg.textContent = "✓ Je t'entends bien."; }
      if (Date.now() - started > 15000) {
        if (!heard) { msg.className = "warn"; msg.textContent = "Je n'entends rien. Vérifie que le bon micro est choisi et qu'il n'est pas coupé, puis réessaie."; }
        stopMic();
      }
    }, 80);
  });

  // ---------- 4. voice ----------
  function checkVoices() {
    const note = $("wel-voices");
    const look = () => {
      const none = !window.speechSynthesis || speechSynthesis.getVoices().length === 0;
      note.hidden = !none;
      if (none) note.textContent = OS === "linux"
        ? "Aucune voix n'est installée : Jarvis répondra par écrit. Pour l'entendre, installe le paquet « speech-dispatcher », puis rouvre Jarvis."
        : "Aucune voix n'est installée sur cet ordinateur : Jarvis répondra par écrit.";
    };
    setTimeout(look, 800);
    $("wel-hotkey").hidden = OS !== "win";
  }
  $("wel-hear").addEventListener("click", () => { if (typeof speak === "function") speak("Salut ! C'est Jarvis. Je suis là si tu as besoin de moi."); });
  $("wel-talk").addEventListener("click", () => {
    const msg = $("wel-talk-msg"), said = $("wel-said");
    said.textContent = "";
    if (!SRC) { msg.className = "warn"; msg.textContent = "Ce navigateur ne sait pas reconnaître la voix. Installe Google Chrome (gratuit), puis rouvre Jarvis : il s'ouvrira tout seul dans Chrome. En attendant, tu peux écrire à Jarvis."; return; }
    if (testRec) { try { testRec.abort(); } catch (_) {} }
    const r = new SRC();
    testRec = r;
    r.lang = SPEECH_LOCALE;
    r.interimResults = true;
    r.maxAlternatives = 1;
    let text = "", failed = false;
    r.onresult = (e) => { text = Array.from(e.results).map((x) => x[0].transcript).join(" "); said.textContent = text; };
    r.onerror = (e) => {
      failed = true;
      msg.className = "warn";
      msg.textContent = e.error === "no-speech" ? "Je n'ai rien entendu. Rapproche-toi du micro et réessaie."
        : e.error === "network" ? "La reconnaissance vocale a besoin d'Internet. Si tu es bien connecté, utilise Google Chrome : les autres navigateurs n'ont souvent pas la reconnaissance vocale de Google."
        : e.error === "audio-capture" ? "Aucun micro détecté. Branches-en un, puis réessaie."
        : e.error === "not-allowed" || e.error === "service-not-allowed" ? micHelp({ name: "NotAllowedError" })
        : "La reconnaissance vocale n'a pas marché. Réessaie dans un instant.";
    };
    r.onend = () => {
      if (testRec === r) testRec = null;
      if (failed) return;
      if (text.trim()) { msg.className = "ok-msg"; msg.textContent = "✓ J'ai bien entendu :"; }
      else { msg.className = "warn"; msg.textContent = "Je n'ai rien entendu. Rapproche-toi du micro et réessaie."; }
    };
    msg.className = "muted";
    msg.textContent = "Je t'écoute… dis une phrase.";
    try { r.start(); } catch (_) {}
  });

  // ---------- start ----------
  async function start() {
    const state = localStorage.getItem("jarvis.welcome");
    if (state === "done") return;
    let ready = true;
    try { const s = await (await fetch("/api/status")).json(); ready = s.ready !== undefined ? s.ready : s.hasKey; } catch (_) { return; }
    // already set up (an update, or a reinstall that kept the key): no tour
    if (ready && !state) { store("done"); return; }
    if (!state) {
      store("lang");
      const l = browserLanguage();
      if (l && l !== LANG) return setLanguage(l);   // reloads, then the tour starts in that language
    }
    if (ready) $("wel-key-next").disabled = false;
    show(state || "lang");
  }
  start();
})();
