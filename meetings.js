
const fs = require("fs");
const path = require("path");

let MEETINGS_DIR = null;
const recorderClients = new Set();
let notifyPage = () => {};
let onChunk = () => {};
let onEnded = () => {};

let current = null;

function init(dataDir, hooks = {}) {
  MEETINGS_DIR = path.join(dataDir, "reunions");
  if (hooks.notifyPage) notifyPage = hooks.notifyPage;
  if (hooks.onChunk) onChunk = hooks.onChunk;
  if (hooks.onEnded) onEnded = hooks.onEnded;
  setInterval(() => {
    if (current && current.recording && Date.now() - current.lastBeat > 6000) {
      current.error = "L'enregistrement s'est interrompu (Jarvis.exe ne répond plus).";
      finish();
    }
  }, 2000).unref();
}

const ID_RE = /^[0-9A-Za-z-]{5,60}$/;
const dirOf = (id) => path.join(MEETINGS_DIR, id);
const fileOf = (id) => path.join(dirOf(id), "reunion.json");

function read(id) {
  if (!ID_RE.test(String(id || ""))) return null;
  try { return JSON.parse(fs.readFileSync(fileOf(id), "utf8")); } catch (_) { return null; }
}
function write(m) {
  fs.mkdirSync(dirOf(m.id), { recursive: true });
  const tmp = fileOf(m.id) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(m, null, 2), "utf8");
  fs.renameSync(tmp, fileOf(m.id));
}

function newId() {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}-${Math.random().toString(36).slice(2, 6)}`;
}

function publicState() {
  if (!current) return { active: false, recorderReady: recorderClients.size > 0 };
  const { id, title, startedAt, recording, stopping, mic, sys, elapsed, error, micError, sysError } = current;
  return { active: true, id, title, startedAt, recording, stopping, mic, sys, elapsed, error, micError, sysError, recorderReady: recorderClients.size > 0 };
}
const push = () => notifyPage(publicState());

function sendRecorder(cmd) {
  for (const res of recorderClients) res.write(`data: ${JSON.stringify(cmd)}\n\n`);
}

function create({ title, eventId, attendees, eventStart, eventEnd, meetLink } = {}) {
  const m = {
    id: newId(),
    title: String(title || "").slice(0, 200),
    eventId: eventId ? String(eventId).slice(0, 300) : null,
    eventStart: eventStart || null,
    eventEnd: eventEnd || null,
    meetLink: /^https:\/\/[^\s"'<>]{4,500}$/i.test(String(meetLink || "")) ? String(meetLink) : null,
    attendees: Array.isArray(attendees) ? attendees.slice(0, 50).map((a) => ({ name: String(a.name || ""), email: String(a.email || "") })) : [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    startedAt: null,
    endedAt: null,
    status: "note",
    recordings: [],
    chunks: [],
    transcript: [],
    notes: "",
  };
  write(m);
  return m;
}

function start(body = {}) {
  if (current && (current.recording || current.stopping)) return { error: "Une réunion est déjà en cours d'enregistrement." };
  if (!recorderClients.size)
    return { error: "L'enregistrement passe par l'application Jarvis (icône près de l'horloge). Lance Jarvis depuis le Bureau, puis réessaie." };
  let m = body.id ? read(body.id) : null;
  if (body.id && !m) return { error: "Note introuvable." };
  if (!m) m = create(body);
  const rec = (m.recordings.length ? Math.max(...m.recordings.map((r) => r.rec)) : 0) + 1;
  const now = new Date().toISOString();
  m.recordings.push({ rec, startedAt: now, endedAt: null });
  m.startedAt = m.startedAt || now;
  m.status = "enregistrement";
  m.transcriptFinal = false;
  write(m);
  const audioDir = path.join(dirOf(m.id), "audio", "r" + rec);
  fs.mkdirSync(audioDir, { recursive: true });
  current = { id: m.id, rec, title: m.title, startedAt: now, recording: true, stopping: false, mic: 0, sys: 0, elapsed: 0, error: "", lastBeat: Date.now() };
  sendRecorder({ cmd: "start", id: m.id, dir: audioDir });
  push();
  return { ok: true, meeting: publicState(), id: m.id };
}

function stop() {
  if (!current || !current.recording) return { error: "Aucun enregistrement en cours." };
  current.stopping = true;
  sendRecorder({ cmd: "stop", id: current.id });
  push();
  return { ok: true };
}

function finish() {
  if (!current) return;
  const m = read(current.id);
  if (m) {
    const now = new Date().toISOString();
    const r = m.recordings.find((x) => x.rec === current.rec);
    if (r && !r.endedAt) r.endedAt = now;
    m.endedAt = now;
    m.status = "enregistrée";
    write(m);
  }
  current.recording = false;
  current.stopping = false;
  push();
  try { onEnded(current.id); } catch (_) {}
  const done = current;
  setTimeout(() => { if (current === done) { current = null; push(); } }, 8000);
}

function status(s) {
  if (!current || s.id !== current.id) return;
  current.lastBeat = Date.now();
  current.mic = Math.max(0, Math.min(1, +s.mic || 0));
  current.sys = Math.max(0, Math.min(1, +s.sys || 0));
  current.elapsed = +s.elapsed || 0;
  current.micError = String(s.micError || "");
  current.sysError = String(s.sysError || "");
  if (s.recording === false && current.recording) finish();
  else push();
}

function chunk(c) {
  const m = read(String(c.id || ""));
  if (!m) return { error: "Réunion inconnue." };
  const audioRoot = path.join(dirOf(m.id), "audio");
  const inside = (f) => f && path.resolve(f).startsWith(audioRoot + path.sep) && fs.existsSync(f);
  const rel = (f) => path.relative(audioRoot, path.resolve(f)).split(path.sep).join("/");
  const recDir = c.mic ? path.basename(path.dirname(String(c.mic))) : "";
  const rec = /^r\d+$/.test(recDir) ? +recDir.slice(1) : (current && current.id === m.id ? current.rec : 1);
  const entry = {
    rec,
    index: +c.index || 0,
    offset: +c.offset || 0,
    duration: +c.duration || 0,
    micPeak: +c.micPeak || 0,
    sysPeak: +c.sysPeak || 0,
    mic: inside(c.mic) ? rel(c.mic) : null,
    sys: inside(c.sys) ? rel(c.sys) : null,
    audio: true,
    transcribed: false,
  };
  m.chunks = m.chunks
    .filter((x) => !((x.rec || 1) === rec && x.index === entry.index))
    .concat(entry)
    .sort((a, b) => (a.rec || 1) - (b.rec || 1) || a.index - b.index);
  write(m);
  try { onChunk(m, entry); } catch (_) {}
  return { ok: true };
}

function list() {
  if (!MEETINGS_DIR || !fs.existsSync(MEETINGS_DIR)) return [];
  return fs.readdirSync(MEETINGS_DIR)
    .map((id) => read(id))
    .filter(Boolean)
    .map((m) => ({
      id: m.id, title: m.title, eventId: m.eventId, createdAt: m.createdAt || m.startedAt, startedAt: m.startedAt, endedAt: m.endedAt,
      status: m.status, chunks: m.chunks.length, hasSummary: !!m.summary, attendees: m.attendees || [], eventStart: m.eventStart,
      preview: String(m.notes || "").replace(/[#*`>_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120),
    }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function get(id) {
  const m = read(id);
  if (!m) return null;
  const { chunks, ...rest } = m;
  return { ...rest, chunks: chunks.length, pending: chunks.filter((c) => c.audio && !c.transcribed).length, recording: !!(current && current.id === id && current.recording) };
}

