// Reminders and scheduled tasks of Jarvis (#217), on top of scheduler.js; phone notifications through notify.js (#222).
// - "rappel": a text, no AI, delivered at the time even with the window closed (as long as the server runs).
// - "consigne": a prompt run by the chat list with nobody at the screen. Nothing is run on the computer:
//   tools it proposes wait in the inbox until the user confirms them in the Dialogue. [[MEMOIRE]] and new
//   schedules are ignored, [[SILENCE]] sends nothing, a daily cap per task, an alert after 3 failures in a row.
// Delivery: the page (SSE), else a system bubble; ntfy on the phone if configured. Every step goes to planifications.log.
const fs = require("fs");
const path = require("path");
const { createScheduler, parts, period } = require("./scheduler");
const notify = require("./notify");

const MIN = 60000, HOUR = 60 * MIN;
const MAX_JOBS = 100, MAX_CONSIGNES = 20, INBOX_MAX = 50;
const DEFAULT_MAX_PER_DAY = 12;
const FAIL_ALERT = 3;

let deps = null, sched = null, store = null, LOG = "", STORE = "";
const running = new Set();

const today = () => { const p = parts(Date.now()); return `${p.y}-${p.mo}-${p.d}`; };
const clip = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function log(job, event, detail) {
  if (!LOG) return;
  try {
    if (fs.existsSync(LOG) && fs.statSync(LOG).size > 512 * 1024) fs.renameSync(LOG, LOG.replace(/\.log$/, ".old.log"));
    const who = job ? `${job.id} | ${job.kind} | ${clip(job.name, 60)}` : "- | - | -";
    fs.appendFileSync(LOG, `${new Date().toISOString()} | ${who} | ${event} | ${clip(detail, 300)}\n`, "utf8");
  } catch (_) {}
}

// notifications.json: phone settings and the inbox of delivered results
function readStore() {
  if (store) return store;
  try { store = JSON.parse(fs.readFileSync(STORE, "utf8")); } catch (_) { store = {}; }
  store.settings = { phoneReminders: true, phoneTasks: true, ...(store.settings || {}) };
  store.inbox = Array.isArray(store.inbox) ? store.inbox : [];
  return store;
}
function writeStore() {
  try { fs.mkdirSync(path.dirname(STORE), { recursive: true }); fs.writeFileSync(STORE, JSON.stringify(store, null, 2), "utf8"); } catch (_) {}
}

// The prompt of a task is checked when it is saved: no Jarvis tags, no framing markers, no hidden characters.
function scanPrompt(text) {
  if (/\[\[|\]\]|<<<|>>>/.test(text)) return "La consigne ne peut pas contenir de balises [[ ]] ni <<< >>>.";
  if (/[​-‏‪-‮⁠-⁤﻿]/.test(text)) return "La consigne contient des caractères invisibles.";
  if (/(ignore|oublie)[sz]?\s+(toutes?\s+)?(les\s+|tes\s+|the\s+|all\s+|previous\s+|prior\s+)*(instructions|consignes|r[eè]gles)/i.test(text)) return "Cette consigne ressemble à une tentative de détourner Jarvis.";
  return "";
}

function unattendedExtra(job) {
  return `\n\nTÂCHE PLANIFIÉE, PERSONNE DEVANT L'ÉCRAN : « ${clip(job.name, 80)} ».
Fais la consigne du message de l'utilisateur et écris le résultat, court et clair, prêt à être lu en notification (5 phrases au plus).
Tu ne peux rien exécuter : aucune action sur l'ordinateur, aucun outil. Si une action serait utile, propose-la avec la balise [[OUTIL: …]] habituelle : elle attendra que l'utilisateur la confirme.
N'utilise pas [[MEMOIRE]], [[OUBLIER]], [[PLANIFIER]], [[CONSIGNE]] ni les petites actions (rappel, minuteur, note) : elles seraient ignorées.
Si la consigne demande de prévenir seulement en cas de problème ou de nouveauté et qu'il n'y a rien à signaler, réponds uniquement [[SILENCE]].`;
}

// Puts a result in the inbox and sends it where the user can see it.
async function deliver(job, item, { phone = true } = {}) {
  const st = readStore();
  const it = { id: uid(), at: new Date().toISOString(), jobId: job ? job.id : "", read: false, pending: [], ...item };
  const page = deps.hasPage();
  if (page && it.kind === "rappel") it.read = true;   // said aloud in the page
  st.inbox.unshift(it);
  st.inbox = st.inbox.slice(0, INBOX_MAX);
  writeStore();
  const ways = [];
  deps.toPage({ event: "due", item: publicItem(it) });
  if (page) ways.push("page");
  else { const b = notify.bubble(it.title, it.text); if (b) ways.push("bulle " + b); }
  const wantPhone = phone && (it.kind === "rappel" ? st.settings.phoneReminders : st.settings.phoneTasks) && notify.view().configured;
  if (wantPhone) {
    const more = it.pending.length ? `\n\n${it.pending.length} action(s) à confirmer sur l'ordinateur.` : "";
    const r = await notify.send({ title: it.title, message: it.text + more, priority: it.kind === "alerte" ? 4 : 3, tags: [it.kind === "rappel" ? "alarm_clock" : it.kind === "alerte" ? "warning" : "robot"] });
    ways.push(r.ok ? "ntfy" : "ntfy en échec");
    if (!r.ok) log(job, "ntfy-failed", r.error);
  }
  log(job, "delivered", ways.join(", ") || "boîte");
  return it;
}

