// Personal notes (the Notes tab, #152): one JSON file per note in <data>/notes/<id>.json.
// Meeting notes live elsewhere (meetings.js, reunions/): these are short notes the user writes or dictates.
const fs = require("fs");
const path = require("path");

let DIR = "";
const ID_RE = /^[0-9a-z-]{6,60}$/;
const MAX_TITLE = 200;
const MAX_TEXT = 200000;

function init(dataDir) { DIR = path.join(dataDir, "notes"); }

function newId() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}-${Math.random().toString(36).slice(2, 6)}`;
}
const file = (id) => path.join(DIR, id + ".json");
const clean = (v, max) => String(v == null ? "" : v).slice(0, max);
const titleOf = (v) => clean(v, MAX_TITLE).replace(/[\r\n]+/g, " ");

function get(id) {
  if (!ID_RE.test(String(id || ""))) return null;
  try {
    const n = JSON.parse(fs.readFileSync(file(id), "utf8"));
    return n && n.id === id ? n : null;
  } catch (_) { return null; }
}

function save(n) {
  fs.mkdirSync(DIR, { recursive: true });
  // write then rename, so a crash never leaves half a note
  const tmp = file(n.id) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(n, null, 2), "utf8");
  fs.renameSync(tmp, file(n.id));
  return n;
}

function list() {
  let names = [];
  try { names = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")); } catch (_) { return []; }
  const out = [];
  for (const f of names) {
    const n = get(f.slice(0, -5));
    if (!n) continue;
    const preview = String(n.text || "").replace(/\s+/g, " ").trim().slice(0, 140);
    out.push({ id: n.id, title: n.title || "", createdAt: n.createdAt, updatedAt: n.updatedAt, preview });
  }
  return out.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

function create(body = {}) {
  const now = new Date().toISOString();
  let id = newId();
  while (fs.existsSync(file(id))) id = newId();
  return save({ id, title: titleOf(body.title), text: clean(body.text, MAX_TEXT), createdAt: now, updatedAt: now });
}

function update(id, body = {}) {
  const n = get(id);
  if (!n) return null;
  if (body.title !== undefined) n.title = titleOf(body.title);
  if (body.text !== undefined) n.text = clean(body.text, MAX_TEXT);
  n.updatedAt = new Date().toISOString();
  return save(n);
}

function remove(id) {
  if (!get(id)) return false;
  fs.unlinkSync(file(id));
  return true;
}

// Routes: GET/POST /api/notes, GET/PUT/DELETE /api/notes/<id>. Returns false when the URL is not ours.
async function handle(req, res, url, { readBody, sendJson }) {
  const m = url.match(/^\/api\/notes(?:\/([^/]+))?$/);
  if (!m) return false;
  const id = m[1] ? decodeURIComponent(m[1]) : "";
  if (!id) {
    if (req.method === "GET") return sendJson(res, 200, list()), true;
    if (req.method === "POST") return sendJson(res, 200, create(await readBody(req))), true;
  } else {
    if (req.method === "GET") { const n = get(id); return sendJson(res, n ? 200 : 404, n || { error: "Note introuvable." }), true; }
    if (req.method === "PUT") { const n = update(id, await readBody(req)); return sendJson(res, n ? 200 : 404, n || { error: "Note introuvable." }), true; }
    if (req.method === "DELETE") { const ok = remove(id); return sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { error: "Note introuvable." }), true; }
  }
  sendJson(res, 405, { error: "Action inconnue." });
  return true;
}

module.exports = { init, list, get, create, update, remove, handle };
