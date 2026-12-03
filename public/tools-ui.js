{
  const $ = (id) => document.getElementById(id);

  async function api(method, url, body) {
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      return await r.json();
    } catch (_) { return { error: "Impossible de joindre le moteur de Jarvis." }; }
  }

  function render(d) {
    if (!d || !d.tools) return;
    const ul = $("tools-list");
    ul.innerHTML = "";
    if (!d.tools.length) {
      const li = document.createElement("li");
      li.className = "muted small";
      li.textContent = "Aucun outil branché pour l'instant.";
      ul.append(li);
    }
    for (const t of d.tools) {
      const li = document.createElement("li");
      li.className = "tool-item";
      const info = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = t.name;
      const meta = document.createElement("span");
      meta.className = "muted small";
      const kind = (d.kinds.find((k) => k.id === t.kind) || {}).label || t.kind;
      meta.textContent = " · " + kind + (t.ready ? "" : " · ⚠ " + (t.kind === "webhook" ? "adresse manquante" : "clé Brevo manquante"));
      const desc = document.createElement("div");
      desc.className = "muted small";
      desc.textContent = t.description || "";
      info.append(name, meta, desc);
      const del = document.createElement("button");
      del.type = "button";
      del.className = "link-btn danger-link";
      del.textContent = "Retirer";
      del.addEventListener("click", async () => {
        if (del.dataset.armed !== "1") { del.dataset.armed = "1"; del.textContent = "Confirmer"; return; }
        render(await api("DELETE", "/api/tools/" + encodeURIComponent(t.id)));
      });
      li.append(info, del);
      ul.append(li);
    }
    const sel = $("tool-kind");
    if (!sel.options.length) for (const k of d.kinds) sel.add(new Option(k.label, k.id));
    lastData = d;
    $("brevo-state").textContent = d.brevo.hasKey ? "✓ Clé Brevo enregistrée (cachée)." : "Pas encore de clé Brevo.";
    if (document.activeElement !== $("brevo-sender")) $("brevo-sender").value = d.brevo.senderEmail || "";
    if (document.activeElement !== $("brevo-sender-name")) $("brevo-sender-name").value = d.brevo.senderName || "";
    updateKind();
  }

  let lastData = null;
  function updateKind() {
    const k = $("tool-kind").value;
    $("tool-hook-fields").hidden = k !== "webhook";
    const hasBrevoTool = !!(lastData && lastData.tools.some((x) => x.kind.startsWith("brevo")));
    const adding = !$("tool-add").hidden;
    $("brevo-block").hidden = !(adding ? k.startsWith("brevo") : hasBrevoTool);
    if (!adding && hasBrevoTool) $("tool-add").parentNode.insertBefore($("brevo-block"), $("tool-add"));
    else if (adding) $("tool-add").insertBefore($("brevo-block"), $("tool-add").querySelector(".save-row"));
    if (k !== "webhook" && !$("tool-name").value) $("tool-name").value = k === "brevo-email" ? "Envoyer un e-mail" : "Ajouter un contact Brevo";
  }

  window.loadTools = async () => render(await api("GET", "/api/tools"));
  $("tool-kind").addEventListener("change", updateKind);
  $("tool-add-open").addEventListener("click", () => { $("tool-add").hidden = false; $("tool-add-open").hidden = true; updateKind(); $("tool-name").focus(); });
  $("tool-cancel").addEventListener("click", () => { $("tool-add").hidden = true; $("tool-add-open").hidden = false; $("tool-msg").textContent = ""; updateKind(); });
  $("tool-save").addEventListener("click", async () => {
    let r = await api("PUT", "/api/tools", { kind: $("tool-kind").value, name: $("tool-name").value, description: $("tool-desc").value, url: $("tool-url").value, method: $("tool-method").value });
    if (r.error) { $("tool-msg").textContent = r.error; return; }
    if ($("tool-kind").value.startsWith("brevo") && ($("brevo-key").value || $("brevo-sender").value)) {
      const b = await api("PUT", "/api/tools/brevo", { key: $("brevo-key").value, senderEmail: $("brevo-sender").value, senderName: $("brevo-sender-name").value });
      if (b.error) { $("tool-msg").textContent = "Outil ajouté, mais " + b.error.charAt(0).toLowerCase() + b.error.slice(1); }
      else { $("brevo-key").value = ""; r = b; }
    }
    if (!$("tool-msg").textContent) $("tool-msg").textContent = "";
    $("tool-name").value = $("tool-desc").value = $("tool-url").value = "";
    $("tool-add").hidden = true;
    $("tool-add-open").hidden = false;
    render(r);
  });
  $("brevo-save").addEventListener("click", async () => {
    const r = await api("PUT", "/api/tools/brevo", { key: $("brevo-key").value, senderEmail: $("brevo-sender").value, senderName: $("brevo-sender-name").value });
    $("brevo-msg").className = r.error ? "warn" : "ok-msg";
    $("brevo-msg").textContent = r.error || "✓ Enregistré";
    if (!r.error) { $("brevo-key").value = ""; render(r); }
  });
  window.loadTools();

  const LABELS = { to: "À", subject: "Objet", text: "Message", email: "E-mail", firstName: "Prénom", lastName: "Nom", listId: "Liste" };
  window.pendingToolConfirm = null;

  window.showToolProposal = (p) => {
    const log = $("log");
    const card = document.createElement("div");
    card.className = "msg tool-card";
    const head = document.createElement("div");
    head.className = "tool-head";
    head.textContent = "Action proposée : " + p.name;
    const dl = document.createElement("dl");
    for (const [k, v] of Object.entries(p.args || {})) {
      const dt = document.createElement("dt");
      dt.textContent = LABELS[k] || k;
      const dd = document.createElement("dd");
      dd.textContent = typeof v === "string" ? v : JSON.stringify(v);
      dl.append(dt, dd);
    }
    const actions = document.createElement("div");
    actions.className = "tool-actions";
    const no = document.createElement("button");
    no.type = "button"; no.className = "link-btn"; no.textContent = "Annuler";
    const ok = document.createElement("button");
    ok.type = "button"; ok.className = "pill-btn primary"; ok.textContent = "Confirmer";
    const status = document.createElement("span");
    status.className = "tool-status";
    actions.append(status, no, ok);
    card.append(head, dl, actions);
    log.append(card);
    log.scrollTop = log.scrollHeight;

    const finish = () => { ok.remove(); no.remove(); if (window.pendingToolConfirm === confirm) window.pendingToolConfirm = null; };
    const confirm = async () => {
      ok.disabled = no.disabled = true;
      status.textContent = "En cours…";
      const r = await api("POST", "/api/tools/run", { tool: p.tool, args: p.args });
      finish();
      card.classList.add(r.error ? "failed" : "done");
      status.textContent = r.error ? "✗ " + r.error : "✓ " + (r.message || "C'est fait.");
    };
    ok.addEventListener("click", confirm);
    no.addEventListener("click", () => { finish(); card.classList.add("cancelled"); status.textContent = "Annulé."; });
    window.pendingToolConfirm = confirm;
  };
}


