// "Your AI" picker, shared by the first-launch guide and Settings > AI: presets first, then one choice per use.
// It always ends with where the voice, the conversations and the meeting audio go.
// Texts are written in French like the rest of the page: i18n.js translates them.
(function () {
  async function api(method, url, body) {
    try {
      const r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
      const data = await r.json().catch(() => ({}));
      if (!r.ok && !data.error) data.error = r.status === 404 ? "Cette version de Jarvis ne connaît pas encore ce réglage." : "Impossible de joindre le moteur de Jarvis.";
      return data;
    } catch (_) { return { error: "Impossible de joindre le moteur de Jarvis." }; }
  }

  // Scaleway's catalogue changes: the chat model is picked from what the key can see.
  const FRANCE = {
    scaleway: { provider: "custom", baseUrl: "https://api.scaleway.ai/v1", stt: "whisper-large-v3", chat: [/^mistral-small/, /^llama-3\.3-70b/, /^gpt-oss/], keyUrl: "https://console.scaleway.com/iam/api-keys" },
    mistral: { provider: "mistral", baseUrl: "https://api.mistral.ai/v1", stt: "voxtral-mini-latest", keyUrl: "https://console.mistral.ai/api-keys" },
  };
  // Providers that also transcribe audio, so one key covers the meetings too.
  const KEY_STT = { openai: { baseUrl: "https://api.openai.com/v1", model: "whisper-1" }, mistral: { baseUrl: FRANCE.mistral.baseUrl, model: FRANCE.mistral.stt }, groq: { baseUrl: "https://api.groq.com/openai/v1", model: "whisper-large-v3-turbo" } };

  const ZONES = {
    local: "Sur ton ordinateur",
    france: "En France (Scaleway)",
    europe: "En Europe (Mistral)",
    google: "Chez Google",
    openai: "Chez OpenAI (États-Unis)",
    anthropic: "Chez Anthropic (États-Unis)",
    openrouter: "Chez OpenRouter (États-Unis)",
    groq: "Chez Groq (États-Unis)",
    other: "Sur un autre service :",
    none: "Pas encore réglé",
  };
  const BADGES = {
    local: "Traitée en local", france: "Traitée en France", europe: "Traitée en Europe", google: "Traitée chez Google",
    openai: "Traitée chez OpenAI", anthropic: "Traitée chez Anthropic", openrouter: "Traitée chez OpenRouter", groq: "Traitée chez Groq", other: "Traitée hors de ton ordinateur",
  };
  const RANK = { local: 0, france: 1, europe: 2 };

  function zoneOfHost(host) {
    host = String(host || "").toLowerCase();
    if (!host || host === "localhost" || /^127\./.test(host) || host === "[::1]" || /^(10|192\.168)\./.test(host)) return "local";
    if (/(^|\.)scaleway\.(ai|com)$|(^|\.)scw\.cloud$/.test(host)) return "france";
    if (/(^|\.)mistral\.ai$/.test(host)) return "europe";
    if (/(^|\.)googleapis\.com$/.test(host)) return "google";
    if (/(^|\.)openai\.com$/.test(host)) return "openai";
    if (/(^|\.)anthropic\.com$/.test(host)) return "anthropic";
    if (/(^|\.)openrouter\.ai$/.test(host)) return "openrouter";
    if (/(^|\.)groq\.com$/.test(host)) return "groq";
    return "other";
  }
  const hostOf = (url) => { try { return new URL(url).hostname; } catch (_) { return ""; } };
  const zoneOfUrl = (url) => ({ zone: zoneOfHost(hostOf(url)), host: hostOf(url) });

  function zoneOf(use, st) {
    const e = st.engines;
    if (use === "chat") {
      const id = st.prov ? st.prov.provider : e.chat.provider;
      const base = st.prov ? st.prov.baseUrl : "";
      if (!e.chat.ready) return { zone: "none" };
      if (id === "gemini") return { zone: "google" };
      if (id === "ollama") return base ? zoneOfUrl(base) : { zone: "local" };
      if (id === "mistral") return { zone: "europe" };
      if (id === "custom") return zoneOfUrl(base);
      return { zone: id };
    }
    const x = e[use];
    if (!x.ready) return { zone: "none" };
    if (x.engine === "chrome" || x.engine === "gemini") return { zone: "google" };
    if (x.engine === "local") return { zone: "local" };
    return zoneOfUrl(x.baseUrl);
  }

  // Notes written before the engine choice existed were all transcribed by Gemini.
  function noteBadge(note) {
    const engines = note.engines && note.engines.length ? note.engines : note.chunks ? ["gemini"] : [];
    if (!engines.length) return null;
    const zones = [];
    for (const e of engines) {
      if (e === "local") zones.push("local");
      else if (e === "gemini") zones.push("google");
      else if (!(note.engineHosts || []).length) zones.push("other");
      else for (const h of note.engineHosts) zones.push(zoneOfHost(h));
    }
    const worst = zones.sort((a, b) => (RANK[b] ?? 9) - (RANK[a] ?? 9))[0];
    return { zone: worst, label: BADGES[worst] || BADGES.other };
  }

  function mount(root, { onChange, preset: initial } = {}) {
    root.appendChild(document.getElementById("ai-tpl").content.cloneNode(true));
    const q = (s) => root.querySelector(s);
    const qa = (s) => [...root.querySelectorAll(s)];
    const st = { engines: null, prov: null, machine: null, hasEngines: false };
    let preset = null, frChoice = "scaleway";
    const timers = {};
    let chatChoice = "gemini", chatTouched = false, ollamaAuto = false;

    const say = (panel, text, kind) => { const m = q(`[data-panel="${panel}"] .ai-msg`); m.className = "ai-msg " + (kind || "warn"); m.textContent = text; };
    const localAvailable = () => !!(st.engines && st.engines.local && st.engines.local.supported !== false && ((st.engines.local.models || []).length || st.engines.local.installed));
    const hasKey = (id) => !!(st.prov && st.prov.hasKey && st.prov.hasKey[id]);
    const providerMeta = (id) => (st.prov ? st.prov.providers.find((p) => p.id === id) : null) || {};

    // Rich dropdowns (rich-select.js): "configured" = key saved, local engine installed, Ollama running.
    const ollamaUp = () => !!((st.machine && st.machine.ollama && st.machine.ollama.running) || (st.prov && st.prov.provider === "ollama" && st.engines && st.engines.chat.ready));
    const sttReady = (use, v) => v === "chrome" ? true : v === "gemini" ? hasKey("gemini") : v === "local" ? !!(st.engines.local && st.engines.local.installed) : !!(st.engines[use] && st.engines[use].engine === "openai" && st.engines[use].hasKey);
    const rich = [];
    function enrich(sel, isConfigured, descriptions) {
      if (typeof window.richSelect !== "function" || sel._richSelect) return;
      rich.push(window.richSelect(sel, { brand: true, isConfigured, descriptions }));
    }

    async function refresh() {
      const [engines, prov] = await Promise.all([api("GET", "/api/engines"), api("GET", "/api/provider")]);
      st.prov = prov.providers ? prov : null;
      st.hasEngines = !!engines.transcription;
      if (st.hasEngines) st.engines = engines;
      else {
        const s = await api("GET", "/api/status");
        st.engines = { transcription: { engine: "gemini", ready: !!s.hasKey }, dictation: { engine: "chrome", ready: true }, chat: { provider: s.provider || "gemini", ready: !!s.ready } };
      }
      q('[data-preset="local"]').hidden = !localAvailable();
      q('[data-preset="france"]').hidden = !st.hasEngines;
      renderSummary();
      renderKeyPanel();
      renderCustom();
      renderGoogle();
      if (preset === "local") renderLocal();
      markCurrent();
      for (const r of rich) r.refresh(); // configuration status may have changed (key saved, engine installed)
      // push-to-talk in app.js reads the dictation engine only at load and when the window comes back
      if (typeof window.refreshSttEngine === "function") window.refreshSttEngine();
      if (onChange) onChange({ ready: st.engines.chat.ready, preset: detect() });
    }

    function detect() {
      const t = st.engines.transcription, d = st.engines.dictation;
      const c = st.prov ? st.prov.provider : st.engines.chat.provider, base = st.prov ? st.prov.baseUrl : "";
      if (t.engine === "local" && c === "ollama") return "local";
      if (t.engine === "openai" && c === "custom" && zoneOfHost(hostOf(base)) === "france" && zoneOfHost(hostOf(t.baseUrl)) === "france") return "france";
      if (t.engine === "openai" && c === "mistral" && zoneOfHost(hostOf(t.baseUrl)) === "europe") return "france";
      if (c === "gemini" && t.engine === "gemini" && d.engine === "chrome") return "google";
      if (c !== "gemini" && c !== "ollama" && d.engine === "chrome") return "key";
      return "custom";
    }
    function markCurrent() {
      const cur = st.engines.chat.ready ? detect() : "";
      for (const b of qa("[data-preset]")) b.classList.toggle("current", b.dataset.preset === cur);
    }

    function choose(p) {
      preset = p;
      for (const b of qa(".ai-preset")) { const on = b.dataset.preset === p; b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); }
      q(".ai-custom-btn").classList.toggle("on", p === "custom");
      for (const panel of qa(".ai-panel")) panel.hidden = panel.dataset.panel !== p;
      for (const m of qa(".ai-msg")) m.textContent = "";
      if (p === "local") loadMachine();
      else stopPolling();
    }
    root.addEventListener("click", (e) => { const b = e.target.closest("[data-preset]"); if (b) choose(b.dataset.preset); });

    function renderSummary() {
      let allLocal = true;
      for (const span of qa(".ai-zone")) {
        const z = zoneOf(span.dataset.zone, st);
        if (z.zone !== "local") allLocal = false;
        span.textContent = "";
        const tag = document.createElement("span");
        tag.className = "ai-tag z-" + (ZONES[z.zone] ? z.zone : "other");
        tag.textContent = ZONES[z.zone] || ZONES.other;
        span.appendChild(tag);
        if (z.zone === "other" && z.host) {
          const h = document.createElement("span");
          h.className = "ai-host";
          h.dataset.noi18n = "";
          h.textContent = z.host;
          span.appendChild(h);
        }
      }
      q(".ai-allhome").hidden = !allLocal;
    }

    // ---------- Google ----------
    function renderGoogle() {
      const inUse = hasKey("gemini") && st.engines.chat.ready && detect() === "google";
      q(".ai-gem-form input").placeholder = inUse ? "✓ Une clé est enregistrée. Colles-en une autre pour la remplacer." : hasKey("gemini") ? "Clé enregistrée : clique sur Vérifier pour l'utiliser" : "Colle ta clé ici";
    }
    async function checkKeyWithGoogle(key) {
      // Asked straight from this page, so a mistyped key is caught now rather than at the first question.
      try {
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=" + encodeURIComponent(key));
        if (r.status === 400 || r.status === 401 || r.status === 403) return "bad";
        return "ok";
      } catch (_) { return "unknown"; }
    }
    q(".ai-gem-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = q(".ai-gem-form input");
      const key = input.value.trim();
      if (!key && !hasKey("gemini")) return say("google", "Colle d'abord ta clé dans la case.");
      let check = "ok";
      if (key) {
        say("google", "Je vérifie ta clé auprès de Google…", "muted");
        check = await checkKeyWithGoogle(key);
        if (check === "bad") return say("google", "Google refuse l'accès avec cette clé. Vérifie qu'elle vient bien de Google AI Studio.");
        const r = await api("POST", "/api/key", { key });
        if (!r.ok) return say("google", r.error || "Impossible d'enregistrer la clé.");
      }
      const p = await api("PUT", "/api/provider", { provider: "gemini" });
      if (p.error) return say("google", p.error);
      if (st.hasEngines) await api("PUT", "/api/engines", { transcription: { engine: "gemini" }, dictation: { engine: "chrome" } });
      input.value = "";
      say("google", check === "unknown" ? "✓ Clé enregistrée (pas de connexion Internet pour la vérifier)." : key ? "✓ Clé vérifiée et enregistrée." : "✓ C'est réglé.", "ok-msg");
      refresh();
    });

    // ---------- on this computer ----------
    function stopPolling() { for (const k of Object.keys(timers)) { clearTimeout(timers[k]); delete timers[k]; } }
    function poll(name, fn, ms) { clearTimeout(timers[name]); timers[name] = setTimeout(async () => { if (await fn()) poll(name, fn, ms); else delete timers[name]; }, ms); }
    const gb = (mb) => (mb >= 1000 ? (Math.round(mb / 100) / 10).toLocaleString(LOCALE) + " Go" : Math.round(mb) + " Mo");
    const pct = (p) => (typeof p === "number" ? p : p && typeof p === "object" ? (p.percent ?? (p.total ? (p.done / p.total) * 100 : 0)) : 0);

    async function loadMachine() {
      const m = await api("GET", "/api/machine");
      if (m.error) return;
      st.machine = m;
      renderLocal();
      for (const r of rich) r.refresh(); // Ollama status
    }
    function renderLocal() {
      const m = st.machine, local = st.engines.local || {};
      if (m) {
        q(".ai-ram").textContent = m.ramGb + " Go";
        q(".ai-disk").textContent = m.freeDiskGb == null ? "?" : m.freeDiskGb + " Go";
        q(".ai-machine-warn").hidden = !(m.ramGb < 8);
      }
      const sel = q(".ai-local-model");
      const models = local.models || [];
      if (sel.options.length !== models.length) {
        sel.innerHTML = "";
        let best = models[0];
        for (const x of models) {
          const o = new Option(x.name || x.id, x.id);
          if (x.sizeMb) o.textContent += " · " + gb(x.sizeMb);
          sel.add(o);
          if (m && x.minRamGb && x.minRamGb <= m.ramGb && (!best.minRamGb || x.minRamGb >= best.minRamGb)) best = x;
        }
        if (models.some((x) => x.id === local.recommended)) best = models.find((x) => x.id === local.recommended);
        if (best) sel.value = local.model || best.id;
      }
      const picked = models.find((x) => x.id === sel.value);
      q(".ai-local-install").textContent = picked && picked.installed && local.installed ? "Utiliser ce modèle" : "Télécharger";
      q(".ai-local-install").hidden = !!(picked && local.installed && local.model === picked.id && st.engines.transcription.engine === "local");
      const installing = local.progress != null && !local.installed && !local.error;
      const meter = q(".ai-local-meter");
      meter.hidden = !installing;
      meter.firstElementChild.style.width = Math.min(100, pct(local.progress)) + "%";
      q(".ai-local-install").disabled = installing;
      const msg = q(".ai-local-msg");
      if (local.error) { msg.className = "ai-local-msg warn"; msg.textContent = local.error; }
      else if (installing) { msg.className = "ai-local-msg muted"; msg.textContent = local.progress.step === "program" ? "Téléchargement du programme… tu peux continuer pendant ce temps." : "Téléchargement en cours… tu peux continuer pendant ce temps."; }
      else if (local.installed && st.engines.transcription.engine === "local") { msg.className = "ai-local-msg ok-msg"; msg.textContent = "✓ Installé. Ta voix et tes réunions restent sur ton ordinateur."; }
      else { msg.className = "ai-local-msg muted"; msg.textContent = "Le modèle conseillé pour ton ordinateur est déjà choisi."; }

      // Ollama is for people who already run it: connected when found, never installed from here.
      const o = (m && m.ollama) || { running: false, models: [] };
      const usingOllama = st.prov && st.prov.provider === "ollama";
      if (m && o.running && o.models.length && !usingOllama && !ollamaAuto) { ollamaAuto = true; connectOllama("", o.models[0]); }
      q(".ai-chat-auto").hidden = !(usingOllama && st.engines.chat.ready);
      q(".ai-chat-pick").hidden = !m || (usingOllama && st.engines.chat.ready);
      q(".ai-chat-nomodel").hidden = !(o.running && !o.models.length);
      if (!chatTouched && st.prov) chatChoice = st.prov.provider === "ollama" ? "ollama" : st.prov.provider === "custom" && zoneOfHost(hostOf(st.prov.baseUrl)) === "france" ? "scaleway" : "gemini";
      for (const b of qa("[data-chat]")) b.classList.toggle("on", b.dataset.chat === chatChoice);
      for (const f of qa("[data-chat-form]")) f.hidden = f.dataset.chatForm !== chatChoice;
      for (const h of qa("[data-chat-help]")) h.hidden = h.dataset.chatHelp !== chatChoice;
      const stored = chatChoice === "gemini" ? hasKey("gemini") : chatChoice === "scaleway" && hasKey("custom") && zoneOfHost(hostOf(st.prov.baseUrl)) === "france";
      const keyInput = q(`[data-chat-form="${chatChoice}"] input[type="password"]`);
      if (keyInput) keyInput.placeholder = stored ? "Clé enregistrée : clique sur Vérifier pour l'utiliser" : "Colle ta clé ici";
    }
    const chatSay = (text, kind) => { const m = q(".ai-chat-msg"); m.className = "ai-chat-msg " + (kind || "warn"); m.textContent = text; };
    async function connectOllama(baseUrl, model) {
      chatSay("Je teste la connexion…", "muted");
      const p = await api("PUT", "/api/provider", { provider: "ollama", baseUrl });
      if (p.error) return chatSay(p.error);
      if (!model) { const { models = [] } = await api("GET", "/api/models"); model = models[0] && models[0].id; }
      if (model) await api("PUT", "/api/settings", { model });
      chatSay("✓ Prêt. Tes conversations restent sur ton ordinateur.", "ok-msg");
      refresh();
    }
    root.addEventListener("click", (e) => { const b = e.target.closest("[data-chat]"); if (b) { chatChoice = b.dataset.chat; chatTouched = true; q(".ai-chat-msg").textContent = ""; renderLocal(); } });
    for (const f of qa("[data-chat-form]")) f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = f.querySelector("input"), value = input.value.trim();
      if (chatChoice === "ollama") return connectOllama(/^http:\/\/(127\.0\.0\.1|localhost):11434\/v1$/.test(value) ? "" : value);
      chatSay("Je vérifie ta clé…", "muted");
      if (chatChoice === "gemini" && value) { const r = await api("POST", "/api/key", { key: value }); if (!r.ok) return chatSay(r.error || "Impossible d'enregistrer la clé."); }
      const f2 = FRANCE.scaleway;
      const p = await api("PUT", "/api/provider", chatChoice === "gemini" ? { provider: "gemini" } : { provider: f2.provider, baseUrl: f2.baseUrl, key: value });
      if (p.error) return chatSay(p.error);
      if (chatChoice === "scaleway") {
        const { models = [] } = await api("GET", "/api/models");
        const pick = f2.chat.map((re) => models.find((m) => re.test(m.id))).find(Boolean);
        if (pick) await api("PUT", "/api/settings", { model: pick.id });
      }
      input.value = "";
      chatSay("✓ C'est réglé.", "ok-msg");
      refresh();
    });

    q(".ai-local-install").addEventListener("click", async () => {
      const model = q(".ai-local-model").value;
      const r = await api("POST", "/api/local-engine/install", { model });
      const msg = q(".ai-local-msg");
      if (r.error) { msg.className = "ai-local-msg warn"; msg.textContent = r.error; return; }
      if (r.local) st.engines.local = r.local;
      renderLocal();
      poll("local", async () => {
        const e = await api("GET", "/api/engines");
        if (!e.local) return true;
        st.engines = e;
        renderLocal();
        if (e.local.progress) return true;
        if (e.local.installed && !e.local.error) {
          await api("PUT", "/api/engines", { transcription: { engine: "local" }, dictation: { engine: "local" }, localModel: model });
          refresh();
        }
        return false;
      }, 1000);
    });
    q(".ai-local-model").addEventListener("change", renderLocal);

    // ---------- hosted in France ----------
    function renderFrance() {
      for (const b of qa("[data-fr]")) b.classList.toggle("on", b.dataset.fr === frChoice);
      for (const p of qa("[data-fr-about]")) p.hidden = p.dataset.frAbout !== frChoice;
      q(".ai-fr-link").href = FRANCE[frChoice].keyUrl;
      const id = FRANCE[frChoice].provider;
      const stored = hasKey(id) && (id !== "custom" || zoneOfHost(hostOf(st.prov.baseUrl)) === "france");
      q(".ai-fr-form input").placeholder = stored ? "Clé enregistrée : clique sur Vérifier pour l'utiliser" : "Colle ta clé ici";
    }
    root.addEventListener("click", (e) => { const b = e.target.closest("[data-fr]"); if (b) { frChoice = b.dataset.fr; renderFrance(); } });
    q(".ai-fr-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = FRANCE[frChoice];
      const input = q(".ai-fr-form input");
      const key = input.value.trim();
      say("france", "Je vérifie ta clé…", "muted");
      const p = await api("PUT", "/api/provider", { provider: f.provider, baseUrl: f.provider === "custom" ? f.baseUrl : "", key });
      if (p.error) return say("france", p.error);
      if (f.chat) {
        const { models = [] } = await api("GET", "/api/models");
        const pick = f.chat.map((re) => models.find((m) => re.test(m.id))).find(Boolean);
        if (pick) await api("PUT", "/api/settings", { model: pick.id });
      }
      const use = { engine: "openai", baseUrl: f.baseUrl, model: f.stt };
      if (key) use.key = key;
      const r = await api("PUT", "/api/engines", { transcription: use, dictation: use });
      if (r.error) return say("france", r.error);
      input.value = "";
      say("france", "✓ C'est réglé : une seule clé pour tout.", "ok-msg");
      refresh();
    });
    renderFrance();

    // ---------- I already have a key ----------
    function renderKeyPanel() {
      if (!st.prov) return;
      const sel = q(".ai-key-provider");
      const keep = sel.value;
      if (!sel.options.length) {
        for (const p of st.prov.providers) if (p.id !== "gemini" && p.id !== "ollama") sel.add(new Option(p.name, p.id));
        sel.value = st.prov.providers.some((p) => p.id === st.prov.provider && p.id !== "gemini" && p.id !== "ollama") ? st.prov.provider : "openai";
        enrich(sel, (v) => hasKey(v));
      } else if (keep) sel.value = keep;
      const id = sel.value, p = providerMeta(id);
      q(".ai-key-url").hidden = !p.needsUrl;
      if (p.needsUrl && !q(".ai-key-url input").value && st.prov.provider === id) q(".ai-key-url input").value = st.prov.baseUrl || "";
      q(".ai-key-form input").placeholder = hasKey(id) ? "Clé enregistrée : clique sur Vérifier pour l'utiliser" : p.keyOptional ? "Clé d'API (si le service en demande une)" : "Colle ta clé d'API";
      const help = q(".ai-key-help");
      help.textContent = "";
      if (p.keyHelp) {
        help.append("Ta clé se crée ici : ");
        const a = document.createElement("a");
        a.href = p.keyHelp; a.target = "_blank"; a.rel = "noopener"; a.textContent = p.keyHelp.replace(/^https:\/\//, "");
        help.append(a, ". Elle reste sur ton PC (fichier privé). L'usage est facturé par le fournisseur.");
      } else if (id === "custom") help.textContent = "Tout service qui accepte le format d'OpenAI (LM Studio, Groq, DeepSeek, un serveur de ton entreprise…).";
    }
    q(".ai-key-provider").addEventListener("change", renderKeyPanel);
    q(".ai-key-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = q(".ai-key-provider").value;
      const input = q(".ai-key-form input");
      const key = input.value.trim();
      say("key", "Je vérifie ta clé…", "muted");
      const p = await api("PUT", "/api/provider", { provider: id, baseUrl: q(".ai-key-url input").value.trim(), key });
      if (p.error) return say("key", p.error);
      const stt = KEY_STT[id];
      if (stt && st.hasEngines) await api("PUT", "/api/engines", { transcription: { engine: "openai", baseUrl: stt.baseUrl, model: stt.model, ...(key ? { key } : {}) } });
      input.value = "";
      await refresh();
      say("key", st.engines.transcription.ready ? "✓ C'est réglé." : "✓ C'est réglé pour la conversation. Pour transcrire tes réunions, choisis un moteur dans « Personnaliser ».", "ok-msg");
    });

    // ---------- one choice per use ----------
    const useBox = (use) => q(`.ai-use[data-use="${use}"]`);
    function renderCustom() {
      const chatSel = useBox("chat").querySelector(".ai-c-engine");
      if (st.prov && !chatSel.options.length) {
        for (const p of st.prov.providers) chatSel.add(new Option(p.name, p.id));
        enrich(chatSel, (v) => (v === "ollama" ? ollamaUp() : hasKey(v)));
      }
      for (const use of ["dictation", "transcription"]) {
        const sel = useBox(use).querySelector(".ai-c-engine");
        enrich(sel, (v) => sttReady(use, v), { openai: "Un service avec ta clé d'API" });
        for (const o of sel.options) o.hidden = (o.value === "local" && !localAvailable()) || (o.value === "openai" && !st.hasEngines);
        const x = st.engines[use];
        sel.value = x.engine;
        const box = useBox(use);
        box.querySelector(".ai-c-url").value = x.baseUrl || "";
        box.querySelector(".ai-c-model").value = x.model || "";
        box.querySelector(".ai-c-key").placeholder = x.hasKey ? "Clé enregistrée (colles-en une autre pour la remplacer)" : "Clé d'API";
      }
      if (st.prov) { chatSel.value = st.prov.provider; useBox("chat").querySelector(".ai-c-url").value = st.prov.baseUrl || ""; }
      renderCustomFields();
    }
    function renderCustomFields() {
      for (const use of ["dictation", "transcription"]) useBox(use).querySelector(".ai-c-api").hidden = useBox(use).querySelector(".ai-c-engine").value !== "openai";
      const chat = useBox("chat").querySelector(".ai-c-engine").value, p = providerMeta(chat);
      const chatBox = useBox("chat");
      chatBox.querySelector(".ai-c-api").hidden = chat === "gemini";
      chatBox.querySelector(".ai-c-url-row").hidden = !(p.needsUrl || chat === "ollama");
      chatBox.querySelector(".ai-c-url").placeholder = p.defaultUrl ? "Adresse (par défaut : " + p.defaultUrl + ")" : "Adresse du service, par exemple https://…/v1";
      chatBox.querySelector(".ai-c-key-row").hidden = chat === "ollama";
      chatBox.querySelector(".ai-c-key").placeholder = hasKey(chat) ? "Clé enregistrée (colles-en une autre pour la remplacer)" : p.keyOptional ? "Clé d'API (si le service en demande une)" : "Colle ta clé d'API";
      const tr = useBox("transcription").querySelector(".ai-c-engine").value, di = useBox("dictation").querySelector(".ai-c-engine").value;
      q(".ai-c-gemini").hidden = hasKey("gemini") || (chat !== "gemini" && tr !== "gemini");
      q(".ai-c-localhint").hidden = !((tr === "local" || di === "local") && !(st.engines.local && st.engines.local.installed));
    }
    for (const s of qa(".ai-c-engine")) s.addEventListener("change", renderCustomFields);
    q(".ai-c-save").addEventListener("click", async () => {
      say("custom", "Je vérifie…", "muted");
      const gem = q(".ai-c-gemkey").value.trim();
      if (gem) { const r = await api("POST", "/api/key", { key: gem }); if (!r.ok) return say("custom", r.error || "Impossible d'enregistrer la clé."); }
      const chatBox = useBox("chat");
      const p = await api("PUT", "/api/provider", { provider: chatBox.querySelector(".ai-c-engine").value, baseUrl: chatBox.querySelector(".ai-c-url").value.trim(), key: chatBox.querySelector(".ai-c-key").value.trim() });
      if (p.error) return say("custom", p.error);
      if (st.hasEngines) {
        const body = {};
        for (const use of ["dictation", "transcription"]) {
          const box = useBox(use), engine = box.querySelector(".ai-c-engine").value;
          body[use] = { engine };
          if (engine === "openai") {
            body[use].baseUrl = box.querySelector(".ai-c-url").value.trim();
            body[use].model = box.querySelector(".ai-c-model").value.trim();
            const key = box.querySelector(".ai-c-key").value.trim();
            if (key) body[use].key = key;
          }
        }
        const r = await api("PUT", "/api/engines", body);
        if (r.error) return say("custom", r.error);
      }
      for (const i of qa('[data-panel="custom"] input[type="password"]')) i.value = "";
      say("custom", "✓ Enregistré.", "ok-msg");
      refresh();
    });

    refresh().then(() => choose(initial || (st.engines.chat.ready ? detect() : "google")));
    // jump to the "on your computer" choice with a given model selected (used by Settings > My computer)
    async function pickLocalModel(id) {
      await refresh();
      choose("local");
      await loadMachine();
      const sel = q(".ai-local-model");
      if (id && [...sel.options].some((o) => o.value === id)) { sel.value = id; renderLocal(); }
      sel.scrollIntoView({ block: "center" });
      sel.focus();
    }
    return { refresh, stop: stopPolling, pickLocalModel };
  }

  window.AiSetup = { mount, noteBadge, zoneOfHost };
})();
