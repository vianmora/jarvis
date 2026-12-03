// Speech-to-text engines shared by meeting transcription, dictation and the setup screens.
// Every engine returns the same shapes, so meetings.js and the summaries never depend on the engine.
const fs = require("fs");
const path = require("path");
const { languageName } = require("./languages");

const GEMINI_API = "https://generativelanguage.googleapis.com/v1beta";
const TRANSCRIPTION_ENGINES = ["gemini", "openai", "local"];
const DICTATION_ENGINES = ["chrome", "openai", "local"];

let cfg = { dataDir: __dirname, getSettings: () => ({}), getKeys: () => ({}), getGeminiModel: () => "", getProviderKey: () => "" };
function configure(opts) { cfg = { ...cfg, ...opts }; local.configure(cfg); }

const ctx = (o = {}) => ({ settings: o.settings || cfg.getSettings(), keys: o.keys || cfg.getKeys(), language: o.language || (o.settings || cfg.getSettings()).language || "fr" });
const toBuffer = (x) => (Buffer.isBuffer(x) ? x : x && fs.existsSync(x) ? fs.readFileSync(x) : null);

// Falls back to the chat provider's key when the user points transcription at the same service.
function apiKeyFor(kind, settings, keys) {
  const own = keys[kind === "dictation" ? "DICTATION_API_KEY" : "TRANSCRIPTION_API_KEY"];
  if (own) return own;
  const base = String(settings[kind === "dictation" ? "dictationBaseUrl" : "transcriptionBaseUrl"] || "").replace(/\/+$/, "");
  return base ? cfg.getProviderKey(base) || "" : "";
}

// ---- Gemini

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

function geminiModels(keys) {
  return [...new Set([keys.GEMINI_MODEL || cfg.getGeminiModel() || "gemini-flash-latest", "gemini-flash-latest", "gemini-flash-lite-latest"])];
}

async function callGemini(apiKey, models, parts, generationConfig) {
  if (!apiKey) return { retry: true, error: "Pas de clé Gemini." };
  let last = { retry: true, error: "" };
  for (const model of models) {
    let res, data;
    try {
      res = await fetch(`${GEMINI_API}/models/${model}:generateContent`, {
        signal: AbortSignal.timeout(120000),
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig }),
      });
      data = await res.json().catch(() => ({}));
    } catch (e) {
      last = { retry: true, error: "Gemini ne répond pas (" + e.name + ")." };
      continue;
    }
    if (res.status === 200) return { text: (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("") };
    const msg = (data.error && data.error.message) || "";
    if (res.status === 429) return { retry: true, error: "Limite gratuite de Gemini atteinte : la transcription reprendra toute seule." };
    if (res.status === 404 || res.status >= 500) { last = { retry: true, error: `Gemini (${res.status}) ${msg}`.trim() }; continue; }
    return { retry: true, error: `Gemini refuse la transcription (${res.status}) ${msg}`.trim() };
  }
  return last;
}

