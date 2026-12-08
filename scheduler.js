// Light server-side scheduler (#217), no dependency: when to fire, in Europe/Paris time, and the jobs file.
// It knows nothing about what a job does: the host listens to "due" and acts on job.kind
// ("rappel", "consigne" today; the time triggers of the agents of #161 later).
//
//   const s = createScheduler({ file, log });
//   s.on("due", (job, { late }) => …); s.start();
//   s.add({ kind, name, text, when: "tous les jours à 8:00" }) → { job } | { error }
//   s.update(id, patch), s.remove(id), s.get(id), s.list(), s.tick()
//
// A schedule is { type: "once", at } | { type: "every", everyMs, anchor } | { type: "cron", expr }, plus `label`
// (the text the user gave). Missed occurrences (Jarvis was off): a one-shot job still fires, flagged late;
// a recurring one fires only within a grace window of half its period, between 2 min and 2 h, then moves on.
const fs = require("fs");
const path = require("path");
const { EventEmitter } = require("events");

const TZ = "Europe/Paris";
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const fmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", weekday: "short" });

// Wall-clock time in Paris for a UTC instant.
function parts(ms) {
  const o = {};
  for (const p of fmt.formatToParts(new Date(ms))) o[p.type] = p.value;
  return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, dow: WD[o.weekday] };
}
// UTC instant of a Paris wall-clock time (two passes settle the DST offset).
function zoned(y, mo, d, h, mi) {
  const want = Date.UTC(y, mo - 1, d, h, mi);
  let guess = want;
  for (let i = 0; i < 2; i++) {
    const p = parts(guess);
    guess += want - Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi);
  }
  return guess;
}

// ---- cron, 5 fields: minute hour day-of-month month day-of-week (0 or 7 = Sunday) ----
const CRON_LIMITS = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
function cronField(src, [lo, hi]) {
  const out = new Set();
  for (const part of src.split(",")) {
    const m = part.match(/^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/);
    if (!m) return null;
    let a = lo, b = hi;
    if (m[1] !== "*") { const r = m[1].split("-").map(Number); a = r[0]; b = r.length > 1 ? r[1] : (m[2] ? hi : r[0]); }
    const step = m[2] ? +m[2] : 1;
    if (a < lo || b > hi || a > b || step < 1) return null;
    for (let v = a; v <= b; v += step) out.add(v);
  }
  return out;
}
function parseCron(expr) {
  const f = String(expr || "").trim().split(/\s+/);
  if (f.length !== 5) return null;
  const sets = f.map((x, i) => cronField(x, CRON_LIMITS[i]));
  if (sets.some((s) => !s || !s.size)) return null;
  if (sets[4].has(7)) sets[4].add(0);
  return { min: [...sets[0]].sort((a, b) => a - b), hour: [...sets[1]].sort((a, b) => a - b), dom: sets[2], mon: sets[3], dow: sets[4], domAny: f[2] === "*", dowAny: f[4] === "*" };
}
function cronNext(c, after) {
  const p = parts(after);
  for (let k = 0; k < 1500; k++) {   // four years: 29 February
    // calendar day k days after today (Paris), read back in UTC to walk months and years safely
    const day = new Date(Date.UTC(p.y, p.mo - 1, p.d + k));
    const y = day.getUTCFullYear(), mo = day.getUTCMonth() + 1, d = day.getUTCDate(), dow = day.getUTCDay();
    if (!c.mon.has(mo)) continue;
    const domOk = c.dom.has(d), dowOk = c.dow.has(dow);
    // classic cron: both restricted → either one; otherwise the restricted one
    if (!(c.domAny && c.dowAny) && !(c.domAny ? dowOk : c.dowAny ? domOk : domOk || dowOk)) continue;
    for (const h of c.hour) for (const mi of c.min) {
      const t = zoned(y, mo, d, h, mi);
      if (t > after) return t;
    }
  }
  return null;
}