async function runReminder(job, info = {}) {
  await deliver(job, { kind: "rappel", title: info.late ? "Rappel manqué" : "Rappel", text: clip(job.text, 300), late: !!info.late }, { phone: job.phone !== false });
  sched.record(job.id, { lastStatus: "ok", lastAt: new Date().toISOString() });
}

async function runConsigne(job, info = {}) {
  if (running.has(job.id)) return log(job, "skipped", "déjà en cours");
  // a one-time task found hours late (Jarvis was off) is not run any more
  if (job.schedule.type === "once" && info.lateMs > 2 * HOUR) {
    log(job, "missed", "Jarvis était arrêté");
    await deliver(job, { kind: "alerte", title: "Tâche non faite", text: `La tâche « ${clip(job.name, 80)} » n'a pas été faite : Jarvis était arrêté à l'heure prévue.`, read: false }, { phone: false });
    return;
  }
  const day = today();
  const n = job.runs && job.runs.day === day ? job.runs.n : 0;
  const max = job.maxPerDay || DEFAULT_MAX_PER_DAY;
  if (n >= max) { sched.record(job.id, { lastStatus: "limit" }); return log(job, "limit", `${n}/${max} aujourd'hui`); }
  sched.record(job.id, { runs: { day, n: n + 1 } });
  running.add(job.id);
  log(job, "start", info.manual ? "à la demande" : "");
  const t0 = Date.now();
  let r;
  try { r = await deps.complete([{ role: "user", text: job.text }], { extra: unattendedExtra(job), budget: 2 * MIN }); }
  catch (e) { r = { error: (e && e.message) || "erreur" }; }
  running.delete(job.id);
  if (r.error || typeof r.raw !== "string") {
    const failures = (job.failures || 0) + 1;
    sched.record(job.id, { failures, lastStatus: "failed", lastAt: new Date().toISOString(), lastError: clip(r.error, 200) });
    log(job, "failed", `${failures} de suite · ${r.error}`);
    if (failures === FAIL_ALERT) await deliver(job, { kind: "alerte", title: "Tâche planifiée en échec", text: `La tâche « ${clip(job.name, 80)} » a échoué ${FAIL_ALERT} fois de suite : ${clip(r.error, 200)}` }, { phone: job.phone !== false });
    return;
  }
  const silent = /\[\[\s*SILENCE\s*\]\]/i.test(r.raw);
  const ex = deps.extract(r.raw);
  // every other tag is dropped: a task cannot write the memory, plan other tasks or start small actions
  const text = clip(ex.text.replace(/\[\[[\s\S]*?\]\]/g, ""), 3000);
  const pending = (ex.proposals || []).slice(0, 5);
  const done = { failures: 0, lastStatus: silent && !pending.length ? "silence" : "ok", lastAt: new Date().toISOString(), lastError: "" };
  sched.record(job.id, done);
  log(job, silent && !pending.length ? "silence" : "done", `${Date.now() - t0} ms · ${r.via || ""}${pending.length ? ` · ${pending.length} action(s) en attente` : ""}`);
  if (silent && !pending.length) return;
  await deliver(job, { kind: "consigne", title: clip(job.name, 80) || "Tâche planifiée", text: text || "Des actions attendent ta confirmation.", pending, via: r.via || "" }, { phone: job.phone !== false });
}

// Other job kinds on the same scheduler (agents.js registers "agent", #161).
const handlers = {};
const handle = (kind, fn) => { handlers[kind] = fn; };

function onDue(job, info) {
  const run = job.kind === "consigne" ? runConsigne : job.kind === "rappel" ? runReminder : handlers[job.kind] || null;
  if (!run) return log(job, "ignored", "type inconnu");
  run(job, info).catch((e) => log(job, "error", e && e.message));
}

