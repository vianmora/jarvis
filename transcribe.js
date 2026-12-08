
const fs = require("fs");
const path = require("path");
const stt = require("./stt");
const { mix, RATE } = require("./stt-live");

// Peak under which a track is not sent for transcription. Real mics peak at 0.0005 to 0.002 in full speech, so keep it low.
const SILENCE = 0.0005;
let meetings = null;
let notify = () => {};
let onFinal = () => {};
let getLanguage = () => "fr";
const queue = [];
let running = false;
let pauseUntil = 0;
let wake = null;   // lets retry() cut a pause short
let notifyHealth = () => {};
// Meetings whose transcription is blocked: id -> { code, error }. Kept until no chunk is stuck any more, so the
// banner survives a page reload and chunks given up after 6 tries stay visible.
const health = new Map();
// transcription.log in the data folder: one line per chunk event, so a late transcript can be measured at the user's.
// Never a key nor transcribed text: ids, timings, engine, counts and a sanitised error only.
let logFile = null;
const LOG_MAX = 512 * 1024;

function log(event, j, fields = {}) {
  if (!logFile) return;
  const parts = [new Date().toISOString(), event, `${j.id} r${j.rec} #${j.index}`];
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null && v !== "") parts.push(`${k}=${v}`);
  try {
    // Simple rotation: past the size limit the file becomes transcription.old.log (one previous file kept).
    if (fs.existsSync(logFile) && fs.statSync(logFile).size > LOG_MAX) fs.renameSync(logFile, logFile.replace(/\.log$/, ".old.log"));
    fs.appendFileSync(logFile, parts.join(" ") + "\n", "utf8");
  } catch (_) {}
}

// Error details come from the provider: strip anything that looks like a key and keep one short line.
function cleanError(e) {
  return JSON.stringify(String(e || "")
    .replace(/(key|token|authorization|bearer)[=: ]+\S+/gi, "$1=***")
    .replace(/\b(AIza[\w-]{10,}|sk-[\w-]{10,}|gsk_[\w-]{10,})/g, "***")
    .replace(/\s+/g, " ")
    .slice(0, 200));
}

function init(opts) {
  meetings = opts.meetings;
  if (opts.notify) notify = opts.notify;
  if (opts.getLanguage) getLanguage = opts.getLanguage;
  if (opts.onFinal) onFinal = opts.onFinal;
  if (opts.onHealth) notifyHealth = opts.onHealth;
  if (opts.dataDir) {
    try { fs.mkdirSync(opts.dataDir, { recursive: true }); } catch (_) {}
    logFile = path.join(opts.dataDir, "transcription.log");
  }
  setTimeout(resumePending, 5000);
  setInterval(resumePending, 5 * 60000).unref();
}

// Live mode sends a chunk every few seconds: past this many chunks waiting, or at the first failure, the engine
// cannot keep up and the recorder goes back to 15-30 s chunks for the rest of the recording.
const LIVE_BACKLOG = 4;
function liveOff(j, reason) {
  if (meetings.isLive && meetings.isLive(j.id) && meetings.setLive(false, reason)) log("live-off", j, { reason });
}

const key = (j) => `${j.id}|${j.rec}|${j.index}`;
function enqueue(id, entry) {
  const j = { id, rec: entry.rec || 1, index: entry.index };
  if (!queue.some((q) => key(q) === key(j))) {
    queue.push(j);
    log("queued", j, { queue: queue.length });
    // Tell the page right away, so the dots show from the first chunk instead of after its transcript comes back.
    const pending = pendingCount(id);
    notify(id, { pending });
    if (pending > LIVE_BACKLOG) liveOff(j, "slow");
  }
  pump();
}

function resumePending() {
  for (const n of meetings.list()) {
    const m = meetings.read(n.id);
    if (!m) continue;
    for (const c of m.chunks) if (c.audio && !c.transcribed) enqueue(m.id, c);
  }
}

// Chunks that still have their audio but no text, and are not waiting in the queue (given up after 6 tries).
function stuckCount(id) {
  const m = meetings.read(id);
  if (!m) return 0;
  return m.chunks.filter((c) => c.audio && !c.transcribed && !queue.some((q) => key(q) === key({ id, rec: c.rec || 1, index: c.index }))).length;
}

