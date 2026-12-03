// The Notion key stays in MES_CLES.txt (NOTION_TOKEN) and never goes back to the page.
const fs = require("fs");
const path = require("path");

const API = process.env.JARVIS_NOTION_API || "https://api.notion.com/v1"; // Overridable for tests only.
const VERSION = "2022-06-28";
let getToken = () => "";
let CONF_FILE = null;
let cache = { at: 0, key: "", data: null };

function init(opts) {
  if (opts.getToken) getToken = opts.getToken;
  if (opts.dataDir) CONF_FILE = path.join(opts.dataDir, "notion.json");
}

function readConf() {
  try { return { meetingsDb: "", tasksDb: "", hidden: [], ...JSON.parse(fs.readFileSync(CONF_FILE, "utf8")) }; }
  catch (_) { return { meetingsDb: "", tasksDb: "", hidden: [] }; }
}
function writeConf(c) { fs.writeFileSync(CONF_FILE, JSON.stringify(c, null, 2)); clearCache(); }
function clearCache() { cache = { at: 0, key: "", data: null }; dbCache.clear(); }

const plain = (rt) => (rt || []).map((t) => t.plain_text || "").join("").trim();
const cleanId = (s) => String(s || "").replace(/-/g, "").toLowerCase();
const idOk = (s) => /^[0-9a-f]{32}$/.test(cleanId(s));