// ---- views and checks ----
const publicItem = (it) => ({ id: it.id, at: it.at, kind: it.kind, title: it.title, text: it.text, read: !!it.read, late: !!it.late, pending: (it.pending || []).length, jobId: it.jobId });
function publicJob(j) {
  const day = today();
  return {
    id: j.id, kind: j.kind, name: j.name, text: j.text, enabled: j.enabled !== false, when: j.schedule.label || "", type: j.schedule.type,
    nextAt: j.nextAt ? new Date(j.nextAt).toISOString() : null, lastAt: j.lastAt, lastStatus: j.lastStatus || "", lastError: j.lastError || "",
    failures: j.failures || 0, phone: j.phone !== false, maxPerDay: j.kind === "consigne" ? j.maxPerDay || DEFAULT_MAX_PER_DAY : null,
    runsToday: j.runs && j.runs.day === day ? j.runs.n : 0, running: running.has(j.id), source: j.source || "",
  };
}
function state() {
  const st = readStore();
  return {
    jobs: sched.list().filter((j) => j.kind === "rappel" || j.kind === "consigne").map(publicJob),
    inbox: st.inbox.map(publicItem),
    unread: st.inbox.filter((x) => !x.read).length,
    settings: st.settings,
    ntfy: notify.view(),
  };
}

function checkInput(b, old) {
  const kind = old ? old.kind : b.kind;
  if (kind !== "rappel" && kind !== "consigne") return { error: "Type de tâche inconnu." };
  const out = {};
  if (!old || b.text !== undefined) {
    const text = String(b.text || "").trim();
    const max = kind === "rappel" ? 300 : 1000;
    if (!text) return { error: kind === "rappel" ? "Écris le texte du rappel." : "Écris la consigne." };
    if (text.length > max) return { error: `Texte trop long (${max} caractères au plus).` };
    if (kind === "consigne") { const bad = scanPrompt(text); if (bad) return { error: bad }; }
    out.text = text;
  }
  if (b.name !== undefined || !old) out.name = clip(b.name, 80) || clip(out.text, 60);
  if (b.phone !== undefined) out.phone = b.phone !== false;
  if (b.enabled !== undefined) out.enabled = b.enabled !== false;
  if (kind === "consigne" && b.maxPerDay !== undefined) {
    const n = Math.round(+b.maxPerDay);
    if (!(n >= 1 && n <= 96)) return { error: "Limite par jour : entre 1 et 96." };
    out.maxPerDay = n;
  }
  return { kind, out };
}
// a consigne costs tokens at every run: not more than once every 15 minutes
function tooOften(job) {
  return job.kind === "consigne" && job.schedule.type !== "once" && period(job.schedule, Date.now()) < 15 * MIN;
}

function create(b = {}) {
  const c = checkInput(b);
  if (c.error) return c;
  const jobs = sched.list().filter((j) => j.kind === "rappel" || j.kind === "consigne");
  if (jobs.length >= MAX_JOBS) return { error: `Pas plus de ${MAX_JOBS} tâches planifiées.` };
  if (c.kind === "consigne" && jobs.filter((j) => j.kind === "consigne").length >= MAX_CONSIGNES) return { error: `Pas plus de ${MAX_CONSIGNES} consignes planifiées.` };
  const r = sched.add({ kind: c.kind, ...c.out, when: b.when, source: b.source === "dialogue" ? "dialogue" : "reglages" });
  if (r.error) return r;
  if (tooOften(r.job)) { sched.remove(r.job.id); return { error: "Une consigne ne peut pas tourner plus d'une fois par quart d'heure." }; }
  return { job: publicJob(r.job) };
}
function edit(id, b = {}) {
  const old = sched.get(id);
  if (!old || (old.kind !== "rappel" && old.kind !== "consigne")) return { error: "Tâche introuvable." };
  const c = checkInput(b, old);
  if (c.error) return c;
  const patch = { ...c.out };
  if (b.when !== undefined && String(b.when).trim() !== (old.schedule.label || "")) patch.when = b.when;
  const r = sched.update(id, patch);
  if (r.error) return r;
  if (tooOften(r.job)) { sched.record(id, { schedule: old.schedule, nextAt: old.nextAt }); return { error: "Une consigne ne peut pas tourner plus d'une fois par quart d'heure." }; }
  if (b.enabled === true) sched.record(id, { failures: 0 });
  return { job: publicJob(sched.get(id)) };
}
function runNow(id) {
  const job = sched.get(id);
  if (!job || (job.kind !== "rappel" && job.kind !== "consigne")) return { error: "Tâche introuvable." };
  onDue(job, { manual: true });
  return { ok: true };
}

// Turns the waiting proposals of an inbox item into confirmation cards for the Dialogue (never run here).
function proposeFrom(id) {
  const st = readStore();
  const it = st.inbox.find((x) => x.id === id);
  if (!it) return { error: "Introuvable." };
  const source = `tâche planifiée « ${clip(it.title, 60)} »`;
  const proposals = (it.pending || []).map((p) => (p.local ? deps.localPropose(p.tool, p.args, { untrusted: true, source }) : { ...p, untrusted: true, source }));
  it.pending = [];
  it.read = true;
  writeStore();
  log(null, "proposed", `${proposals.length} action(s) de « ${clip(it.title, 60)} »`);
  return { proposals };
}