function setHealth(id, code, error) {
  const old = health.get(id);
  if (old && old.code === code && old.error === error) return;
  health.set(id, { code, error });
  notifyHealth(healthList());
}
function clearHealth(id) {
  if (health.has(id) && !stuckCount(id)) { health.delete(id); notifyHealth(healthList()); }
}
function healthList() {
  const out = [];
  for (const [id, h] of health) {
    const m = meetings.read(id);
    const pending = pendingCount(id);
    if (!m || !pending) { health.delete(id); continue; }
    out.push({ id, title: m.title || "", code: h.code, error: h.error, pending });
  }
  return out;
}

// "Réessayer": forget the pause and the tries, and queue every chunk that still has audio and no text
// (also the ones given up after 6 tries). One meeting, or all of them without id.
function retry(id) {
  pauseUntil = 0;
  const ids = id ? [id] : meetings.list().map((n) => n.id);
  let count = 0;
  for (const mid of ids) {
    const m = meetings.read(mid);
    if (!m) continue;
    for (const c of m.chunks) {
      if (!c.audio || c.transcribed) continue;
      const j = { id: mid, rec: c.rec || 1, index: c.index };
      const q = queue.find((x) => key(x) === key(j));
      if (q) q.tries = 0; else queue.push(j);
      count++;
    }
  }
  if (wake) wake();
  pump();
  return count;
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
      if (wait > 0) await new Promise((r) => { const t = setTimeout(r, wait); wake = () => { clearTimeout(t); r(); }; });
      wake = null;
      const j = queue[0];
      const r = await handle(j).catch((e) => ({ retry: true, error: e.message }));
      if (r && r.retry) {
        // The chunk stays at the head of the queue, so a quota or network error retries it later.
        j.tries = (j.tries || 0) + 1;
        log(j.tries >= 6 ? "gave-up" : "failed", j, { ms: r.ms, code: r.code || "unknown", try: j.tries, error: cleanError(r.error) });
        if (j.tries >= 6) { queue.shift(); console.error("[Jarvis] Transcription abandonnée pour l'instant :", r.error); }
        else pauseUntil = Date.now() + Math.min(5 * 60000, 20000 * j.tries);
        liveOff(j, "error");
        setHealth(j.id, r.code || "unknown", r.error || "");
        notify(j.id, { pending: pendingCount(j.id), missing: missingOf(j.id), error: r.error || "", errorCode: r.code || "" });
        continue;
      }
      queue.shift();
    }
  } finally {
    running = false;
  }
}

// ---- True live stream (#159) ----
// Display only: the text that comes back is kept in memory and shown under the transcript until the chunks covering
// it are transcribed. One recording at a time, so one stream. live = what the page shows for the last streamed meeting.
const NO_AUDIO_MS = 8000;   // an older Jarvis.exe ignores the "stream" command: no audio after this = give up
const LIVE_MAX = 300;
let stream = null;
let live = null;            // { id, rec, entries: [{ pos, text }], interim }
let liveTimer = null;

// End of the audio already transcribed for this recording: chunks in order, stopping at the first one still waiting.
function coveredUntil(m, rec) {
  let end = 0;
  for (const c of m.chunks.filter((x) => (x.rec || 1) === rec).sort((a, b) => a.index - b.index)) {
    if (c.audio && !c.transcribed) break;
    end = Math.max(end, (c.offset || 0) + (c.duration || 0));
  }
  return end;
}

// Live text not yet covered by the transcript. pos = where the stream was when the text came back, so the
// utterance ended a little before it: one second of slack.
function liveView(id, m = null) {
  if (!live || live.id !== id) return null;
  m = m || meetings.read(id);
  const covered = m ? coveredUntil(m, live.rec) : 0;
  live.entries = live.entries.filter((e) => e.pos - 1 > covered);
  return { text: live.entries.map((e) => e.text), interim: live.interim || "", streaming: !!(stream && stream.id === id) };
}

// Interim hypotheses come several times a second: one page update per 150 ms at most.
function pushLive(now) {
  if (!live) return;
  if (liveTimer && !now) return;
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => { liveTimer = null; if (live) notify(live.id, { live: liveView(live.id) }); }, now ? 0 : 150);
}

function streamStop() {
  const s = stream;
  if (!s) return;
  stream = null;
  clearTimeout(s.watchdog);
  s.conn.stop();
  pushLive(true);
}

