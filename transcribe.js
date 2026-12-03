
const fs = require("fs");
const path = require("path");
const { languageName } = require("./languages");

const API = "https://generativelanguage.googleapis.com/v1beta";
const SILENCE = 0.002;
let meetings = null;
let getApiKey = () => null;
let getModel = () => "gemini-flash-latest";
let notify = () => {};
let onFinal = () => {};
let getLanguage = () => "fr";
const queue = [];
let running = false;
let pauseUntil = 0;

function init(opts) {
  meetings = opts.meetings;
  if (opts.getApiKey) getApiKey = opts.getApiKey;
  if (opts.getModel) getModel = opts.getModel;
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
        notify(j.id, { pending: pendingCount(j.id), error: r.error || "" });
        continue;
      }
      queue.shift();
    }
  } finally {
    running = false;
  }
}

function wavB64(dir, rel) {
  if (!rel) return null;
  const f = path.join(dir, rel);
  return fs.existsSync(f) ? fs.readFileSync(f).toString("base64") : null;
}

function cleanupAudio(m, c) {
  const dir = path.join(meetings.dirOf(m.id), "audio");
  for (const rel of [c.mic, c.sys]) if (rel) try { fs.unlinkSync(path.join(dir, rel)); } catch (_) {}
  c.audio = false; c.mic = null; c.sys = null;
  // Keep the folder of the recording in progress: the recorder writes its next chunk there.
  const st = meetings.publicState();
  const live = st.active && st.id === m.id && (st.recording || st.stopping) ? "r" + st.rec : null;
  try {
    for (const sub of fs.readdirSync(dir)) {
      const p = path.join(dir, sub);
      if (sub !== live && fs.statSync(p).isDirectory() && !fs.readdirSync(p).length) fs.rmdirSync(p);
    }
    if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
  } catch (_) {}
}

const SCHEMA = {
  type: "OBJECT",
  properties: {
    segments: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          track: { type: "STRING", enum: ["micro", "pc"] },
          speaker: { type: "STRING" },
          start: { type: "NUMBER" },
          end: { type: "NUMBER" },
          text: { type: "STRING" },
        },
        required: ["track", "start", "text"],
      },
    },
  },
  required: ["segments"],
};

async function callGemini(parts) {
  const apiKey = getApiKey();
  if (!apiKey) return { retry: true, error: "Pas de clé Gemini." };
  const models = [...new Set([getModel(), "gemini-flash-latest", "gemini-flash-lite-latest"])];
  let last = { retry: true, error: "" };
  for (const model of models) {
    let res, data;
    try {
      res = await fetch(`${API}/models/${model}:generateContent`, {
        signal: AbortSignal.timeout(120000),
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0, maxOutputTokens: 16384, responseMimeType: "application/json", responseSchema: SCHEMA },
        }),
      });
      data = await res.json().catch(() => ({}));
    } catch (e) {
      last = { retry: true, error: "Gemini ne répond pas (" + e.name + ")." };
      continue;
    }
    if (res.status === 200) {
      const txt = (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
      try { return { segments: JSON.parse(txt).segments || [] }; }
      catch (_) { last = { retry: true, error: "Réponse de Gemini illisible." }; continue; }
    }
    const msg = (data.error && data.error.message) || "";
    if (res.status === 429) return { retry: true, error: "Limite gratuite de Gemini atteinte : la transcription reprendra toute seule." };
    if (res.status === 404 || res.status >= 500) { last = { retry: true, error: `Gemini (${res.status}) ${msg}`.trim() }; continue; }
    return { retry: true, error: `Gemini refuse la transcription (${res.status}) ${msg}`.trim() };
  }
  return last;
}

function promptFor(m, hasMic, hasPc) {
  const who = (m.attendees || []).map((a) => a.name || a.email).filter(Boolean);
  return [
    `Tu transcris une minute d'une réunion (le plus souvent en ${languageName(getLanguage() || "fr")} ; transcris chaque phrase dans la langue où elle est dite).`,
    hasMic && hasPc
      ? "Tu reçois deux pistes audio de la même minute, synchronisées : la piste 1 « micro » est le micro de l'utilisateur (c'est lui, « Moi ») ; la piste 2 « pc » est le son de son ordinateur (les autres participants de la visio)."
      : hasMic
        ? "Tu reçois une seule piste audio : « micro », le micro de l'utilisateur (« Moi »). Le son de l'ordinateur était muet."
        : "Tu reçois une seule piste audio : « pc », le son de l'ordinateur de l'utilisateur (les autres participants). Son micro était muet.",
    "Transcris fidèlement, mot à mot, en ponctuant correctement. N'invente rien, ne résume pas, ne traduis pas.",
    "Découpe en phrases ou groupes de phrases (un segment toutes les 5 à 20 secondes environ), avec start et end en secondes depuis le début de la minute.",
    "track = la piste où la parole est enregistrée. Le micro capte parfois aussi le haut-parleur : si une même phrase s'entend sur les deux pistes, garde-la une seule fois, dans la piste où elle est la plus nette (en général « pc » pour les autres).",
    "speaker : pour la piste micro, mets « Moi ». Pour la piste pc, distingue les voix : « Interlocuteur 1 », « Interlocuteur 2 »… (garde le même numéro pour une même voix)" +
      (who.length ? `. Participants prévus : ${who.join(", ")} ; utilise un prénom seulement si la personne est clairement identifiable (elle se présente ou on l'appelle par son nom).` : "."),
    "Ignore les silences, bruits, musiques. S'il n'y a aucune parole, renvoie une liste vide.",
  ].join("\n");
}

async function handle(j) {
  const m = meetings.read(j.id);
  if (!m) return;
  const c = m.chunks.find((x) => (x.rec || 1) === j.rec && x.index === j.index);
  if (!c || c.transcribed) return;
  const dir = path.join(meetings.dirOf(m.id), "audio");
  const hasMic = c.micPeak >= SILENCE, hasPc = c.sysPeak >= SILENCE;
  const mic = hasMic ? wavB64(dir, c.mic) : null;
  const pc = hasPc ? wavB64(dir, c.sys) : null;
  let segments = [];
  if (mic || pc) {
    const parts = [{ text: promptFor(m, !!mic, !!pc) }];
    if (mic) parts.push({ text: "Piste « micro » :" }, { inlineData: { mimeType: "audio/wav", data: mic } });
    if (pc) parts.push({ text: "Piste « pc » :" }, { inlineData: { mimeType: "audio/wav", data: pc } });
    const r = await callGemini(parts);
    if (r.retry) return r;
    segments = r.segments;
  }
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
      const me = s.track === "micro";
      const start = Math.max(0, Math.min(+s.start || 0, fc.duration || 60));
      const end = Math.max(start, Math.min(+s.end || start, fc.duration || 60));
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
  cleanupAudio(fresh, fc);
  const final = finalPass(fresh);
  meetings.write(fresh);
  notify(j.id, { segments: fresh.transcript, pending: fresh.chunks.filter((x) => !x.transcribed && x.audio).length, error: "" });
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
  const final = finalPass(m);
  meetings.write(m);
  if (final) { notify(id, { segments: m.transcript, pending: 0, error: "" }); onFinal(id); }
}

module.exports = { init, enqueue, pendingCount, onRecordingEnded, _test: { promptFor, finalPass } };