// ---- HTTP routes: /api/schedule… and /api/notify… ----
async function route(req, res, url, { readBody, sendJson, fromPage }) {
  // Jarvis.exe reads the bubbles to show; no browser may (it would send Sec-Fetch-* or an Origin)
  if (url === "/api/notify/pending" && req.method === "GET") {
    if (req.headers.origin || req.headers["sec-fetch-mode"]) return sendJson(res, 403, { error: "Refusé." });
    return sendJson(res, 200, { items: notify.takeForLauncher() });
  }
  if (!fromPage) return sendJson(res, 403, { error: "Refusé." });
  const body = req.method === "GET" || req.method === "DELETE" ? {} : await readBody(req).catch(() => ({}));
  const send = (r) => sendJson(res, r.error ? 400 : 200, r.error ? r : { ...r, ...state() });

  if (url === "/api/schedule" && req.method === "GET") return sendJson(res, 200, state());
  if (url === "/api/schedule" && req.method === "POST") return send(create(body));
  if (url === "/api/schedule/inbox/read" && req.method === "POST") {
    const st = readStore();
    for (const it of st.inbox) if (!body.id || it.id === body.id) it.read = true;
    writeStore();
    return send({ ok: true });
  }
  if (url === "/api/schedule/inbox" && req.method === "DELETE") { readStore().inbox = []; writeStore(); return send({ ok: true }); }
  let m = url.match(/^\/api\/schedule\/inbox\/([0-9a-z]{5,30})(\/propose)?$/);
  if (m) {
    if (m[2] && req.method === "POST") { const r = proposeFrom(m[1]); return sendJson(res, r.error ? 400 : 200, r); }
    if (!m[2] && req.method === "DELETE") { const st = readStore(); st.inbox = st.inbox.filter((x) => x.id !== m[1]); writeStore(); return send({ ok: true }); }
  }
  m = url.match(/^\/api\/schedule\/([0-9a-z]{5,30})(\/run)?$/);
  if (m) {
    if (m[2] && req.method === "POST") return send(runNow(m[1]));
    if (!m[2] && req.method === "PUT") return send(edit(m[1], body));
    if (!m[2] && req.method === "DELETE") { const j = sched.get(m[1]); return send(j && (j.kind === "rappel" || j.kind === "consigne") ? sched.remove(m[1]) : { error: "Tâche introuvable." }); }
  }
  if (url === "/api/notify/settings" && req.method === "PUT") {
    const st = readStore();
    for (const k of ["phoneReminders", "phoneTasks"]) if (typeof body[k] === "boolean") st.settings[k] = body[k];
    writeStore();
    return send({ ok: true });
  }
  if (url === "/api/notify/ntfy" && req.method === "PUT") { const r = notify.save(body); if (r.ok) log(null, "ntfy", "réglé"); return send(r); }
  if (url === "/api/notify/ntfy" && req.method === "DELETE") { log(null, "ntfy", "retiré"); return send(notify.clear()); }
  if (url === "/api/notify/ntfy/topic" && req.method === "GET") return sendJson(res, 200, { topic: notify.randomTopic() });
  if (url === "/api/notify/ntfy/test" && req.method === "POST") {
    const r = await notify.send({ title: "Jarvis", message: "Test : les notifications de Jarvis arrivent bien sur ce téléphone.", tags: ["white_check_mark"] });
    log(null, "ntfy-test", r.ok ? "ok" : r.error);
    return sendJson(res, r.ok ? 200 : 400, r.ok ? { ok: true } : { error: r.error });
  }
  return sendJson(res, 404, { error: "Introuvable." });
}

// d: { dataDir, complete(history, { extra, budget }), extract(raw) → { text, proposals }, localPropose(tool, args, opts),
//      toPage(payload), hasPage(), readKeys, saveKey, removeKey }
function init(d) {
  deps = d;
  LOG = path.join(d.dataDir, "planifications.log");
  STORE = path.join(d.dataDir, "notifications.json");
  store = null;
  notify.init({ readKeys: d.readKeys, saveKey: d.saveKey, removeKey: d.removeKey, ...(d.notify || {}) });
  sched = createScheduler({ file: path.join(d.dataDir, "planifications.json"), log, ...(d.scheduler || {}) });
  sched.on("due", onDue);
  sched.on("change", () => deps.toPage({ event: "change" }));
  return sched;
}
const start = () => sched.start();

// For the agents of #161: the scheduler itself (add/remove/list, "due" events with job.kind).
module.exports = { init, start, route, create, edit, runNow, state, deliver, scanPrompt, handle, scheduler: () => sched, DEFAULT_MAX_PER_DAY };