function nextRun(sch, after) {
  if (!sch) return null;
  if (sch.type === "once") return sch.at > after ? sch.at : null;
  if (sch.type === "every") return sch.anchor + Math.max(1, Math.ceil((after + 1 - sch.anchor) / sch.everyMs)) * sch.everyMs;
  if (sch.type === "cron") { const c = parseCron(sch.expr); return c ? cronNext(c, after) : null; }
  return null;
}
function period(sch, from) {
  if (sch.type === "every") return sch.everyMs;
  if (sch.type !== "cron") return 0;
  const a = nextRun(sch, from), b = a && nextRun(sch, a);
  return a && b ? b - a : DAY;
}
// Catch-up window of a missed occurrence: half the period, between 2 min and 2 h.
const grace = (sch, at) => Math.min(2 * HOUR, Math.max(2 * MIN, period(sch, at) / 2));

// ---- schedules written in plain words (French first, some English) ----
const DAYS = { dimanche: 0, lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6, sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
const plain = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, " ").replace(/\s+/g, " ").trim();
function unitMs(u) {
  u = u || "min";
  if (/^(s|sec|secondes?|seconds?)$/.test(u)) return 1000;
  if (/^(m|mn|min|mins|minutes?)$/.test(u)) return MIN;
  if (/^(h|hr|hrs|heures?|hours?)$/.test(u)) return HOUR;
  if (/^(j|d|jours?|days?)$/.test(u)) return DAY;
  return 0;
}
// "8:30", "8h30", "8 h", "8am", "20h" at the end of the text → [rest, h, mi] or null
function takeTime(s) {
  const m = s.match(/(?:^|\s)(?:a|at|@|vers)?\s*(\d{1,2})\s*(?:(?::|h)\s*(\d{2})?|(am|pm))\s*(am|pm)?$/) || s.match(/(?:^|\s)(?:a|at|@)\s*(\d{1,2})()()()$/);
  if (!m) return null;
  let h = +m[1];
  const mi = m[2] ? +m[2] : 0, ap = m[3] || m[4];
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23 || mi > 59) return null;
  return [s.slice(0, m.index).trim(), h, mi];
}