{
  const $ = (id) => document.getElementById(id);
  const KEY = "jarvis.timers";
  let items = [];
  try { items = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (_) { items = []; }
  const save = () => localStorage.setItem(KEY, JSON.stringify(items));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const memo = (t) => (typeof addMsg === "function" ? addMsg("memo", t) : null);
  const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const hhmm = (t) => new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

  function chime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.35].forEach((d) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880; o.type = "sine";
        g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + d + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.3);
        o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.32);
      });
      setTimeout(() => ctx.close(), 1200);
    } catch (_) {}
  }
  // Wait for Jarvis to finish its sentence instead of cutting it off.
  function announce(text) {
    memo(text);
    chime();
    let tries = 0;
    const go = () => {
      if ((typeof speakingNow !== "undefined" && speakingNow) || (typeof busy !== "undefined" && busy)) { if (++tries < 40) return setTimeout(go, 1500); }
      if (typeof speak === "function") speak(text);
    };
    setTimeout(go, 600);
  }

  function render() {
    const box = $("timers");
    box.innerHTML = "";
    const now = Date.now();
    for (const it of items) {
      const chip = document.createElement("div");
      chip.className = "timer-chip " + it.type;
      const label = document.createElement("span");
      if (it.type === "reminder") label.textContent = "Rappel " + hhmm(it.at) + " · " + it.text;
      else if (it.type === "timer") label.textContent = it.label + " · " + mmss(it.at - now);
      else label.textContent = "Pomodoro " + (it.phase === "work" ? "travail" : "pause") + " " + it.cycle + "/" + it.cycles + " · " + mmss(it.at - now);
      label.title = label.textContent;
      const x = document.createElement("button");
      x.type = "button"; x.className = "timer-x"; x.textContent = "×"; x.title = "Annuler"; x.setAttribute("aria-label", "Annuler");
      x.addEventListener("click", () => { items = items.filter((i) => i.id !== it.id); save(); render(); });
      chip.append(label, x);
      box.append(chip);
    }
    box.hidden = !items.length;
  }

  function tick() {
    const now = Date.now();
    let changed = false;
    for (const it of [...items]) {
      if (it.at > now) continue;
      changed = true;
      const late = now - it.at > 120000;
      if (it.type === "reminder") { items = items.filter((i) => i !== it); announce((late ? "Rappel manqué : " : "Rappel : ") + it.text); }
      else if (it.type === "timer") { items = items.filter((i) => i !== it); announce(late ? "Le minuteur « " + it.label + " » s'est terminé pendant que la fenêtre était fermée." : "C'est l'heure ! Le minuteur « " + it.label + " » est terminé."); }
      else if (it.type === "pomodoro") {
        if (late) { items = items.filter((i) => i !== it); memo("Pomodoro interrompu (fenêtre fermée)."); continue; }
        if (it.phase === "work" && it.cycle >= it.cycles) { items = items.filter((i) => i !== it); announce("Pomodoro terminé : " + it.cycles + " cycles, bravo ! Fais une vraie pause."); }
        else if (it.phase === "work") { it.phase = "rest"; it.at = now + it.rest * 60000; announce("Pause de " + it.rest + " minutes. Lève-toi, respire."); }
        else { it.phase = "work"; it.cycle++; it.at = now + it.work * 60000; announce("On reprend : cycle " + it.cycle + " sur " + it.cycles + ", " + it.work + " minutes de travail."); }
      }
    }
    if (changed) save();
    render();
  }
  setInterval(tick, 1000);
  tick();

  window.handleJarvisAction = async (a) => {
    if (!a || !a.type) return;
    const now = Date.now();
    if (a.type === "reminder") { items.push({ id: uid(), type: "reminder", at: now + a.minutes * 60000, text: a.text }); memo("Rappel prévu à " + hhmm(now + a.minutes * 60000) + " : " + a.text + " (fenêtre de Jarvis ouverte)"); }
    else if (a.type === "timer") { items.push({ id: uid(), type: "timer", at: now + a.minutes * 60000, label: a.label }); memo("Minuteur lancé : " + a.label + ", " + a.minutes + " min"); }
    else if (a.type === "pomodoro") { items.push({ id: uid(), type: "pomodoro", at: now + a.work * 60000, phase: "work", cycle: 1, cycles: a.cycles, work: a.work, rest: a.rest }); memo("Pomodoro lancé : " + a.cycles + " × " + a.work + " min de travail, " + a.rest + " min de pause"); }
    else if (a.type === "note") {
      const inOpen = window.appendToOpenNote && window.appendToOpenNote(a.text);
      if (inOpen) memo("Noté dans « " + inOpen + " » : " + a.text);
      else {
        try {
          const r = await (await fetch("/api/quicknote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: a.text }) })).json();
          memo(r.error ? "Note non enregistrée : " + r.error : "Noté dans « " + r.title + " » : " + a.text);
          if (!r.error && window.refreshNotesList) window.refreshNotesList();
        } catch (_) { memo("Note non enregistrée (moteur injoignable)."); }
      }
    }
    else if (a.type === "tasks") {
      const card = document.createElement("div");
      card.className = "msg tool-card";
      const head = document.createElement("div");
      head.className = "tool-head";
      head.textContent = "Tâches Notion : " + a.title;
      card.append(head, window.buildTaskPicker(a.noteId, a.title, true));
      $("log").append(card);
      $("log").scrollTop = $("log").scrollHeight;
    }
    save(); render();
  };

  window.buildTaskPicker = (noteId, title, voiceConfirm) => {
    const box = document.createElement("div");
    box.className = "task-picker";
    const status = document.createElement("p");
    status.className = "np-msg";
    status.textContent = "Jarvis relit la réunion…";
    box.append(status);
    (async () => {
      let r;
      try { r = await (await fetch("/api/meeting/" + encodeURIComponent(noteId) + "/tasks/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })).json(); }
      catch (_) { r = { error: "Impossible de joindre le moteur de Jarvis." }; }
      if (r.error) { status.className = "np-msg warn"; status.textContent = r.error; return; }
      if (!r.tasks.length) { status.textContent = "Je ne vois aucune action à faire dans cette réunion."; return; }
      status.textContent = "Décoche ce que tu ne veux pas, corrige si besoin :";
      const rows = r.tasks.map((t) => {
        const row = document.createElement("label");
        row.className = "task-row";
        const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = true;
        const inp = document.createElement("input"); inp.type = "text"; inp.value = t.title; inp.className = "task-title";
        const due = document.createElement("input"); due.type = "date"; due.value = t.due || ""; due.className = "task-due"; due.title = "Échéance";
        row.append(cb, inp, due);
        box.append(row);
        return { cb, inp, due, t };
      });
      const actions = document.createElement("div");
      actions.className = "tool-actions";
      const res = document.createElement("span"); res.className = "tool-status";
      const ok = document.createElement("button"); ok.type = "button"; ok.className = "pill-btn primary"; ok.textContent = "Créer les tâches";
      actions.append(res, ok);
      box.append(actions);
      const confirm = async () => {
        const tasks = rows.filter((x) => x.cb.checked && x.inp.value.trim()).map((x) => ({ title: x.inp.value.trim(), due: x.due.value, description: x.t.description }));
        if (!tasks.length) { res.textContent = "Aucune tâche cochée."; return; }
        ok.disabled = true; res.textContent = "Création dans Notion…";
        let c;
        try { c = await (await fetch("/api/meeting/" + encodeURIComponent(noteId) + "/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tasks }) })).json(); }
        catch (_) { c = { error: "Impossible de joindre le moteur de Jarvis." }; }
        if (window.pendingToolConfirm === confirm) window.pendingToolConfirm = null;
        if (c.error) { res.textContent = "✗ " + c.error; ok.disabled = false; return; }
        ok.remove();
        res.textContent = "✓ " + c.created + " tâche" + (c.created > 1 ? "s" : "") + " créée" + (c.created > 1 ? "s" : "") + " dans Notion" + (c.failed ? " (" + c.failed + " en échec)" : "") + (r.linked ? ", liées aux mêmes pages que la réunion." : ".");
      };
      ok.addEventListener("click", confirm);
      if (voiceConfirm) window.pendingToolConfirm = confirm;
    })();
    return box;
  };
}
