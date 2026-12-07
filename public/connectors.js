// Settings > Connectors and tools: the named connectors (E-mail, Notion, Slack, Webhook) a note can be sent to.
// A menu on the left (a drop-down list on a narrow screen), the chosen connector's settings on the right.
// Secrets are never sent back by the server: the page only knows whether one is saved.
{
  const $ = (id) => document.getElementById(id);
  const t = (s) => (window.tr ? window.tr(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  async function api(method, url, body) {
    try { return await (await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })).json(); }
    catch (_) { return { error: "Impossible de joindre le moteur de Jarvis." }; }
  }

  const TYPES = {
    email: { label: "E-mail", desc: "Envoyer tes notes depuis ta propre boîte mail (Gmail, Outlook, OVH…).", example: "Exemple : E-mail · Pro" },
    notion: { label: "Notion", desc: "Ranger tes réunions et créer tes tâches dans tes bases Notion.", example: "Exemple : Notion · Asso A" },
    slack: { label: "Slack", desc: "Publier tes notes dans un canal Slack.", example: "Exemple : Slack · #direction" },
    webhook: { label: "Webhook", desc: "Envoyer tes notes à un scénario n8n, Make ou Zapier.", example: "Exemple : Webhook · n8n" },
  };
  const ORDER = ["email", "notion", "slack", "webhook"];
  // same breakpoint as the settings menu (style.css)
  const narrow = window.matchMedia("(max-width: 680px)");

  let list = [];
  let current = null;   // id of the connector shown
  let adding = null;    // null, "" (choosing the type) or the type being added

  const msg = (text, warn) => { const m = $("cx-msg"); if (m) { m.className = warn ? "warn" : "ok-msg"; m.textContent = text || ""; } };

  function renderSide() {
    const nav = $("conn-list");
    nav.innerHTML = "";
    for (const c of list) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "conn-item" + (c.id === current && adding === null ? " on" : "");
      b.dataset.id = c.id;
      const name = document.createElement("strong");
      name.setAttribute("data-noi18n", "");
      name.textContent = c.name;
      const kind = document.createElement("span");
      kind.textContent = t(TYPES[c.type].label) + (c.ready ? "" : " · " + t("à terminer"));
      b.append(name, kind);
      b.addEventListener("click", () => select(c.id));
      nav.append(b);
    }
    // types not plugged in yet, as examples: a click adds one
    for (const type of ORDER.filter((x) => !list.some((c) => c.type === x))) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "conn-item example" + (adding === type ? " on" : "");
      b.innerHTML = "<strong></strong><span>Exemple à brancher</span>";
      b.firstChild.textContent = TYPES[type].label;
      b.addEventListener("click", () => startAdd(type));
      nav.append(b);
    }
    const soon = document.createElement("div");
    soon.className = "conn-item example soon";
    soon.innerHTML = "<strong>MCP</strong><span>Bientôt</span>";
    nav.append(soon);

    const sel = $("conn-select");
    sel.innerHTML = "";
    sel.add(new Option(t("Tous les connecteurs"), ""));
    for (const c of list) sel.add(new Option(c.name + " · " + t(TYPES[c.type].label), c.id));
    sel.value = adding === null && current ? current : "";
    $("conn-pick").classList.toggle("empty", !sel.value);
  }

  function select(id) {
    current = id;
    adding = null;
    render();
  }

  function startAdd(type) {
    adding = type || "";
    render();
  }

  function render() {
    if (current && !list.some((c) => c.id === current)) current = null;
    // on a wide screen, the first connector is open when none is chosen
    if (!current && adding === null && !narrow.matches && list.length) current = list[0].id;
    renderSide();
    const panel = $("conn-panel");
    if (adding !== null) return renderAdd(panel);
    const c = list.find((x) => x.id === current);
    if (!c) {
      panel.innerHTML = list.length || narrow.matches ? "" : '<p class="muted">Aucun connecteur pour l\'instant. Clique sur un exemple à gauche, ou sur « + Ajouter un connecteur ».</p>';
      return;
    }
    renderPanel(panel, c);
  }

  function renderAdd(panel) {
    if (!adding) {
      panel.innerHTML = '<h4>Quel connecteur ajouter ?</h4><div class="kind-grid">' + ORDER.map((type) =>
        `<button type="button" class="kind-card" data-type="${type}"><strong>${esc(TYPES[type].label)}</strong><span>${esc(TYPES[type].desc)}</span></button>`).join("") +
        '<div class="kind-card soon" aria-disabled="true"><strong>MCP</strong><span>Bientôt</span></div></div>';
      panel.querySelectorAll("button.kind-card").forEach((b) => b.addEventListener("click", () => startAdd(b.dataset.type)));
      return;
    }
    const T = TYPES[adding];
    panel.innerHTML = `<div class="kind-head"><h4>${esc(T.label)}</h4><button type="button" id="cx-change" class="link-btn">‹ Changer de type</button></div>
      <p class="muted">${esc(T.desc)}</p>
      <div class="field"><span class="field-label">Nom</span><div class="row"><input id="cx-new-name" type="text" maxlength="60" placeholder="${esc(T.example)}" /><button type="button" id="cx-create" class="pill-btn primary">Ajouter</button></div></div>
      <p class="muted small">Le nom t'aide à reconnaître ce connecteur dans le menu « Envoyer » d'une note.</p>
      <p id="cx-msg" class="warn"></p>`;
    const name = $("cx-new-name");
    if (!list.some((c) => c.type === adding)) name.value = t(T.label);
    $("cx-change").addEventListener("click", () => startAdd(""));
    const create = async () => {
      $("cx-create").disabled = true;
      const r = await api("POST", "/api/connectors", { type: adding, name: name.value });
      if ($("cx-create")) $("cx-create").disabled = false;
      if (r.error) return msg(r.error, true);
      list = r.connectors;
      select(r.connector.id);
    };
    $("cx-create").addEventListener("click", create);
    name.addEventListener("keydown", (e) => { if (e.key === "Enter") create(); });
    setTimeout(() => name.focus(), 0);
  }

  function commonTop(c) {
    return `<div class="kind-head"><h4>${esc(TYPES[c.type].label)}</h4></div>
      <div class="field"><span class="field-label">Nom</span><div class="row"><input id="cx-name" type="text" maxlength="60" /></div></div>`;
  }
  const commonFoot = (buttons) => `<div class="row save-row"><button type="button" id="cx-remove" class="link-btn danger-link">Débrancher</button><span id="cx-msg" class="ok-msg"></span>${buttons || ""}</div>`;

  function wireCommon(c) {
    $("cx-name").value = c.name;
    $("cx-name").addEventListener("change", async () => {
      const r = await api("PUT", "/api/connectors/" + c.id, { name: $("cx-name").value });
      if (r.error) { $("cx-name").value = c.name; return msg(r.error, true); }
      list = r.connectors;
      c.name = r.connector.name;
      renderSide();
      msg("✓ Enregistré");
    });
    $("cx-remove").addEventListener("click", async (e) => {
      const b = e.currentTarget;
      if (b.dataset.armed !== "1") { b.dataset.armed = "1"; b.textContent = "Confirmer : débrancher"; return; }
      const r = await api("DELETE", "/api/connectors/" + c.id);
      if (r.error) return msg(r.error, true);
      list = r.connectors;
      current = null;
      render();
    });
    const test = $("cx-test");
    if (test) test.addEventListener("click", async () => {
      msg("Envoi du test…");
      test.disabled = true;
      const r = await api("POST", "/api/connectors/" + c.id + "/test");
      test.disabled = false;
      msg(r.error || "✓ " + r.message, !!r.error);
    });
  }

  // reloads the list after a change, keeping the panel open (secrets stay hidden: only has* flags come back)
  function updated(r) {
    list = r.connectors;
    renderSide();
    return list.find((x) => x.id === current);
  }

  function renderPanel(panel, c) {
    if (c.type === "email") return emailPanel(panel, c);
    if (c.type === "notion") return notionPanel(panel, c);
    return hookPanel(panel, c);
  }

  const MAIL_HINTS = {
    "smtp.gmail.com": "Gmail : crée un « mot de passe d'application » sur myaccount.google.com/apppasswords (la validation en deux étapes doit être active) et colle-le comme mot de passe.",
    "smtp.office365.com": "Microsoft 365 : ton administrateur doit autoriser l'envoi SMTP ; avec la validation en deux étapes, utilise un mot de passe d'application.",
    "smtp-mail.outlook.com": "Outlook.com : avec la validation en deux étapes, crée un mot de passe d'application sur account.live.com/proofs/AppPassword.",
    "smtp-relay.brevo.com": "Brevo : identifiant et clé SMTP dans Brevo > SMTP et API > SMTP. L'expéditeur doit être validé dans Brevo.",
  };
  const PRESETS = [
    ["smtp.gmail.com|587|starttls", "Gmail"], ["smtp.office365.com|587|starttls", "Outlook / Microsoft 365"], ["smtp-mail.outlook.com|587|starttls", "Outlook.com / Hotmail"],
    ["ssl0.ovh.net|587|starttls", "OVH"], ["smtp.ionos.fr|587|starttls", "IONOS"], ["smtp.orange.fr|465|ssl", "Orange"], ["smtp-relay.brevo.com|587|starttls", "Brevo (SMTP)"], ["other", "Autre"],
  ];

  function emailPanel(panel, c) {
    panel.innerHTML = commonTop(c) + `
      <p class="muted">Pour envoyer tes notes améliorées par e-mail depuis une note (« Envoyer vers »), Jarvis passe par ta propre boîte mail. Indique ici son serveur d'envoi.</p>
      <div class="field">
        <span class="field-label">Ta messagerie</span>
        <select id="cx-preset"><option value="">— Choisis pour pré-remplir —</option>${PRESETS.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}</select>
        <p id="cx-hint" class="muted small"></p>
      </div>
      <div class="mail-grid">
        <label class="mg-wide">Serveur d'envoi<input id="cx-host" type="text" placeholder="smtp.exemple.fr" autocomplete="off" /></label>
        <label>Port<input id="cx-port" type="number" min="1" max="65535" placeholder="587" /></label>
        <label>Sécurité<select id="cx-security"><option value="ssl">SSL/TLS</option><option value="starttls">STARTTLS</option><option value="none">Aucune</option></select></label>
        <label class="mg-half">Identifiant<input id="cx-user" type="text" placeholder="souvent ton adresse e-mail" autocomplete="off" /></label>
        <label class="mg-half">Mot de passe<input id="cx-pass" type="password" placeholder="Mot de passe" autocomplete="new-password" /></label>
        <label class="mg-half">Adresse d'expéditeur<input id="cx-from" type="email" placeholder="toi@exemple.fr" autocomplete="off" /></label>
        <label class="mg-half">Nom affiché<input id="cx-fromname" type="text" placeholder="ex. Vianney" autocomplete="off" /></label>
      </div>` + commonFoot('<button type="button" id="cx-test" class="pill-btn" hidden>Envoyer un test</button><button type="button" id="cx-save" class="pill-btn primary">Enregistrer</button>');
    wireCommon(c);
    for (const s of panel.querySelectorAll("select")) if (window.richSelect) window.richSelect(s);
    const fill = (s) => {
      $("cx-host").value = s.host || "";
      $("cx-port").value = s.host ? s.port : "";
      $("cx-security").value = s.security || "ssl";
      $("cx-user").value = s.user || "";
      $("cx-from").value = s.fromEmail || "";
      $("cx-fromname").value = s.fromName || "";
      $("cx-pass").value = "";
      $("cx-pass").placeholder = t(s.hasPassword ? "Mot de passe enregistré (caché)" : "Mot de passe");
      $("cx-test").hidden = !s.host;
      $("cx-hint").textContent = t(MAIL_HINTS[s.host] || "");
      const opt = PRESETS.find(([v]) => v.split("|")[0] === s.host);
      $("cx-preset").value = opt ? opt[0] : (s.host ? "other" : "");
      msg(s.ready ? "✓ Prêt à envoyer" : "");
    };
    fill(c);
    $("cx-preset").addEventListener("change", () => {
      const v = $("cx-preset").value;
      if (!v || v === "other") { $("cx-hint").textContent = ""; return; }
      const [host, port, sec] = v.split("|");
      $("cx-host").value = host; $("cx-port").value = port; $("cx-security").value = sec;
      $("cx-hint").textContent = t(MAIL_HINTS[host] || "");
      if (!$("cx-user").value && $("cx-from").value) $("cx-user").value = $("cx-from").value;
    });
    $("cx-from").addEventListener("change", () => { if (!$("cx-user").value) $("cx-user").value = $("cx-from").value; });
    $("cx-security").addEventListener("change", () => { const p = { ssl: 465, starttls: 587, none: 25 }[$("cx-security").value]; if (!$("cx-port").value || [25, 465, 587].includes(Number($("cx-port").value))) $("cx-port").value = p; });
    $("cx-save").addEventListener("click", async () => {
      msg("Enregistrement…");
      const r = await api("PUT", "/api/connectors/" + c.id, {
        name: $("cx-name").value, host: $("cx-host").value, port: Number($("cx-port").value) || ($("cx-security").value === "starttls" ? 587 : 465), security: $("cx-security").value,
        user: $("cx-user").value, password: $("cx-pass").value, fromEmail: $("cx-from").value, fromName: $("cx-fromname").value,
      });
      if (r.error) return msg(r.error, true);
      fill(updated(r));
      msg("✓ Enregistré. Clique sur « Envoyer un test » pour vérifier.");
    });
  }

  function notionPanel(panel, c) {
    panel.innerHTML = commonTop(c) + `
      <p class="muted">Jarvis range tes réunions et crée tes tâches directement dans Notion, avec ta propre clé. Tu choisis ici tes bases : rien n'est figé.</p>
      <div id="cx-step1" hidden>
        <ol class="steps">
          <li>Ouvre <a href="https://www.notion.so/profile/integrations" target="_blank" rel="noopener">notion.so/profile/integrations</a>, clique sur <strong>Nouvelle intégration</strong> (type « Interne »), appelle-la « Jarvis » et choisis ton espace.</li>
          <li>Copie le <strong>Secret</strong> (il commence par <code>ntn_</code>) et colle-le ci-dessous.</li>
          <li>Dans Notion, ouvre la page qui contient tes bases (réunions, tâches, contacts, projets…), clique sur <strong>⋯</strong> &gt; <strong>Connexions</strong> et ajoute « Jarvis ». Toutes les bases rangées dessous deviennent visibles.</li>
        </ol>
        <p class="muted small">Une clé par connecteur : deux associations peuvent avoir chacune leur espace Notion.</p>
        <div class="row">
          <input id="cx-token" type="password" placeholder="ntn_…" autocomplete="off" />
          <button type="button" id="cx-connect" class="pill-btn primary">Brancher</button>
        </div>
      </div>
      <div id="cx-step2" hidden>
        <p id="cx-state" class="ok-msg"></p>
        <div class="field">
          <span class="field-label">Base des réunions</span>
          <select id="cx-meetings" data-noi18n></select>
        </div>
        <div class="field">
          <span class="field-label">Base des tâches <span class="muted small">(facultatif : pour « Créer les tâches »)</span></span>
          <select id="cx-tasks" data-noi18n></select>
        </div>
        <p class="muted small">Tu ne vois pas une base ? Dans Notion, ouvre-la (ou la page au-dessus), ⋯ &gt; Connexions &gt; ajoute « Jarvis », puis <button type="button" id="cx-refresh" class="link-btn">actualise la liste</button>.</p>
        <div id="cx-fields-box" class="sub-block" hidden>
          <h4>Champs proposés quand tu envoies une réunion</h4>
          <p class="muted small">Lus dans ta base de réunions. Décoche ceux que tu ne veux pas voir. Le titre, la date et le compte rendu sont toujours remplis.</p>
          <ul id="cx-fields" class="check-list" data-noi18n></ul>
        </div>
        <p class="small"><button type="button" id="cx-rekey" class="link-btn">Changer la clé</button></p>
      </div>` + commonFoot();
    wireCommon(c);
    const step = (connected) => { $("cx-step1").hidden = connected; $("cx-step2").hidden = !connected; };
    const state = (st) => {
      $("cx-state").className = st.ready ? "ok-msg" : "muted small";
      $("cx-state").textContent = t(st.ready ? "✓ Notion est branché." : "Notion est branché : choisis maintenant ta base de réunions.");
    };
    const saveHidden = async () => {
      const hidden = [...$("cx-fields").querySelectorAll("input[type=checkbox]")].filter((x) => !x.checked && !x.disabled).map((x) => x.dataset.name);
      const r = await api("PUT", "/api/connectors/" + c.id, { hidden });
      if (!r.error) updated(r);
      msg(r.error || "✓ Enregistré", !!r.error);
    };
    const fields = (st) => {
      const ul = $("cx-fields");
      ul.innerHTML = "";
      const fs = st.fields || [];
      $("cx-fields-box").hidden = !st.meetingsDb || !fs.length;
      for (const f of fs) {
        const li = document.createElement("li");
        const lab = document.createElement("label");
        const cb = document.createElement("input");
        cb.type = "checkbox"; cb.checked = f.shown; cb.dataset.name = f.name; cb.disabled = !f.shared;
        cb.addEventListener("change", saveHidden);
        const txt = document.createElement("span");
        txt.textContent = f.name + (f.type === "relation" ? " → " + f.targetName : " " + t("(liste de choix)"));
        lab.append(cb, txt);
        if (!f.shared) {
          const w = document.createElement("span");
          w.className = "warn small";
          w.textContent = t(" : ajoute « Jarvis » aux connexions de cette base dans Notion");
          lab.append(w);
        }
        li.append(lab);
        ul.append(li);
      }
    };
    const dbs = async (st) => {
      const r = await api("GET", "/api/connectors/" + c.id + "/databases");
      if (r.error) return msg(r.error, true);
      for (const [id, cur, empty] of [["cx-meetings", st.meetingsDb, "— Choisis ta base de réunions —"], ["cx-tasks", st.tasksDb, "— Aucune —"]]) {
        const sel = $(id);
        sel.innerHTML = "";
        sel.add(new Option(t(empty), ""));
        for (const d of r.databases) sel.add(new Option(d.name, d.id));
        sel.value = r.databases.some((d) => d.id === cur) ? cur : "";
        if (window.richSelect) window.richSelect(sel);
      }
      if (!r.databases.length) msg("Aucune base visible : ajoute « Jarvis » aux connexions de ta page dans Notion, puis actualise.", true);
    };
    const load = async () => {
      step(!!c.hasToken);
      if (!c.hasToken) return;
      msg("Lecture de tes listes Notion…");
      const r = await api("GET", "/api/connectors/" + c.id);
      if (!$("cx-state") || current !== c.id) return;   // another panel was opened meanwhile
      if (r.error) return msg(r.error, true);
      const st = r.notion || {};
      msg(st.error || "", !!st.error);
      state(st);
      fields(st);
      await dbs(st);
    };
    $("cx-connect").addEventListener("click", async () => {
      const token = $("cx-token").value.trim();
      if (!token) return msg("Colle d'abord le secret de ton intégration.", true);
      $("cx-connect").disabled = true;
      msg("Vérification…");
      const r = await api("PUT", "/api/connectors/" + c.id, { token });
      if ($("cx-connect")) $("cx-connect").disabled = false;
      if (r.error) return msg(r.error, true);
      c = updated(r);
      $("cx-token").value = "";
      load();
    });
    for (const [id, key] of [["cx-meetings", "meetingsDb"], ["cx-tasks", "tasksDb"]]) {
      $(id).addEventListener("change", async () => {
        msg("Lecture de la base…");
        const r = await api("PUT", "/api/connectors/" + c.id, { [key]: $(id).value });
        if (r.error) return msg(r.error, true);
        c = updated(r);
        const st = r.notion || {};
        state(st);
        fields(st);
        msg(st.error || st.tasksError || "✓ Enregistré", !!(st.error || st.tasksError));
      });
    }
    $("cx-refresh").addEventListener("click", () => { msg("Actualisation…"); load(); });
    $("cx-rekey").addEventListener("click", () => { $("cx-step1").hidden = false; $("cx-token").focus(); });
    load();
  }

  const SLACK_STEPS = [
    "Sur api.slack.com/apps, clique « Create New App » > « From scratch » et choisis ton espace de travail.",
    "Dans « Incoming Webhooks », active l'option, puis « Add New Webhook to Workspace » et choisis le canal.",
    "Copie l'adresse (https://hooks.slack.com/services/…) et colle-la ci-dessous.",
  ];
  const WEBHOOK_STEPS = [
    "n8n : ajoute un nœud « Webhook » (méthode POST), copie la « Production URL » et active le workflow.",
    "Make : module « Webhooks » > « Custom webhook », puis copie l'adresse.",
    "Zapier : déclencheur « Webhooks by Zapier » > « Catch Hook », puis copie l'adresse.",
  ];

  function hookPanel(panel, c) {
    const slack = c.type === "slack";
    panel.innerHTML = commonTop(c) + `
      <p class="muted">${slack ? "Jarvis publie le titre, la date et les notes améliorées d'une réunion dans ce canal." : "Jarvis envoie à ce webhook le titre, la date, les participants, les notes améliorées, tes notes et la transcription."}</p>
      <ol class="steps">${(slack ? SLACK_STEPS : WEBHOOK_STEPS).map((s) => "<li>" + esc(s) + "</li>").join("")}</ol>
      <div class="field"><span class="field-label">${slack ? "Adresse du webhook Slack" : "Adresse du webhook"} <span class="muted small">(gardée dans MES_CLES.txt)</span></span>
        <div class="row"><input id="cx-url" type="password" autocomplete="off" placeholder="${slack ? "https://hooks.slack.com/services/…" : "https://…/webhook/…"}" /></div></div>
      ${slack ? "" : '<div class="field"><span class="field-label">Méthode</span><div class="row"><select id="cx-method"><option value="POST">POST (les informations dans le corps, en JSON)</option><option value="GET">GET (les informations dans l\'adresse)</option></select></div></div>'}
    ` + commonFoot('<button type="button" id="cx-test" class="pill-btn">Envoyer un test</button><button type="button" id="cx-save" class="pill-btn primary">Enregistrer</button>');
    wireCommon(c);
    const fill = (x) => {
      $("cx-url").value = "";
      if (x.hasUrl) $("cx-url").placeholder = t("Adresse enregistrée (cachée)");
      $("cx-test").hidden = !x.hasUrl;
      if (!slack) $("cx-method").value = x.method || "POST";
      msg(x.ready ? "✓ Prêt à envoyer" : "");
    };
    if (!slack && window.richSelect) window.richSelect($("cx-method"));
    fill(c);
    $("cx-save").addEventListener("click", async () => {
      msg("Enregistrement…");
      const body = { name: $("cx-name").value, url: $("cx-url").value };
      if (!slack) body.method = $("cx-method").value;
      const r = await api("PUT", "/api/connectors/" + c.id, body);
      if (r.error) return msg(r.error, true);
      fill(updated(r));
      msg("✓ Enregistré. Clique sur « Envoyer un test » pour vérifier.");
    });
  }

  async function loadConnectors() {
    const r = await api("GET", "/api/connectors");
    if (r.error) return;
    list = r.connectors || [];
    render();
  }

  $("conn-add").addEventListener("click", () => startAdd(""));
  $("conn-add-mini").addEventListener("click", () => startAdd(""));
  $("conn-select").addEventListener("change", () => { const v = $("conn-select").value; if (v) select(v); else { current = null; adding = null; render(); } });
  narrow.addEventListener("change", render);
  $("set-nav").addEventListener("click", (e) => { if (e.target.closest('[data-sec="connecteurs"]')) loadConnectors(); });

  window.loadConnectors = loadConnectors;
}