// Returns { schedule } or { error } (a French sentence). `when` may also be { inMinutes } or { at } (ms or ISO).
function parseWhen(when, now = Date.now()) {
  if (when && typeof when === "object") {
    if (when.inMinutes > 0) return { schedule: { type: "once", at: now + Math.round(Math.min(+when.inMinutes, 366 * 24 * 60) * MIN), label: "dans " + +when.inMinutes + " min" } };
    const at = typeof when.at === "number" ? when.at : Date.parse(when.at);
    if (at > now) return { schedule: { type: "once", at, label: new Date(at).toISOString() } };
    return { error: "Cette heure est déjà passée." };
  }
  const label = String(when || "").trim().slice(0, 120);
  const s = plain(label).replace(/(\d)\s*heures?\s*(\d{2})?$/, (_, h, mm) => h + "h" + (mm || "")).replace(/^le\s+/, "");
  if (!s) return { error: "Dis quand : « dans 20 min », « à 14:30 », « tous les jours à 8:00 »…" };
  const out = (schedule) => ({ schedule: { ...schedule, label } });

  if (/^[\d*/,-]+(\s+[\d*/,-]+){4}$/.test(s)) {
    return parseCron(s) ? out({ type: "cron", expr: s }) : { error: "Expression cron invalide (5 champs : minute heure jour mois jour-de-la-semaine)." };
  }
  let m = s.match(/^(?:dans|in)\s+(\d+(?:[.,]\d+)?)\s*([a-z]*)(?:\s*(\d+)\s*(?:min|m|minutes?)?)?$/);
  if (m) {
    const u = unitMs(m[2]);
    if (!u) return { error: "Unité inconnue : dis « minutes », « heures » ou « jours »." };
    const ms = parseFloat(m[1].replace(",", ".")) * u + (m[3] ? +m[3] * MIN : 0);
    if (ms < 1000 || ms > 366 * DAY) return { error: "Choisis un délai entre une minute et un an." };
    return out({ type: "once", at: now + Math.round(ms) });
  }
  m = s.match(/^(?:toutes les|tous les|chaque|every)\s+(\d+)?\s*([a-z]+)$/);
  if (m && unitMs(m[2]) && unitMs(m[2]) < DAY) {
    const everyMs = (m[1] ? +m[1] : 1) * unitMs(m[2]);
    if (everyMs < 5 * MIN) return { error: "Au plus une fois toutes les 5 minutes." };
    return out({ type: "every", everyMs, anchor: now });
  }

  const t = takeTime(s);
  let rest = t ? t[0] : s;
  const time = t ? [t[1], t[2]] : /matin/.test(rest) ? [8, 0] : /soir/.test(rest) ? [18, 0] : null;
  rest = rest.replace(/\b(a|at|vers)$/, "").trim();
  const cron = (dow, dom = "*", mon = "*") => out({ type: "cron", expr: `${time[1]} ${time[0]} ${dom} ${mon} ${dow}` });

  if (/^(tous les jours|chaque jour|tous les matins|chaque matin|tous les soirs|chaque soir|every day|everyday|daily|quotidiennement)$/.test(rest)) {
    return time ? cron("*") : { error: "À quelle heure ? Exemple : « tous les jours à 8:00 »." };
  }
  if (/^(en semaine|du lundi au vendredi|les jours ouvres|chaque jour ouvre|tous les jours ouvres|weekdays|every weekday|on weekdays)$/.test(rest)) {
    return time ? cron("1-5") : { error: "À quelle heure ? Exemple : « en semaine à 9:00 »." };
  }
  if (/^(le week-end|le weekend|chaque week-end|weekends|every weekend)$/.test(rest)) {
    return time ? cron("0,6") : { error: "À quelle heure ? Exemple : « le week-end à 10:00 »." };
  }
  m = rest.match(/^(?:tous les|toutes les|chaque|every|les|on)\s+(.+)$/);
  if (m) {
    const names = m[1].split(/\s*(?:,|\bet\b|\band\b)\s*/).map((w) => w.replace(/s$/, "")).filter(Boolean);
    const days = names.map((w) => DAYS[w] ?? DAYS[w + "s"]);
    if (days.length && days.every((d) => d !== undefined)) {
      return time ? cron([...new Set(days)].sort().join(",")) : { error: "À quelle heure ? Exemple : « tous les lundis à 9:00 »." };
    }
  }
  if (!time) return { error: "Je n'ai pas compris quand. Exemples : « dans 20 min », « à 14:30 », « demain à 9:00 », « tous les lundis à 9:00 »." };

  // one time: today / tomorrow / a weekday / a date dd/mm[/yyyy]
  const p = parts(now);
  let day = null;
  if (!rest || /^(aujourd hui|ce soir|ce matin|today|tonight)$/.test(rest)) day = 0;
  else if (/^(demain|tomorrow)( matin| soir)?$/.test(rest)) day = 1;
  else if (/^(apres-demain|apres demain)$/.test(rest)) day = 2;
  else if (DAYS[rest.replace(/^(ce |next |this )/, "").replace(/ prochain$/, "")] !== undefined) {
    const want = DAYS[rest.replace(/^(ce |next |this )/, "").replace(/ prochain$/, "")];
    day = (want - p.dow + 7) % 7 || 7;
  }
  if (day !== null) {
    let at = zoned(p.y, p.mo, p.d + day, time[0], time[1]);
    if (at <= now && day === 0 && !rest) at = zoned(p.y, p.mo, p.d + 1, time[0], time[1]); // "à 8:00" already passed → tomorrow
    if (at <= now) return { error: "Cette heure est déjà passée." };
    return out({ type: "once", at });
  }
  m = rest.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/);
  if (m) {
    let y = m[3] ? +m[3] : p.y;
    if (y < 100) y += 2000;
    let at = zoned(y, +m[2], +m[1], time[0], time[1]);
    if (!m[3] && at <= now) at = zoned(y + 1, +m[2], +m[1], time[0], time[1]);
    if (+m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > 31) return { error: "Date invalide." };
    if (at <= now) return { error: "Cette date est déjà passée." };
    return out({ type: "once", at });
  }
  return { error: "Je n'ai pas compris quand. Exemples : « dans 20 min », « à 14:30 », « demain à 9:00 », « tous les lundis à 9:00 »." };
}