function geminiPrompt({ language, attendees = [], hasMic, hasPc }) {
  const who = attendees.map((a) => (typeof a === "string" ? a : a.name || a.email)).filter(Boolean);
  return [
    `Tu transcris une minute d'une réunion (le plus souvent en ${languageName(language || "fr")} ; transcris chaque phrase dans la langue où elle est dite).`,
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

// Gemini hears both tracks in one call, which lets it drop the echo of the speakers in the mic.
async function geminiChunk(tracks, { language, attendees, keys }) {
  const mic = tracks.mic && tracks.mic.toString("base64");
  const pc = tracks.pc && tracks.pc.toString("base64");
  const parts = [{ text: geminiPrompt({ language, attendees, hasMic: !!mic, hasPc: !!pc }) }];
  if (mic) parts.push({ text: "Piste « micro » :" }, { inlineData: { mimeType: "audio/wav", data: mic } });
  if (pc) parts.push({ text: "Piste « pc » :" }, { inlineData: { mimeType: "audio/wav", data: pc } });
  const r = await callGemini(keys.GEMINI_API_KEY, geminiModels(keys), parts,
    { temperature: 0, maxOutputTokens: 16384, responseMimeType: "application/json", responseSchema: SCHEMA });
  if (r.retry) return r;
  try {
    const segs = JSON.parse(r.text).segments || [];
    return { segments: segs.map((s) => ({ track: s.track === "micro" ? "mic" : "pc", speaker: s.speaker, start_time: +s.start || 0, end_time: +s.end || +s.start || 0, text: s.text })) };
  } catch (_) { return { retry: true, error: "Réponse de Gemini illisible." }; }
}

async function geminiClip(buf, { mime, language, keys }) {
  const prompt = `Transcris mot à mot ce que dit la personne (le plus souvent en ${languageName(language || "fr")}), avec la ponctuation. Renvoie seulement le texte, sans commentaire. S'il n'y a aucune parole, renvoie un texte vide.`;
  const r = await callGemini(keys.GEMINI_API_KEY, geminiModels(keys),
    [{ text: prompt }, { inlineData: { mimeType: mime || "audio/webm", data: buf.toString("base64") } }], { temperature: 0, maxOutputTokens: 4096 });
  return r.retry ? { error: r.error } : { text: String(r.text || "").trim() };
}

// ---- OpenAI-compatible /audio/transcriptions (OpenAI, Mistral Voxtral, Scaleway, a local whisper-server…)

const EXT = { "audio/wav": "wav", "audio/x-wav": "wav", "audio/webm": "webm", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/flac": "flac" };

async function openaiTranscribe(buf, { baseUrl, model, apiKey, mime = "audio/wav", language, name = "Le service de transcription", verbose = true }) {
  const base = String(baseUrl || "").replace(/\/+$/, "");
  if (!base) return { retry: true, error: "Adresse du service de transcription manquante : complète-la dans les réglages." };
  const form = new FormData();
  const type = String(mime).split(";")[0];
  form.append("file", new Blob([buf], { type }), "audio." + (EXT[type] || "wav"));
  form.append("model", model || "whisper-1");
  if (language) form.append("language", String(language).slice(0, 2));
  form.append("temperature", "0");
  if (verbose) { form.append("response_format", "verbose_json"); form.append("timestamp_granularities[]", "segment"); }
  let res, data;
  try {
    res = await fetch(`${base}/audio/transcriptions`, { method: "POST", body: form, headers: apiKey ? { Authorization: "Bearer " + apiKey } : {}, signal: AbortSignal.timeout(180000) });
    const raw = await res.text();
    try { data = JSON.parse(raw); } catch (_) { data = { text: raw }; }
  } catch (e) {
    return { retry: true, error: `${name} ne répond pas (${e.name}).` };
  }
  if (res.status === 200) return { data };
  const msg = (data && data.error && (data.error.message || data.error)) || "";
  // Some services (gpt-4o-transcribe, Voxtral) refuse verbose_json: plain text still works.
  if (verbose && res.status === 400 && /response_format|verbose|timestamp/i.test(String(msg))) return openaiTranscribe(buf, { baseUrl, model, apiKey, mime, language, name, verbose: false });
  if (res.status === 401 || res.status === 403) return { retry: true, error: `${name} refuse la clé. Vérifie-la dans les réglages.` };
  if (res.status === 429) return { retry: true, error: `${name} : limite atteinte ou crédit épuisé. La transcription reprendra toute seule.` };
  return { retry: true, error: `${name} (${res.status}) ${typeof msg === "string" ? msg : ""}`.trim() };
}

function segmentsFrom(data, duration) {
  const list = Array.isArray(data.segments) && data.segments.length ? data.segments : String(data.text || "").trim() ? [{ start: 0, end: duration || 0, text: data.text }] : [];
  return list.map((s) => ({ start_time: +s.start || 0, end_time: +s.end || +s.start || 0, text: String(s.text || "").trim() })).filter((s) => s.text && !isHallucination(s.text));
}

// Whisper invents these on silence or music.
const HALLUCINATIONS = /^(\[.*\]|\(.*\)|♪+|sous-titr|merci d'avoir regardé|thanks for watching|subtitles by|amara\.org)/i;
const isHallucination = (t) => HALLUCINATIONS.test(t.trim());

const words = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
// The mic hears the speakers too: drop a "Moi" segment that repeats what the PC track says at the same time.
function dropEcho(mic, pc) {
  return mic.filter((m) => {
    const mw = words(m.text);
    if (!mw.length) return false;
    return !pc.some((p) => {
      if (p.end_time < m.start_time - 2 || p.start_time > m.end_time + 2) return false;
      const pw = new Set(words(p.text));
      return mw.filter((w) => pw.has(w)).length / mw.length >= 0.6;
    });
  });
}

async function perTrack(tracks, run) {
  const out = {};
  for (const track of ["mic", "pc"]) {
    if (!tracks[track]) continue;
    const r = await run(tracks[track], track);
    if (r.retry) return r;
    out[track] = r.segments;
  }
  const pc = (out.pc || []).map((s) => ({ ...s, track: "pc", speaker: "Les autres" }));
  const mic = dropEcho(out.mic || [], pc).map((s) => ({ ...s, track: "mic", speaker: "Moi" }));
  return { segments: mic.concat(pc).sort((a, b) => a.start_time - b.start_time) };
}

// ---- Public interface

function normaliseTracks(input, track) {
  if (Buffer.isBuffer(input) || typeof input === "string") return { [track === "pc" ? "pc" : "mic"]: toBuffer(input) };
  return { mic: toBuffer(input && input.mic), pc: toBuffer(input && input.pc) };
}

// input: a WAV (path or Buffer) with { track }, or { mic, pc } for both tracks of the same minute.
// Returns { segments: [{ track, speaker, start_time, end_time, text }] } with times from the start of the chunk,
// or { retry: true, error } when the engine is unavailable: the caller keeps the audio and tries again later.
async function transcribeChunk(input, opts = {}) {
  const { settings, keys, language } = ctx(opts);
  const tracks = normaliseTracks(input, opts.track);
  if (!tracks.mic && !tracks.pc) return { segments: [] };
  const engine = currentEngine(settings);
  if (engine === "openai") {
    const o = { baseUrl: settings.transcriptionBaseUrl, model: settings.transcriptionModel, apiKey: apiKeyFor("transcription", settings, keys), language };
    return perTrack(tracks, async (buf) => {
      const r = await openaiTranscribe(buf, o);
      return r.retry ? r : { segments: segmentsFrom(r.data, opts.duration) };
    });
  }
  if (engine === "local") {
    const ready = await local.ensureRunning();
    if (ready.error) return { retry: true, error: ready.error };
    return perTrack(tracks, async (buf) => {
      const r = await openaiTranscribe(buf, { baseUrl: ready.baseUrl, language, name: "La transcription locale" });
      return r.retry ? r : { segments: segmentsFrom(r.data, opts.duration) };
    });
  }
  return geminiChunk(tracks, { language, attendees: opts.attendees, keys });
}

// A short clip for dictation. Returns { text } or { error }.
async function transcribeClip(buf, opts = {}) {
  const { settings, keys, language } = ctx(opts);
  if (!buf || !buf.length) return { text: "" };
  const engine = opts.engine || settings.dictationEngine;
  const mime = opts.mime || "audio/webm";
  if (engine === "openai") {
    const r = await openaiTranscribe(buf, { baseUrl: settings.dictationBaseUrl, model: settings.dictationModel, apiKey: apiKeyFor("dictation", settings, keys), mime, language, name: "Le service de dictée", verbose: false });
    return r.retry ? { error: r.error } : { text: String(r.data.text || "").trim() };
  }
  if (engine === "local") {
    const ready = await local.ensureRunning();
    if (ready.error) return { error: ready.error };
    const r = await openaiTranscribe(buf, { baseUrl: ready.baseUrl, mime, language, name: "La transcription locale", verbose: false });
    return r.retry ? { error: r.error } : { text: String(r.data.text || "").trim() };
  }
  // "chrome" dictation runs in the page; a clip sent here then goes to Gemini.
  return geminiClip(buf, { mime, language, keys });
}

function currentEngine(settings = cfg.getSettings()) {
  return TRANSCRIPTION_ENGINES.includes(settings.transcriptionEngine) ? settings.transcriptionEngine : "gemini";
}

// Where meeting audio goes when it leaves this PC, kept on each note for its privacy badge.
function transcriptionHost(settings = cfg.getSettings()) {
  if (currentEngine(settings) !== "openai") return "";
  try { return new URL(settings.transcriptionBaseUrl).hostname; } catch (_) { return ""; }
}

function isReady(kind, settings = cfg.getSettings(), keys = cfg.getKeys()) {
  const engine = kind === "dictation" ? settings.dictationEngine : settings.transcriptionEngine;
  if (engine === "chrome") return true;
  if (engine === "local") return local.status().installed;
  if (engine === "openai") {
    const base = kind === "dictation" ? settings.dictationBaseUrl : settings.transcriptionBaseUrl;
    return Boolean(base && (apiKeyFor(kind, settings, keys) || /^http:\/\/(127\.0\.0\.1|localhost)/.test(base)));
  }
  return Boolean(keys.GEMINI_API_KEY);
}

const local = require("./stt-local");

module.exports = {
  configure, transcribeChunk, transcribeClip, isReady, currentEngine, transcriptionHost, local,
  TRANSCRIPTION_ENGINES, DICTATION_ENGINES,
  _test: { geminiPrompt, segmentsFrom, dropEcho, isHallucination },
};
