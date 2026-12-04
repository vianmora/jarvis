// Settings > AI > "Backup AIs": two ordered chains (dialog, meeting transcription).
// Each line is one provider with its key, its daily request cap (with today's count) and its checked models, in order.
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

  const KINDS = { chat: "Conversation", transcription: "Transcription des réunions" };
  const STT_NAMES = { local: "Sur ce PC (whisper.cpp)", custom: "Autre service compatible OpenAI" };

  function el(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "dataset") Object.assign(e.dataset, v);
      else if (k in e) e[k] = v;
      else e.setAttribute(k, v);
    }
    for (const c of kids) if (c != null) e.append(c);
    return e;
  }

  function mount(root, { onSaved } = {}) {
    let st = null;
    const lists = { chat: [], transcription: [] };
    const keys = {};
    const box = el("div", { className: "chain-ui" });
    root.appendChild(box);

    const nameOf = (kind, id) => {
      if (kind === "transcription" && STT_NAMES[id]) return STT_NAMES[id];
      const p = st.providers.find((x) => x.id === id);
      return p ? p.name : id;
    };
    const metaOf = (id) => st.providers.find((x) => x.id === id) || {};
    const hasKey = (kind, id) => (kind === "transcription" && id === "custom" ? st.hasTranscriptionKey : !!st.hasKey[id]);
    const keyId = (kind, id) => (kind === "transcription" && id === "custom" ? "transcription" : id);
    const available = (kind) => (kind === "transcription" ? st.transcriptionProviders : st.providers.map((p) => p.id));

    async function refresh() {
      const r = await api("GET", "/api/chain");
      if (r.error || !r.chat) { box.textContent = ""; box.append(el("p", { className: "muted", textContent: r.error || "Impossible de joindre le moteur de Jarvis." })); return; }
      st = r;
      lists.chat = r.chat.map((e) => ({ ...e }));
      lists.transcription = r.transcription.map((e) => ({ ...e }));
      render();
    }

    function render() {
      box.textContent = "";
      box.append(
        el("h4", { textContent: "IA de secours et plafonds" }),
        el("p", { className: "muted", textContent: "Jarvis essaie les IA dans l'ordre. Il passe à la suivante quand l'une est surchargée, a épuisé son quota, ne répond pas à temps ou a atteint ton plafond du jour (remis à zéro à minuit). Plafond vide = pas de plafond." }),
      );
      for (const kind of Object.keys(KINDS)) box.append(renderKind(kind));
      const msg = el("span", { className: "chain-msg" });
      const save = el("button", { type: "button", className: "pill-btn primary", textContent: "Enregistrer" });
      save.addEventListener("click", async () => {
        msg.className = "chain-msg muted"; msg.textContent = "Je vérifie…";
        const body = { keys: {} };
        for (const kind of Object.keys(KINDS)) body[kind] = lists[kind].map(({ provider, baseUrl, models, cap }) => ({ provider, baseUrl, models, cap }));
        for (const [k, v] of Object.entries(keys)) if (v.trim()) body.keys[k] = v.trim();
        const r = await api("PUT", "/api/chain", body);
        if (r.error) { msg.className = "chain-msg warn"; msg.textContent = r.error; return; }
        for (const k of Object.keys(keys)) delete keys[k];
        st = r;
        lists.chat = r.chat.map((e) => ({ ...e }));
        lists.transcription = r.transcription.map((e) => ({ ...e }));
        render();
        const m = box.querySelector(".chain-msg");
        m.className = "chain-msg ok-msg"; m.textContent = "✓ Enregistré.";
        if (onSaved) onSaved();
      });
      box.append(el("div", { className: "row save-row" }, msg, save));
    }

    function renderKind(kind) {
      const list = lists[kind];
      const sec = el("div", { className: "chain-kind" }, el("h5", { textContent: KINDS[kind] }));
      const ol = el("ol", { className: "chain-list" });
      list.forEach((entry, i) => ol.append(renderEntry(kind, entry, i)));
      sec.append(ol);
      const left = available(kind).filter((id) => !list.some((e) => e.provider === id));
      if (left.length) {
        const sel = el("select", { className: "chain-add-sel" });
        for (const id of left) sel.add(new Option(nameOf(kind, id), id));
        const add = el("button", { type: "button", className: "pill-btn", textContent: "Ajouter" });
        add.addEventListener("click", () => {
          const id = sel.value;
          const defs = (st.defaults[kind] || {})[id] || [];
          list.push({ provider: id, baseUrl: "", models: defs.slice(), cap: 0, used: 0 });
          render();
        });
        sec.append(el("div", { className: "row chain-add" }, sel, add));
      }
      return sec;
    }

    function renderEntry(kind, entry, i) {
      const list = lists[kind];
      const meta = metaOf(entry.provider);
      const li = el("li", { className: "chain-entry" });
      const move = (d) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; render(); };
      const up = el("button", { type: "button", className: "chain-btn", title: "Monter", textContent: "↑", disabled: i === 0 });
      const down = el("button", { type: "button", className: "chain-btn", title: "Descendre", textContent: "↓", disabled: i === list.length - 1 });
      const del = el("button", { type: "button", className: "chain-btn", title: "Retirer", textContent: "✕", disabled: list.length === 1 });
      up.addEventListener("click", () => move(-1));
      down.addEventListener("click", () => move(1));
      del.addEventListener("click", () => { list.splice(i, 1); render(); });
      li.append(el("div", { className: "chain-head" },
        el("span", { className: "chain-rank", textContent: String(i + 1) }),
        el("strong", { className: "chain-name", textContent: nameOf(kind, entry.provider) }),
        up, down, del));

      const fields = el("div", { className: "chain-fields" });
      if (entry.provider !== "local" && entry.provider !== "ollama") {
        const k = keyId(kind, entry.provider);
        const input = el("input", { type: "password", autocomplete: "off", spellcheck: false, className: "chain-key",
          placeholder: hasKey(kind, entry.provider) ? "Clé enregistrée (colles-en une autre pour la remplacer)" : meta.keyOptional ? "Clé d'API (si le service en demande une)" : "Colle ta clé d'API" });
        input.value = keys[k] || "";
        input.addEventListener("input", () => { keys[k] = input.value; });
        fields.append(input);
        if (meta.keyHelp && !hasKey(kind, entry.provider)) {
          fields.append(el("a", { href: meta.keyHelp, target: "_blank", rel: "noopener", className: "chain-keyhelp", textContent: "Obtenir une clé" }));
        }
      }
      if (entry.provider === "custom" || entry.provider === "ollama") {
        const url = el("input", { type: "url", className: "chain-url", placeholder: meta.defaultUrl ? "Adresse (par défaut : " + meta.defaultUrl + ")" : "Adresse du service, par exemple https://…/v1" });
        url.value = entry.baseUrl || "";
        url.addEventListener("input", () => { entry.baseUrl = url.value.trim(); });
        fields.append(url);
      }
      const cap = el("input", { type: "number", min: "0", step: "1", className: "chain-cap", placeholder: "Aucun" });
      cap.value = entry.cap ? String(entry.cap) : "";
      const count = el("span", { className: "chain-count", dataset: { noi18n: "" } });
      const showCount = () => { count.textContent = entry.cap ? `${entry.used || 0} / ${entry.cap}` : String(entry.used || 0); count.classList.toggle("full", !!entry.cap && (entry.used || 0) >= entry.cap); };
      cap.addEventListener("input", () => { const n = Math.floor(Number(cap.value)); entry.cap = n > 0 ? n : 0; showCount(); });
      showCount();
      fields.append(el("label", { className: "chain-caprow" }, el("span", { textContent: "Plafond par jour" }), cap),
        el("span", { className: "chain-used" }, count, el("span", { className: "muted", textContent: " requêtes aujourd'hui" })));
      li.append(fields);
      if (entry.provider !== "local") li.append(renderModels(kind, entry));
      return li;
    }

    // Checked models first, in the order they will be tried; the others below, to tick.
    function renderModels(kind, entry) {
      const d = el("details", { className: "chain-models" });
      const sum = el("summary", { textContent: "Modèles" });
      const chosen = el("span", { className: "chain-chosen", dataset: { noi18n: "" } });
      const showChosen = () => { chosen.textContent = entry.models.length ? " · " + entry.models.join(", ") : ""; };
      showChosen();
      sum.append(chosen);
      d.append(sum);
      const body = el("div", { className: "chain-models-body" });
      d.append(body);
      let offered = null;
      const draw = () => {
        body.textContent = "";
        if (!entry.models.length) body.append(el("p", { className: "muted", textContent: "Aucun modèle coché : Jarvis choisit tout seul." }));
        const all = [...entry.models, ...(offered || []).map((m) => m.id).filter((id) => !entry.models.includes(id))];
        for (const id of all) {
          const on = entry.models.includes(id);
          const box2 = el("input", { type: "checkbox", checked: on });
          box2.addEventListener("change", () => {
            entry.models = box2.checked ? [...entry.models, id] : entry.models.filter((m) => m !== id);
            showChosen(); draw();
          });
          const row = el("div", { className: "chain-model" + (on ? " on" : "") }, el("label", {}, box2, el("span", { textContent: id, dataset: { noi18n: "" } })));
          if (on && entry.models.indexOf(id) > 0) {
            const upb = el("button", { type: "button", className: "chain-btn", title: "Essayer avant", textContent: "↑" });
            upb.addEventListener("click", () => { const j = entry.models.indexOf(id); [entry.models[j - 1], entry.models[j]] = [entry.models[j], entry.models[j - 1]]; showChosen(); draw(); });
            row.append(upb);
          }
          body.append(row);
        }
      };
      d.addEventListener("toggle", async () => {
        if (!d.open || offered) return;
        body.textContent = "";
        body.append(el("p", { className: "muted", textContent: "Je cherche les modèles…" }));
        const q = new URLSearchParams({ kind, provider: entry.provider, baseUrl: entry.baseUrl || "" });
        const r = await api("GET", "/api/chain/models?" + q);
        offered = r.models || [];
        draw();
        if (r.error) body.prepend(el("p", { className: "warn", textContent: r.error }));
      });
      draw();
      return d;
    }

    refresh();
    return { refresh };
  }

  window.ChainUi = { mount };
})();
