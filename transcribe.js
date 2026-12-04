
const fs = require("fs");
const path = require("path");
const stt = require("./stt");

const SILENCE = 0.002;
let meetings = null;
let notify = () => {};
let onFinal = () => {};
let getLanguage = () => "fr";
const queue = [];
let running = false;
let pauseUntil = 0;

function init(opts) {
  meetings = opts.meetings;
  if (opts.notify) notify = opts.notify;
  if (opts.getLanguage) getLanguage = opts.getLanguage;
  if (opts.onFinal) onFinal = opts.onFinal;
  setTimeout(resumePending, 5000);
  setInterval(resumePending, 5 * 60000).unref();
}

const key = (j) => `${j.id}|${j.rec}|${j.index}`;
function enqueue(id, entry) {
  const j = { id, rec: entry.rec || 1, index: entry.index };
  if (!queue.some((q) => key(q) === key(j))) queue.push(j);
  pump();
}

function resumePending() {
  for (const n of meetings.list()) {
    const m = meetings.read(n.id);
    if (!m) continue;
    for (const c of m.chunks) if (c.audio && !c.transcribed) enqueue(m.id, c);
  }
}

function pendingCount(id) {
  const m = meetings.read(id);
  return m ? m.chunks.filter((c) => !c.transcribed && c.audio).length : 0;
}

async function pump() {
  if (running) return;
  running = true;
  try {
    while (queue.length) {
      const wait = pauseUntil - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      const j = queue[0];
      const r = await handle(j).catch((e) => ({ retry: true, error: e.message }));
      if (r && r.retry) {
        // The chunk stays at the head of the queue, so a quota or network error retries it later.
        j.tries = (j.tries || 0) + 1;
        if (j.tries >= 6) { queue.shift(); console.error("[Jarvis] Transcription abandonnée pour l'instant :", r.error); }
        else pauseUntil = Date.now() + Math.min(5 * 60000, 20000 * j.tries);
        notify(j.id, { pending: pendingCount(j.id), error: r.error || "", errorCode: r.code || "" });
        continue;
      }
      queue.shift();
    }
  } finally {
    running = false;
  }
}

function wav(dir, rel) {
  if (!rel) return null;
  const f = path.join(dir, rel);
  return fs.existsSync(f) ? fs.readFileSync(f) : null;
}

function cleanupAudio(m, c) {
  const dir = path.join(meetings.dirOf(m.id), "audio");
  for (const rel of [c.mic, c.sys]) if (rel) try { fs.unlinkSync(path.join(dir, rel)); } catch (_) {}
  c.audio = false; c.mic = null; c.sys = null;
  // Jarvis.exe keeps writing chunks into audio/rN while recording: the folders go only once it has stopped.
  if (m.status !== "enregistrement") pruneAudioDirs(m);
}

function pruneAudioDirs(m) {
  const dir = path.join(meetings.dirOf(m.id), "audio");
  try {
    for (const sub of fs.readdirSync(dir)) {
      const p = path.join(dir, sub);
      if (fs.statSync(p).isDirectory() && !fs.readdirSync(p).length) fs.rmdirSync(p);
    }
    if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
  } catch (_) {}
}

async function handle(j) {
  const m = meetings.read(j.id);
  if (!m) return;
  const c = m.chunks.find((x) => (x.rec || 1) === j.rec && x.index === j.index);
  if (!c || c.transcribed) return;
  const dir = path.join(meetings.dirOf(m.id), "audio");
  const hasMic = c.micPeak >= SILENCE, hasPc = c.sysPeak >= SILENCE;
  const mic = hasMic ? wav(dir, c.mic) : null;
  const pc = hasPc ? wav(dir, c.sys) : null;
  let segments = [];
  if (mic || pc) {
    const r = await stt.transcribeChunk({ mic, pc }, { language: getLanguage() || "fr", attendees: m.attendees || [], duration: c.duration || 60 });
    if (r.retry) return r;
    segments = r.segments;
  }
  const engine = stt.currentEngine();
  const host = stt.transcriptionHost();
  // The user or another chunk may have changed the note during the call.
  const fresh = meetings.read(j.id);
  if (!fresh) return;
  const fc = fresh.chunks.find((x) => (x.rec || 1) === j.rec && x.index === j.index);
  if (!fc || fc.transcribed) return;
  const recInfo = (fresh.recordings || []).find((r) => r.rec === j.rec);
  const base = recInfo ? Date.parse(recInfo.startedAt) : Date.parse(fresh.startedAt || fresh.createdAt);
  const added = segments
    .filter((s) => s && String(s.text || "").trim())
    .map((s, i) => {
      const me = s.track === "mic";
      const start = Math.max(0, Math.min(+s.start_time || 0, fc.duration || 60));
      const end = Math.max(start, Math.min(+s.end_time || start, fc.duration || 60));
      return {
        id: `${j.rec}-${j.index}-${i}`,
        rec: j.rec,
        chunk: j.index,
        source: me ? "microphone" : "speaker",
        attribution: me ? "me" : "them",
        speaker: me ? "Moi" : String(s.speaker || "Les autres").slice(0, 60),
        start_time: +(fc.offset + start).toFixed(2),
        end_time: +(fc.offset + end).toFixed(2),
        at: new Date(base + (fc.offset + start) * 1000).toISOString(),
        text: String(s.text).trim(),
      };
    });
  fresh.transcript = fresh.transcript
    .filter((s) => !(s.rec === j.rec && s.chunk === j.index))
    .concat(added)
    .sort((a, b) => a.at.localeCompare(b.at));
  fc.transcribed = true;
  fc.engine = engine;
  fresh.engines = [...new Set([...(fresh.engines || []), engine])];
  if (host) fresh.engineHosts = [...new Set([...(fresh.engineHosts || []), host])];
  cleanupAudio(fresh, fc);
  const final = finalPass(fresh);
  meetings.write(fresh);
  notify(j.id, { segments: fresh.transcript, pending: fresh.chunks.filter((x) => !x.transcribed && x.audio).length, error: "", errorCode: "" });
  if (final) onFinal(j.id);
}

function finalPass(m) {
  const done = m.status === "enregistrée" && m.chunks.every((c) => c.transcribed || !c.audio);
  if (!done || m.transcriptFinal) return false;
  const out = [];
  for (const s of m.transcript) {
    const p = out[out.length - 1];
    if (p && p.speaker === s.speaker && p.attribution === s.attribution && s.start_time - p.end_time < 3 && s.rec === p.rec && (p.text.length + s.text.length) < 1200) {
      p.text += " " + s.text;
      p.end_time = Math.max(p.end_time, s.end_time);
    } else out.push({ ...s });
  }
  m.transcript = out;
  m.transcriptFinal = true;
  return true;
}

function onRecordingEnded(id) {
  const m = meetings.read(id);
  if (!m) return;
  m.transcriptFinal = false;
  pruneAudioDirs(m);
  const final = finalPass(m);
  meetings.write(m);
  if (final) { notify(id, { segments: m.transcript, pending: 0, error: "" }); onFinal(id); }
}

module.exports = { init, enqueue, pendingCount, onRecordingEnded, resumePending, _test: { finalPass } };