function save(id, { title, notes } = {}) {
  const m = read(id);
  if (!m) return { error: "Note introuvable." };
  if (typeof title === "string") m.title = title.slice(0, 200);
  if (typeof notes === "string") m.notes = notes.slice(0, 500000);
  m.updatedAt = new Date().toISOString();
  write(m);
  if (current && current.id === id) { current.title = m.title; push(); }
  return { ok: true, updatedAt: m.updatedAt };
}

// Match on both position and time so a concurrent change cannot remove the wrong block.
function removeSegment(id, index, at) {
  const m = read(id);
  if (!m) return { error: "Note introuvable." };
  const list = m.transcript || [];
  let i = Number(index);
  if (!(list[i] && list[i].at === at)) i = list.findIndex((x) => x.at === at);
  if (i < 0) return { error: "Ce bloc n'existe plus." };
  list.splice(i, 1);
  m.transcript = list;
  write(m);
  return { ok: true, transcript: list };
}

function remove(id) {
  const m = read(id);
  if (!m) return { error: "Note introuvable." };
  if (current && current.id === id && (current.recording || current.stopping)) return { error: "Arrête d'abord l'enregistrement." };
  fs.rmSync(dirOf(id), { recursive: true, force: true });
  return { ok: true };
}

function addRecorderClient(res) { recorderClients.add(res); push(); }
function removeRecorderClient(res) { recorderClients.delete(res); push(); }

module.exports = {
  init, create, start, stop, status, chunk, list, get, save, remove, removeSegment, read, write, dirOf, publicState,
  addRecorderClient, removeRecorderClient, sendRecorder, ID_RE,
};
