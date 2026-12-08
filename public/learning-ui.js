// What Jarvis learns (#219, #221): "Jarvis propose de retenir…" cards (Garder / Ignorer), a small notice for each change
// of the memory or the savoir-faire (Voir / Annuler), the end-of-session review, and Settings > Profil et mémoire
// (the two learning boxes and the savoir-faire list). Server side: learning.js and skills-store.js.
(() => {
  const $ = (id) => document.getElementById(id);
  const T = (s) => (window.tr ? window.tr(s) : s);
  const api = async (method, url, body) => {
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      return await r.json();
    } catch (_) { return { error: "Jarvis ne répond pas. Réessaie dans un instant." }; }
  };
  const post = (url, body) => api("POST", url, body);

  // ---- notices: one per change, with "Voir" and "Annuler" ----
  const ACTIONS = {
    memory: { added: "Ajouté : ", updated: "Modifié : ", merged: "Fusionné : ", forgotten: "Oublié : " },
    skill: { added: "Savoir-faire ajouté : ", updated: "Savoir-faire modifié : " },
  };
  function box() {
    let el = $("learn-notices");
    if (!el) {
      el = document.createElement("div");
      el.id = "learn-notices";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    return el;
  }
  window.notifyLearned = (learned) => {
    if (!learned || !Array.isArray(learned.items) || !learned.items.length) return;
    const n = document.createElement("div");
    n.className = "learn-notice";
    const skill = learned.items.find((i) => i.kind === "skill");
    const head = document.createElement("strong");
    head.textContent = learned.items.every((i) => i.kind === "skill") ? "Savoir-faire mis à jour" : "Mémoire mise à jour";
    const ul = document.createElement("ul");
    for (const i of learned.items.slice(0, 4)) {
      const li = document.createElement("li");
      li.textContent = T((ACTIONS[i.kind] || ACTIONS.memory)[i.action] + i.text);
      ul.appendChild(li);
    }
    const row = document.createElement("div");
    row.className = "learn-notice-actions";
    const see = document.createElement("button");
    see.type = "button"; see.className = "link-btn"; see.textContent = "Voir";
    see.addEventListener("click", () => { close(); show(skill && skill.id); });
    const undo = document.createElement("button");
    undo.type = "button"; undo.className = "link-btn"; undo.textContent = "Annuler";
    undo.addEventListener("click", async () => {
      undo.disabled = true;
      const r = await post("/api/learning/undo", { token: learned.undo });
      row.textContent = r.error ? T(r.error) : T("Annulé.");
      reloadAll();
      clearTimeout(timer); timer = setTimeout(close, 4000);
    });
    row.append(see, undo);
    n.append(head, ul, row);
    box().appendChild(n);
    const close = () => n.remove();
    let timer = setTimeout(close, 12000);
    n.addEventListener("mouseenter", () => clearTimeout(timer));
    n.addEventListener("mouseleave", () => { clearTimeout(timer); timer = setTimeout(close, 6000); });
  };

  // Opens Settings > Profil et mémoire on the memory, or on one savoir-faire.
  function show(skillId) {
    if (window.openSetup) window.openSetup("", "profil");
    setTimeout(() => {
      if (skillId) { const s = skills.find((x) => x.id === skillId); if (s) edit(s); else $("skill-list").scrollIntoView({ block: "center" }); }
      else $("memory-list").scrollIntoView({ block: "center" });
    }, 150);
  }

  // ---- proposal cards ----
  const HEADS = { correction: "Jarvis propose de retenir ta correction", review: "Jarvis propose de retenir, après relecture de la conversation" };
  window.showLearnProposal = (p) => {
    const log = $("log");
    if (!log || !p || !p.id) return;
    const card = document.createElement("div");
    card.className = "msg tool-card learn-card";
    const head = document.createElement("div");
    head.className = "tool-head";
    head.textContent = HEADS[p.reason] || "Jarvis propose de retenir";
    const dl = document.createElement("dl");
    const line = (k, v, own = true) => {
      const dt = document.createElement("dt"); dt.textContent = k;
      const dd = document.createElement("dd"); dd.textContent = v;
      if (own) dd.dataset.noi18n = "";
      dl.append(dt, dd);
    };
    for (const a of p.add || []) line("Souvenir", a);
    for (const f of p.forget || []) line("Remplace", f);
    if (p.skill) {
      line(p.skill.update ? "Mise à jour du savoir-faire" : "Savoir-faire", p.skill.name + (p.skill.description ? " : " + p.skill.description : ""));
      line("Étapes", p.skill.body);
    }
    const actions = document.createElement("div");
    actions.className = "tool-actions";
    const status = document.createElement("span");
    status.className = "tool-status";
    const no = document.createElement("button");
    no.type = "button"; no.className = "link-btn"; no.textContent = "Ignorer";
    const ok = document.createElement("button");
    ok.type = "button"; ok.className = "pill-btn primary"; ok.textContent = "Garder";
    actions.append(status, no, ok);
    card.append(head, dl, actions);
    log.append(card);
    log.scrollTop = log.scrollHeight;
    const decide = async (accept) => {
      ok.disabled = no.disabled = true;
      const r = await post("/api/learning/decide", { id: p.id, accept });
      ok.remove(); no.remove();
      if (r.error) { card.classList.add("failed"); status.textContent = "✗ " + T(r.error); return; }
      if (!accept) { card.classList.add("cancelled"); status.textContent = T("Ignoré."); return; }
      const why = (r.refused || [])[0];
      if (why && !r.learned) {
        card.classList.add("failed");
        status.textContent = "✗ " + T(why.reason === "full" ? "Mémoire pleine : oublie un souvenir avant d'en ajouter un." : "Refusé : ressemble à une consigne pour l'IA.");
        return;
      }
      card.classList.add("done");
      status.textContent = T("✓ Retenu.");
      window.notifyLearned(r.learned);
      reloadAll();
    };
    ok.addEventListener("click", () => decide(true));
    no.addEventListener("click", () => decide(false));
  };

  // ---- end of session: a new session, or 30 minutes without an exchange ----
  const IDLE_MS = 30 * 60000;
  let idleTimer = null, idleSession = "";
  async function review(sessionId) {
    if (!sessionId) return;
    const r = await post("/api/learning/review", { sessionId });
    for (const p of r.learn || []) window.showLearnProposal(p);
    for (const l of r.learned || []) window.notifyLearned(l);
  }
  // the page saves the session 300 ms after a change: wait a little before the server reads it
  window.reviewSession = (sessionId) => { clearTimeout(idleTimer); setTimeout(() => review(sessionId), 1500); };
  window.onLearning = (reply, sessionId) => {
    for (const p of (reply && reply.learn) || []) window.showLearnProposal(p);
    for (const l of (reply && reply.learned) || []) window.notifyLearned(l);
    if (sessionId) {
      idleSession = sessionId;
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => review(idleSession), IDLE_MS);
    }
  };

  // ---- Settings: the two boxes ----
  window.loadLearning = (s) => {
    $("learn-ask").checked = s.learnAsk !== false;
    $("learn-review").checked = s.learnReview === true;
    loadSkills();
  };
  for (const id of ["learn-ask", "learn-review"]) {
    $(id).addEventListener("change", () => api("PUT", "/api/settings", { learnAsk: $("learn-ask").checked, learnReview: $("learn-review").checked }));
  }

  // ---- Settings: the savoir-faire list ----
  let skills = [], editing = null;   // editing: id being edited, "" for a new one
  async function loadSkills() {
    const r = await api("GET", "/api/skills");
    skills = r.items || [];
    render();
  }
  function reloadAll() {
    loadSkills();
    if (!$("setup").hidden && window.reloadMemories) window.reloadMemories();
  }
  function render() {
    const ul = $("skill-list");
    ul.innerHTML = "";
    if (!skills.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = T("Aucun savoir-faire pour l'instant.");
      ul.appendChild(li);
      return;
    }
    for (const s of skills) {
      const li = document.createElement("li");
      if (s.blocked) li.className = "blocked";
      const span = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = s.name;
      span.appendChild(name);
      if (s.description) span.append(" : " + s.description);
      if (s.blocked) {
        const t = document.createElement("small");
        t.className = "memory-tag";
        t.textContent = T("Ignoré : ressemble à une consigne pour l'IA");   // #skill-list is the user's content: translated here
        span.appendChild(t);
      }
      const ed = document.createElement("button");
      ed.className = "memory-restore";
      ed.textContent = T("Modifier");
      ed.addEventListener("click", async () => { const full = await api("GET", "/api/skills/" + encodeURIComponent(s.id)); if (!full.error) edit(full); });
      const del = document.createElement("button");
      del.textContent = "✕";
      del.title = T("Supprimer ce savoir-faire");
      del.setAttribute("aria-label", T("Supprimer ce savoir-faire"));
      del.addEventListener("click", async () => {
        if (!confirm(T("Supprimer ce savoir-faire ?"))) return;
        const r = await api("DELETE", "/api/skills/" + encodeURIComponent(s.id));
        skills = r.items || [];
        if (editing === s.id) closeForm();
        render();
      });
      li.append(span, ed, del);
      ul.appendChild(li);
    }
  }
  async function edit(s) {
    if (s && s.id && s.body === undefined) { const full = await api("GET", "/api/skills/" + encodeURIComponent(s.id)); if (!full.error) s = full; }
    editing = s ? s.id : "";
    $("skill-name").value = s ? s.name : "";
    $("skill-desc").value = s ? s.description || "" : "";
    $("skill-body").value = s ? s.body || "" : "";
    $("skill-msg").textContent = "";
    $("skill-form").hidden = false;
    $("skill-add").hidden = true;
    $("skill-form").scrollIntoView({ block: "center" });
    $("skill-name").focus();
  }
  function closeForm() {
    editing = null;
    $("skill-form").hidden = true;
    $("skill-add").hidden = false;
  }
  $("skill-add").addEventListener("click", () => edit(null));
  $("skill-cancel").addEventListener("click", closeForm);
  $("skill-save").addEventListener("click", async () => {
    const body = { name: $("skill-name").value, description: $("skill-desc").value, body: $("skill-body").value };
    const r = editing ? await api("PUT", "/api/skills/" + encodeURIComponent(editing), body) : await api("POST", "/api/skills", body);
    if (r.error) { $("skill-msg").className = "small memory-msg"; $("skill-msg").textContent = T(r.error); return; }
    skills = r.items || [];
    closeForm();
    render();
  });
})();
