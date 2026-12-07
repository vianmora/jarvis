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
  // Outside Windows there is no Jarvis.exe: no assistant (it needs its screen capture), and the keys work in Jarvis's window only (#177).
  const WIN = !window.JARVIS_OS || window.JARVIS_OS === "win";
  if (!WIN) {
    ROWS.splice(2, 1);
    ROWS[0].desc = "Maintiens les touches pour parler à Jarvis, ou pour dicter dans la note ouverte.";
    ROWS[1].desc = "Jarvis t'écoute sans que tu tiennes les touches, ou dicte en continu dans la note ouverte.";
  }
  const SHOWN = { Ctrl: "Ctrl", Alt: "Alt", Shift: "Maj", Win: "Windows", Space: "Espace" };
  let state = { shortcuts: {}, defaults: {} };
  let capture = null;

  const label = (s) => (s ? s.split("+").map((k) => (window.macKey && window.macKey(k)) || t(SHOWN[k] || k)).join(" + ") : t("Désactivé"));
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

  // ---------- the shortcuts inside Jarvis's window, without Jarvis.exe (macOS, Linux: #177) ----------
  // A browser page cannot see the keyboard of other apps, so these work only while Jarvis's window is in front.
  // Same rules as the keyboard hook of Jarvis.exe (hold = talk, double press = hands-free, a press stops either),
  // and the same orders, posted to /api/hotkey: app.js gets them through its events exactly as from Jarvis.exe.
  const HOLD_MS = 250, DOUBLE_MS = 450;
  const IS_MOD = (k) => k === "Ctrl" || k === "Alt" || k === "Shift" || k === "Win";
  const L = { down: new Set(), combo: "", holding: false, used: false, lastTap: 0, continuous: false, timer: null };
  let queue = Promise.resolve();
  // in order: dictate-note must reach the page before dictate-start, ptt-start before ptt-stop
  const send = (action) => {
    queue = queue.then(() => fetch("/api/hotkey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }), signal: AbortSignal.timeout(5000) }).catch(() => {}));
  };
  const localOn = () => state.available === false && !!state.shortcuts.talk;
  function parsed(field) {
    const v = state.shortcuts[field];
    if (!v) return null;
    const keys = v.split("+");
    const double = keys.length > 1 && keys[keys.length - 1] === keys[keys.length - 2];
    if (double) keys.pop();
    return { keys, trigger: keys[keys.length - 1], double };
  }
  const sameKeys = (keys) => keys.length === L.down.size && keys.every((k) => L.down.has(k));
  const FIELDS = ["talk", "handsfree"];
  const matching = () => FIELDS.find((f) => { const p = parsed(f); return p && sameKeys(p.keys); }) || "";
  const partOfAny = () => FIELDS.some((f) => { const p = parsed(f); return p && [...L.down].every((k) => p.keys.includes(k)); });
  const inNote = () => !!(window.canDictateIntoNote && window.canDictateIntoNote());
  function setContinuous(on) {
    if (L.continuous === on) return;
    L.continuous = on;
    send(on ? "continuous-dictation-on" : "continuous-dictation-off");
  }
  function beginHold() {
    L.holding = true;
    if (inNote()) { send("dictate-note"); send("dictate-start"); } else send("ptt-start");
  }
  function endHold() {
    L.holding = false;
    send("ptt-stop");
  }
  function handsFree() {
    if (inNote()) { send("dictate-note"); setContinuous(true); } else send("handsfree-on");
  }
  // The flags of each event say which modifiers are really down: a key released while the window was elsewhere is dropped.
  // On a Mac, keys pressed with ⌘ send no keyup: they go when ⌘ does.
  function resync(e) {
    const flags = { Ctrl: e.ctrlKey, Alt: e.altKey, Shift: e.shiftKey, Win: e.metaKey };
    for (const k of [...L.down]) if (IS_MOD(k) && !flags[k]) L.down.delete(k);
    if (!e.metaKey && window.JARVIS_OS === "mac") for (const k of [...L.down]) if (!IS_MOD(k)) L.down.delete(k);
  }
  function reset() {
    clearTimeout(L.timer);
    if (L.holding) endHold();
    L.down.clear(); L.combo = ""; L.used = false; L.lastTap = 0;
  }
  window.addEventListener("keydown", (e) => {
    if (!localOn() || capture || e.repeat) return;
    const k = token(e) || (e.code ? "#" + e.code : "");
    if (!k) return;
    resync(e);
    if (L.down.has(k)) return;
    L.down.add(k);
    // any key added ends a hold in progress (the user went on to another shortcut)
    clearTimeout(L.timer);
    if (L.holding) endHold();
    L.combo = matching();
    if (!L.combo) { if (!partOfAny()) { L.used = true; L.lastTap = 0; } return; }
    L.used = false;
    // a new press of the talk or hands-free keys ends continuous dictation: neither a hold nor a tap
    if (L.continuous) { setContinuous(false); L.used = true; return; }
    if (L.combo === "talk") L.timer = setTimeout(() => { if (L.combo === "talk" && !L.used) beginHold(); }, HOLD_MS);
  }, true);
  window.addEventListener("keyup", (e) => {
    if (!localOn() || capture) return;
    const k = token(e) || (e.code ? "#" + e.code : "");
    if (!L.down.has(k)) { resync(e); return; }
    const pressed = L.combo, wasHold = L.holding;
    clearTimeout(L.timer);
    L.down.delete(k);
    L.combo = "";
    if (wasHold) endHold();
    if (L.used || wasHold || !pressed) {
      L.lastTap = 0;
      resync(e);
      if (!L.down.size) L.used = false;
      return;
    }
    const hf = parsed("handsfree"), talk = parsed("talk");
    const pressedKeys = (parsed(pressed) || talk).keys;
    const isHf = !!hf && hf.keys.length === pressedKeys.length && hf.keys.every((x) => pressedKeys.includes(x));
    // a short press of the talk or hands-free keys stops hands-free listening on the page
    if (pressed === "talk" || isHf) send("ctrlwin-tap");
    const now = Date.now();
    if (isHf && !hf.double) { L.lastTap = 0; handsFree(); }
    else if (isHf && k === hf.trigger && L.down.size === hf.keys.length - 1) {
      if (now - L.lastTap < DOUBLE_MS) { L.lastTap = 0; handsFree(); } else L.lastTap = now;
    } else L.lastTap = 0;
    resync(e);
    if (!L.down.size) L.used = false;
  }, true);
  window.addEventListener("blur", reset);

  // Loaded when Settings > Voix is shown, so a change made by hand in the file shows up.
  const sec = box.closest(".set-sec");
  if (sec) new MutationObserver(() => { if (!sec.hidden) load(); else stop(); }).observe(sec, { attributes: true, attributeFilter: ["hidden"] });
  load();
})();