async function api(method, p, body, token = getToken(), timeout = 45000) {
  if (!token) return { error: "Notion n'est pas encore branché : ajoute ta clé dans Réglages > Connecteurs et outils." };
  try {
    const res = await fetch(API + p, {
      method,
      headers: { Authorization: "Bearer " + token, "Notion-Version": VERSION, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;
    if (res.status === 401) return { error: "Notion refuse la clé : vérifie-la dans les réglages (elle commence par ntn_ ou secret_)." };
    if (res.status === 404) return { error: "Notion ne trouve pas cette page ou cette base : ouvre-la dans Notion, ⋯ > Connexions, et ajoute ton intégration.", status: 404 };
    if (res.status === 429) return { error: "Notion demande de ralentir : réessaie dans une minute." };
    return { error: "Notion : " + (data.message || "erreur " + res.status), status: res.status };
  } catch (e) {
    return { error: e.name === "TimeoutError" ? "Notion met trop de temps à répondre." : "Impossible de joindre Notion (vérifie ta connexion)." };
  }
}

async function queryAll(dbId, body = {}, max = 600) {
  const out = [];
  let cursor;
  do {
    const r = await api("POST", `/databases/${dbId}/query`, { page_size: 100, ...body, ...(cursor ? { start_cursor: cursor } : {}) });
    if (r.error) return r;
    out.push(...(r.results || []));
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor && out.length < max);
  return out;
}

const dbCache = new Map();
async function getDb(id) {
  id = cleanId(id);
  if (dbCache.has(id)) return dbCache.get(id);
  const r = await api("GET", "/databases/" + id);
  if (!r.error) dbCache.set(id, r);
  return r;
}

const titleOf = (page) => {
  for (const v of Object.values(page.properties || {})) if (v.type === "title") return plain(v.title);
  return "";
};
const propOfType = (db, type) => Object.entries(db.properties || {}).find(([, v]) => v.type === type);

async function checkToken(token) {
  const me = await api("GET", "/users/me", null, token);
  if (me.error) return { ok: false, error: me.error };
  return { ok: true, name: (me.bot && me.bot.workspace_name) || me.name || "" };
}

async function databases(token = getToken()) {
  const out = [];
  let cursor;
  do {
    const r = await api("POST", "/search", { filter: { property: "object", value: "database" }, page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }, token);
    if (r.error) return { error: r.error };
    for (const d of r.results || []) if (!d.archived && !d.in_trash) out.push({ id: cleanId(d.id), name: plain(d.title) || "Sans titre" });
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor && out.length < 500);
  return { databases: out.sort((a, b) => a.name.localeCompare(b.name, "fr")) };
}

async function meetingFields(conf = readConf()) {
  if (!conf.meetingsDb) return { fields: [] };
  const db = await getDb(conf.meetingsDb);
  if (db.error) return { error: db.error };
  const fields = [];
  for (const [name, v] of Object.entries(db.properties || {})) {
    if (v.type === "relation") {
      const target = cleanId(v.relation.database_id);
      const t = await getDb(target);
      fields.push({ name, type: "relation", target, targetName: t.error ? "base non partagée" : plain(t.title) || "Sans titre", shown: !conf.hidden.includes(name), shared: !t.error });
    } else if (v.type === "select" || v.type === "multi_select" || v.type === "status") {
      fields.push({ name, type: v.type, shown: !conf.hidden.includes(name), shared: true });
    }
  }
  const date = propOfType(db, "date");
  return { fields, title: plain(db.title), dateField: date ? date[0] : "" };
}

async function status() {
  const conf = readConf();
  const token = getToken();
  const out = { connected: !!token, meetingsDb: conf.meetingsDb, tasksDb: conf.tasksDb, ready: !!(token && conf.meetingsDb) };
  if (!token) return out;
  const f = await meetingFields(conf);
  if (f.error) out.error = f.error;
  else Object.assign(out, f);
  if (conf.tasksDb) {
    const t = await getDb(conf.tasksDb);
    out.tasksName = t.error ? "" : plain(t.title);
    if (t.error) out.tasksError = t.error;
  }
  return out;
}

function saveConf({ meetingsDb, tasksDb, hidden } = {}) {
  const c = readConf();
  if (meetingsDb !== undefined) { if (meetingsDb && !idOk(meetingsDb)) return { error: "Base invalide." }; c.meetingsDb = cleanId(meetingsDb); }
  if (tasksDb !== undefined) { if (tasksDb && !idOk(tasksDb)) return { error: "Base invalide." }; c.tasksDb = cleanId(tasksDb); }
  if (Array.isArray(hidden)) c.hidden = hidden.map(String).slice(0, 50);
  writeConf(c);
  return { ok: true };
}
function reset() { writeConf({ meetingsDb: "", tasksDb: "", hidden: [] }); }

async function options(force = false) {
  const conf = readConf();
  if (!getToken()) return { ok: false, error: "Notion n'est pas encore branché : ajoute ta clé dans Réglages > Connecteurs et outils." };
  if (!conf.meetingsDb) return { ok: false, error: "Choisis ta base de réunions dans Réglages > Connecteurs et outils." };
  const key = JSON.stringify(conf);
  if (!force && cache.data && cache.key === key && Date.now() - cache.at < 10 * 60 * 1000) return cache.data;
  if (force) dbCache.clear();
  const f = await meetingFields(conf);
  if (f.error) return { ok: false, error: f.error };
  const db = await getDb(conf.meetingsDb);
  const fields = [];
  for (const fd of f.fields.filter((x) => x.shown)) {
    const v = db.properties[fd.name];
    if (fd.type === "relation") {
      if (!fd.shared) continue;
      const pages = await queryAll(fd.target);
      if (pages.error) continue;
      fields.push({
        name: fd.name, type: "relation",
        options: pages.filter((p) => !p.archived && !p.in_trash).map((p) => ({
          id: cleanId(p.id), name: titleOf(p) || "Sans titre",
          links: Object.values(p.properties || {}).filter((x) => x.type === "relation").flatMap((x) => (x.relation || []).map((r) => cleanId(r.id))),
          state: Object.values(p.properties || {}).filter((x) => x.type === "status").map((x) => (x.status || {}).name || "")[0] || "",
        })).sort((a, b) => a.name.localeCompare(b.name, "fr")),
      });
    } else {
      const opts = (v[v.type] && v[v.type].options) || [];
      fields.push({ name: fd.name, type: fd.type, options: opts.map((o) => ({ id: o.name, name: o.name })) });
    }
  }
  let meetings = [];
  if (f.dateField) {
    const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    const pages = await queryAll(conf.meetingsDb, { filter: { and: [{ property: f.dateField, date: { on_or_after: d(-2) } }, { property: f.dateField, date: { on_or_before: d(8) } }] }, sorts: [{ property: f.dateField, direction: "ascending" }] }, 200);
    if (!pages.error) meetings = pages.map((p) => ({ id: cleanId(p.id), name: titleOf(p) || "Sans titre", date: ((p.properties[f.dateField] || {}).date || {}).start || "" }));
  }
  const data = { ok: true, fields, meetings, tasks: !!conf.tasksDb };
  cache = { at: Date.now(), key, data };
  return data;
}

const MAX = 1900;
const pieces = (s, ann) => {
  const out = [];
  s = String(s || "");
  for (let i = 0; i < s.length; i += MAX) out.push({ type: "text", text: { content: s.slice(i, i + MAX) }, annotations: ann || {} });
  return out;
};
const inline = (s) => {
  const out = [];
  String(s || "").split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (!part) return;
    if (/^\*\*[^*]+\*\*$/.test(part)) out.push(...pieces(part.slice(2, -2), { bold: true }));
    else out.push(...pieces(part.replace(/(^|[^*])\*([^*]+)\*/g, "$1$2")));
  });
  return out.slice(0, 100);
};
const block = (type, text) => ({ object: "block", type, [type]: { rich_text: inline(text) } });
function mdBlocks(md) {
  const out = [];
  for (const raw of String(md || "").replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    let r;
    if ((r = line.match(/^#{1,2}\s+(.*)$/))) out.push(block("heading_3", r[1]));
    else if ((r = line.match(/^#{3,}\s+(.*)$/))) out.push(block("paragraph", "**" + r[1] + "**"));
    else if ((r = line.match(/^\s*[-*+]\s+(.*)$/))) out.push(block("bulleted_list_item", r[1]));
    else if ((r = line.match(/^\s*\d+[.)]\s+(.*)$/))) out.push(block("numbered_list_item", r[1]));
    else if ((r = line.match(/^>\s?(.*)$/))) out.push(block("quote", r[1]));
    else out.push(block("paragraph", line));
  }
  return out;
}
const hhmm = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

function meetingBlocks(m) {
  const children = [];
  const who = (m.attendees || []).map((a) => a.name || a.email).filter(Boolean);
  if (who.length) children.push(block("paragraph", "**Participants :** Moi, " + who.join(", ")));
  const summary = String(m.summary || "").replace(/◆\s?/g, "");
  if (summary.trim()) { children.push({ object: "block", type: "heading_2", heading_2: { rich_text: pieces("Notes améliorées") } }); children.push(...mdBlocks(summary)); }
  if (String(m.notes || "").trim()) { children.push({ object: "block", type: "heading_2", heading_2: { rich_text: pieces("Mes notes") } }); children.push(...mdBlocks(m.notes)); }
  const lines = (m.transcript || []).filter((t) => t && t.text);
  if (lines.length) {
    const paras = [];
    let cur = [];
    for (const t of lines) {
      const head = { type: "text", text: { content: (t.speaker || "?") + (t.at ? " (" + hhmm(t.at) + ")" : "") + " : " }, annotations: { bold: true } };
      const body = pieces(String(t.text) + "\n");
      if (cur.length + 1 + body.length > 100) { paras.push(cur); cur = []; }
      cur.push(head, ...body);
    }
    if (cur.length) paras.push(cur);
    children.push({ object: "block", type: "toggle", toggle: { rich_text: pieces("Transcription", { bold: true }), children: paras.slice(0, 100).map((rt) => ({ object: "block", type: "paragraph", paragraph: { rich_text: rt } })) } });
  }
  return children;
}

function valuesToProps(db, values) {
  const props = {};
  for (const [name, val] of Object.entries(values || {})) {
    const p = db.properties[name];
    if (!p || val === "" || val == null) continue;
    if (p.type === "relation" && idOk(val)) props[name] = { relation: [{ id: cleanId(val) }] };
    else if (p.type === "select") props[name] = { select: { name: String(val).slice(0, 100) } };
    else if (p.type === "multi_select") props[name] = { multi_select: [{ name: String(val).slice(0, 100) }] };
    else if (p.type === "status") props[name] = { status: { name: String(val).slice(0, 100) } };
  }
  return props;
}

function pageIdFrom(s) {
  s = String(s || "").trim();
  if (!s) return "";
  const hex = s.replace(/[?#].*$/, "").match(/([0-9a-f]{32})$/i) || s.match(/[?&]p=([0-9a-f]{32})/i) || s.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return hex ? hex[1].replace(/-/g, "").toLowerCase() : null;
}

async function appendBlocks(pageId, blocks) {
  for (let i = 0; i < blocks.length; i += 100) {
    const r = await api("PATCH", `/blocks/${pageId}/children`, { children: blocks.slice(i, i + 100) }, undefined, 90000);
    if (r.error) return r;
  }
  return { ok: true };
}

async function exportMeeting(m, { values, pageUrl, pageId } = {}) {
  const conf = readConf();
  if (!getToken()) return { ok: false, error: "Notion n'est pas encore branché : ajoute ta clé dans les réglages." };
  if (!conf.meetingsDb) return { ok: false, error: "Choisis ta base de réunions dans les réglages." };
  if (pageId && !idOk(pageId)) return { ok: false, error: "Choix invalide." };
  const target = pageId ? cleanId(pageId) : pageIdFrom(pageUrl);
  if (target === null) return { ok: false, error: "Ce lien Notion n'est pas reconnu : copie le lien de la page de la réunion (Partager → Copier le lien)." };
  const db = await getDb(conf.meetingsDb);
  if (db.error) return { ok: false, error: db.error };
  const props = valuesToProps(db, values);
  const blocks = meetingBlocks(m);
  if (target) {
    if (Object.keys(props).length) { const u = await api("PATCH", "/pages/" + target, { properties: props }); if (u.error) return { ok: false, error: u.error }; }
    const head = [{ object: "block", type: "divider", divider: {} }, { object: "block", type: "heading_2", heading_2: { rich_text: pieces("Compte rendu (Jarvis)") } }];
    const a = await appendBlocks(target, head.concat(blocks));
    if (a.error) return { ok: false, error: a.error };
    const pg = await api("GET", "/pages/" + target);
    return { ok: true, url: pg.url || "https://www.notion.so/" + target, updated: true };
  }
  const title = propOfType(db, "title");
  const date = propOfType(db, "date");
  if (title) props[title[0]] = { title: pieces(m.title || "Réunion") };
  const start = m.eventStart || m.startedAt || m.createdAt;
  if (date && start) props[date[0]] = { date: { start, end: m.eventEnd || m.endedAt || null } };
  const page = await api("POST", "/pages", { parent: { database_id: conf.meetingsDb }, properties: props, children: blocks.slice(0, 100) }, undefined, 90000);
  if (page.error) return { ok: false, error: page.error };
  if (blocks.length > 100) await appendBlocks(cleanId(page.id), blocks.slice(100));
  return { ok: true, url: page.url, updated: false };
}

async function createTasks(tasks, values, meetingTitle) {
  const conf = readConf();
  if (!getToken()) return { ok: false, error: "Notion n'est pas branché (Réglages > Connecteurs et outils)." };
  if (!conf.tasksDb) return { ok: false, error: "Choisis ta base de tâches dans Réglages > Connecteurs et outils." };
  const list = (Array.isArray(tasks) ? tasks : []).filter((t) => t && String(t.title || "").trim()).slice(0, 30);
  if (!list.length) return { ok: false, error: "Aucune tâche à créer." };
  const db = await getDb(conf.tasksDb);
  if (db.error) return { ok: false, error: db.error };
  const mdb = conf.meetingsDb ? await getDb(conf.meetingsDb) : { properties: {} };
  const links = [];
  for (const [name, val] of Object.entries(values || {})) {
    const p = (mdb.properties || {})[name];
    if (p && p.type === "relation" && idOk(val)) links.push({ db: cleanId(p.relation.database_id), id: cleanId(val) });
  }
  const title = propOfType(db, "title");
  const date = propOfType(db, "date");
  const text = propOfType(db, "rich_text");
  let created = 0, failed = 0, lastError = "";
  for (const t of list) {
    const props = { [title[0]]: { title: pieces(String(t.title).slice(0, 300)) } };
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(String(t.due || ""))) props[date[0]] = { date: { start: t.due } };
    const desc = [t.description, meetingTitle ? "Issue de la réunion « " + meetingTitle + " »" : ""].filter(Boolean).join(" — ");
    if (text && desc) props[text[0]] = { rich_text: pieces(desc.slice(0, 1900)) };
    for (const [name, v] of Object.entries(db.properties)) {
      if (v.type !== "relation") continue;
      const l = links.find((x) => x.db === cleanId(v.relation.database_id));
      if (l) props[name] = { relation: [{ id: l.id }] };
    }
    const r = await api("POST", "/pages", { parent: { database_id: conf.tasksDb }, properties: props });
    if (r.error) { failed++; lastError = r.error; } else created++;
  }
  if (!created) return { ok: false, error: lastError || "Notion n'a pas créé les tâches." };
  return { ok: true, created, failed };
}

module.exports = { init, checkToken, databases, status, saveConf, reset, options, exportMeeting, createTasks, clearCache, pageIdFrom, readConf };
