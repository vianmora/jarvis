// Settings > Voix > Keyboard shortcuts: the keys of Jarvis.exe for talking, hands-free and the assistant.
// The keys are recorded here, in the page; the server checks them and writes raccourcis.json, which Jarvis.exe rereads.
(function () {
  const $ = (id) => document.getElementById(id);
  const t = (s) => (window.tr ? window.tr(s) : s);
  const box = $("shortcuts-box");
  if (!box) return;

  const ROWS = [
    { field: "talk", name: "Parler", desc: "Maintiens les touches pour parler à Jarvis, ou pour dicter dans la fenêtre où tu écris." },
    { field: "handsfree", name: "Mains libres", desc: "Dans Jarvis : il t'écoute sans que tu tiennes les touches. Dans une autre fenêtre : dictée continue.", canBeOff: true },
    { field: "assistant", name: "Assistant", desc: "Maintiens les touches et pose ta question : Jarvis regarde la fenêtre où tu es et te répond.", canBeOff: true,
      note: "Une capture de cette fenêtre part avec ta question à l'IA de « Conversation et synthèses ». Elle n'est pas enregistrée. Jarvis refuse les gestionnaires de mots de passe et la navigation privée ; évite quand même une fenêtre qui montre des données sensibles." },
  ];
  const SHOWN = { Ctrl: "Ctrl", Alt: "Alt", Shift: "Maj", Win: "Windows", Space: "Espace" };
  let state = { shortcuts: {}, defaults: {} };
  let capture = null;

  const label = (s) => (s ? s.split("+").map((k) => t(SHOWN[k] || k)).join(" + ") : t("Désactivé"));
  const msg = (text, ok) => { const m = $("shortcuts-msg"); m.className = ok ? "ok-msg" : "warn"; m.textContent = text; };

  function render() {
    box.innerHTML = "";
    for (const r of ROWS) {
      const row = document.createElement("div");
      row.style.cssText = "margin: 10px 0";
      const head = document.createElement("div");
      head.className = "row";
      head.style.cssText = "align-items: center; gap: 8px; flex-wrap: wrap";
      const name = document.createElement("strong");
      name.textContent = r.name;
      name.style.minWidth = "8em";
      const key = document.createElement("button");
      key.type = "button";
      key.className = "pill-btn";
      key.dataset.noi18n = "";
      const recording = capture && capture.field === r.field;
      key.textContent = recording ? (capture.seen.length ? label(capture.seen.join("+")) + " …" : t("Appuie sur les touches… (Échap pour annuler)")) : label(state.shortcuts[r.field]);
      key.setAttribute("aria-label", t("Changer le raccourci") + " : " + t(r.name));
      if (recording) key.classList.add("primary");
      key.addEventListener("click", () => (recording ? stop() : start(r.field)));
      head.append(name, key);
      if (state.shortcuts[r.field] !== state.defaults[r.field]) {
        const def = document.createElement("button");
        def.type = "button";
        def.className = "link-btn";
        def.textContent = "Par défaut";
        def.addEventListener("click", () => save(r.field, state.defaults[r.field]));
        head.append(def);
      }
      if (r.canBeOff && state.shortcuts[r.field]) {
        const off = document.createElement("button");
        off.type = "button";
        off.className = "link-btn";
        off.textContent = "Désactiver";
        off.addEventListener("click", () => save(r.field, ""));
        head.append(off);
      }
      const desc = document.createElement("p");
      desc.className = "muted small";
      desc.style.margin = "4px 0 0";
      desc.textContent = r.desc;
      row.append(head, desc);
      if (r.note) {
        const note = document.createElement("p");
        note.className = "muted small";
        note.style.margin = "4px 0 0";
        note.textContent = r.note;
        row.append(note);
      }
      box.append(row);
    }
  }

  async function load() {
    try {
      state = await (await fetch("/api/shortcuts")).json();
      $("shortcuts-na").hidden = state.available !== false;
      render();
    } catch (_) {}
  }

  async function save(field, value) {
    try {
      const r = await fetch("/api/shortcuts", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [field]: value }) });
      const d = await r.json();
      if (d.error) return msg(d.error, false);
      state.shortcuts = d.shortcuts;
      msg("✓ Raccourci enregistré.", true);
    } catch (_) {
      msg("Impossible d'enregistrer.", false);
    } finally {
      render();
    }
  }

  const pause = (on) => fetch("/api/shortcuts/pause", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) }).catch(() => {});

  function start(field) {
    stop();
    capture = { field, held: new Set(), released: new Set(), seen: [], trigger: "", double: false, bad: false };
    capture.timer = setTimeout(stop, 15000);
    msg("", true);
    pause(true);
    render();
  }

  function stop() {
    if (!capture) return;
    clearTimeout(capture.timer);
    capture = null;
    pause(false);
    render();
  }

  // e.code names the physical key, whatever the keyboard layout: "" for keys to ignore, null for keys not allowed.
  function token(e) {
    const c = e.code || "";
    let m;
    if (/^Control/.test(c)) return "Ctrl";
    if (/^Alt/.test(c)) return "Alt";
    if (/^Shift/.test(c)) return "Shift";
    if (/^(Meta|OS)/.test(c)) return "Win";
    if ((m = c.match(/^Key([A-Z])$/))) return m[1];
    if ((m = c.match(/^Digit([0-9])$/))) return m[1];
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(c)) return c;
    if (c === "Space") return "Space";
    if (!c || c === "Unidentified") return "";
    return null;
  }

  function finish() {
    const c = capture;
    stop();
    if (c.bad) return msg("Touche non prise en charge : utilise Ctrl, Alt, Maj, Windows, une lettre, un chiffre, Espace ou F1 à F24.", false);
    const keys = c.double ? [...c.seen.filter((k) => k !== c.trigger), c.trigger, c.trigger] : c.seen;
    save(c.field, keys.join("+"));
  }

  window.addEventListener("keydown", (e) => {
    if (!capture) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code === "Escape" && !capture.held.size) return stop();
    if (e.repeat) return;
    const k = token(e);
    if (k === "") return;
    if (k === null) { capture.bad = true; return; }
    if (capture.held.has(k)) return;
    // the same key pressed again while the others stay down: a double press
    if (capture.released.has(k) && capture.held.size) { capture.double = true; capture.trigger = k; }
    capture.held.add(k);
    if (!capture.seen.includes(k)) capture.seen.push(k);
    render();
  }, true);

  window.addEventListener("keyup", (e) => {
    if (!capture) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const k = token(e);
    if (!k) { if (k === null && !capture.held.size) finish(); return; }
    capture.held.delete(k);
    capture.released.add(k);
    if (!capture.held.size && (capture.seen.length || capture.bad)) finish();
  }, true);

  window.addEventListener("blur", stop);

  // Loaded when Settings > Voix is shown, so a change made by hand in the file shows up.
  const sec = box.closest(".set-sec");
  if (sec) new MutationObserver(() => { if (!sec.hidden) load(); else stop(); }).observe(sec, { attributes: true, attributeFilter: ["hidden"] });
  load();
})();