function streamStart(id, rec) {
  streamStop();
  const j = { id, rec, index: 0 };
  live = { id, rec, entries: [], interim: "" };
  const s = { id, rec, pos: 0, gotPcm: false, live };
  const giveUp = (reason) => {
    if (stream !== s) return;
    log("live-off", j, { reason: "stream", error: cleanError(reason) });
    streamStop();
    meetings.streamFailed(id, "stream");
  };
  s.conn = stt.openLive({
    onText: (text) => {
      s.live.entries.push({ pos: s.pos, text });
      if (s.live.entries.length > LIVE_MAX) s.live.entries.shift();
      s.live.interim = "";
      if (live === s.live) pushLive(true);
    },
    onInterim: (text) => { if (text !== s.live.interim) { s.live.interim = text; if (live === s.live) pushLive(false); } },
    onState: ({ ms }) => log("live-on", j, { ms }),
    onEnd: giveUp,
  });
  s.watchdog = setTimeout(() => { if (!s.gotPcm) giveUp("no audio from the recorder"); }, NO_AUDIO_MS);
  stream = s;
  log("live-start", j);
}

function onStream(id, rec, on) {
  if (on) streamStart(id, rec);
  else if (stream && stream.id === id) streamStop();
}

// mic, sys: the two tracks of the same samples (16 kHz mono 16-bit); at: first sample since the recording started.
function livePcm(id, rec, at, mic, sys) {
  const s = stream;
  if (!s || s.id !== id || s.rec !== rec) return false;
  const pcm = mix(mic, sys);
  if (!pcm.length) return false;
  s.gotPcm = true;
  s.pos = (at + pcm.length / 2) / RATE;
  s.conn.push(pcm);
  return true;
}

const missingOf = (id) => { const m = meetings.read(id); return m ? meetings.missingChunks(m) : []; };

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
  let used = null;
  let ms = 0;
  if (mic || pc) {
    log("start", j, { tracks: [mic && "mic", pc && "pc"].filter(Boolean).join("+"), bytes: (mic ? mic.length : 0) + (pc ? pc.length : 0) });
    const t0 = Date.now();
    const r = await stt.transcribeChunk({ mic, pc }, { language: getLanguage() || "fr", attendees: m.attendees || [], duration: c.duration || 30 })
      .catch((e) => ({ retry: true, error: e.message }));
    ms = Date.now() - t0;
    if (r.retry) return { ...r, ms };
    segments = r.segments || [];
    used = r.used;
  }
  // A backup service of the chain may have answered: the privacy badge must name it.
  const engine = (used && used.engine) || stt.currentEngine();
  const host = used ? used.host : stt.transcriptionHost();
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
      const start = Math.max(0, Math.min(+s.start_time || 0, fc.duration || 30));
      const end = Math.max(start, Math.min(+s.end_time || start, fc.duration || 30));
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
  fc.transcribedAt = new Date().toISOString();
  if (mic || pc) fc.transcribeMs = ms;
  // Both tracks under the threshold: nothing was sent (kept in reunion.json for diagnosis, never shown).
  if (!hasMic && !hasPc) fc.silent = true;
  fc.engine = engine;
  fresh.engines = [...new Set([...(fresh.engines || []), engine])];
  if (host) fresh.engineHosts = [...new Set([...(fresh.engineHosts || []), host])];
  cleanupAudio(fresh, fc);
  log(mic || pc ? "done" : "silent", j, mic || pc ? { ms, engine, host, segments: added.length } : {});
  const final = finalPass(fresh);
  meetings.write(fresh);
  clearHealth(j.id);
  const lv = liveView(j.id, fresh);
  notify(j.id, { segments: fresh.transcript, pending: pendingCount(j.id), missing: meetings.missingChunks(fresh), error: "", errorCode: "", ...(lv ? { live: lv } : {}) });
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
  if (final) { notify(id, { segments: m.transcript, pending: 0, missing: [], error: "" }); onFinal(id); }
}

module.exports = {
  init, enqueue, pendingCount, onRecordingEnded, resumePending, retry, health: healthList,
  streamReady: () => stt.liveReady(), onStream, livePcm, liveView,
  _test: { finalPass, queue, health, coveredUntil },
};