function createScheduler({ file, log = () => {}, now = () => Date.now(), tickMs = 15000 } = {}) {
  const ev = new EventEmitter();
  let jobs = [];
  let timer = null;

  function load() {
    try {
      const d = JSON.parse(fs.readFileSync(file, "utf8"));
      jobs = Array.isArray(d.jobs) ? d.jobs.filter((j) => j && j.id && j.schedule) : [];
    } catch (_) { jobs = []; }
  }
  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify({ jobs }, null, 2), "utf8");
    fs.renameSync(tmp, file);
  }
  const copy = (j) => JSON.parse(JSON.stringify(j));
  const find = (id) => jobs.find((j) => j.id === id);

  // job: { kind, name, text, when | schedule, ...anything the host keeps (phone, maxPerDay…) }
  function add(input) {
    const p = input.schedule ? { schedule: input.schedule } : parseWhen(input.when, now());
    if (p.error) return p;
    const { when, ...rest } = input;
    const t = now();
    const job = { enabled: true, ...rest, id: t.toString(36) + Math.random().toString(36).slice(2, 7), schedule: p.schedule, createdAt: new Date(t).toISOString(), lastAt: null, lastStatus: "", failures: 0 };
    job.nextAt = nextRun(job.schedule, t - 1);
    if (!job.nextAt) return { error: "Cette heure est déjà passée." };
    jobs.push(job);
    save();
    log(job, "created", job.schedule.label || "");
    ev.emit("change");
    return { job: copy(job) };
  }
  function update(id, patch = {}) {
    const job = find(id);
    if (!job) return { error: "Tâche introuvable." };
    if (patch.when !== undefined) {
      const p = parseWhen(patch.when, now());
      if (p.error) return p;
      job.schedule = p.schedule;
      job.nextAt = nextRun(job.schedule, now() - 1);
    }
    const { when, id: _i, schedule: _s, ...rest } = patch;
    Object.assign(job, rest);
    if (patch.enabled === true && (!job.nextAt || job.nextAt < now())) job.nextAt = nextRun(job.schedule, now());
    save();
    ev.emit("change");
    return { job: copy(job) };
  }
  function remove(id) {
    const before = jobs.length;
    const job = find(id);
    jobs = jobs.filter((j) => j.id !== id);
    if (jobs.length === before) return { error: "Tâche introuvable." };
    save();
    log(job, "removed", "");
    ev.emit("change");
    return { ok: true };
  }
  // Records a result on a job (the host calls it after acting on "due").
  function record(id, patch) {
    const job = find(id);
    if (!job) return;
    Object.assign(job, patch);
    save();
    ev.emit("change");
  }

  function tick() {
    const t = now();
    let changed = false;
    for (const job of [...jobs]) {
      if (!job.enabled || !job.nextAt || job.nextAt > t) continue;
      const at = job.nextAt, lateMs = t - at;
      changed = true;
      if (job.schedule.type === "once") {
        jobs = jobs.filter((j) => j !== job);
        ev.emit("due", copy(job), { at, late: lateMs > 2 * MIN, lateMs });
        continue;
      }
      job.nextAt = nextRun(job.schedule, t);
      if (lateMs > grace(job.schedule, at)) {
        job.lastStatus = "missed";
        log(job, "missed", new Date(at).toISOString());
        ev.emit("missed", copy(job), { at, lateMs });
        continue;
      }
      job.lastAt = new Date(t).toISOString();
      ev.emit("due", copy(job), { at, late: lateMs > 2 * MIN, lateMs });
    }
    if (changed) { save(); ev.emit("change"); }
  }

  function start() {
    load();
    if (!timer) { timer = setInterval(() => { try { tick(); } catch (e) { log(null, "error", e.message); } }, tickMs); if (timer.unref) timer.unref(); }
    setTimeout(() => { try { tick(); } catch (_) {} }, 2000).unref?.();
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }

  load();
  return {
    on: (n, f) => ev.on(n, f), off: (n, f) => ev.off(n, f),
    add, update, remove, record, tick, start, stop, load,
    get: (id) => { const j = find(id); return j ? copy(j) : null; },
    list: () => jobs.map(copy).sort((a, b) => (a.nextAt || Infinity) - (b.nextAt || Infinity)),
  };
}

module.exports = { createScheduler, parseWhen, nextRun, parseCron, period, grace, parts, zoned, TZ };
