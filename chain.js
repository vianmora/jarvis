// Ordered provider chains, one for the dialog and one for meeting transcription.
// Each entry is one provider (so one key) with its checked models, in order, and an optional daily request cap.
// Requests are counted per entry in compteurs.json, reset at local midnight.
const fs = require("fs");
const path = require("path");
const { PROVIDERS } = require("./providers");

const KINDS = ["chat", "transcription"];
const MODEL_RE = /^[a-z0-9][a-z0-9._:\/@-]{1,120}$/i;
const URL_RE = /^https?:\/\/[^\s"'<>]{3,300}$/i;
const MAX_ENTRIES = 8;
const MAX_MODELS = 12;
const MAX_CAP = 1000000;

// Checked by default when a provider is added. OpenRouter's free models change often: picked from its ":free" list instead.
const CHAT_DEFAULTS = {
  gemini: ["gemini-flash-latest", "gemini-flash-lite-latest"],
  groq: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"],
};
// Services that can transcribe meeting audio, with their default models.
const STT_DEFAULTS = {
  gemini: ["gemini-flash-latest", "gemini-flash-lite-latest"],
  groq: ["whisper-large-v3-turbo", "whisper-large-v3"],
  openai: ["whisper-1"],
  mistral: ["voxtral-mini-latest"],
  custom: [],
  local: [],
};

const known = (kind, id) => (kind === "transcription" ? Object.prototype.hasOwnProperty.call(STT_DEFAULTS, id) : !!PROVIDERS[id]);
const needsUrl = (id) => id === "custom" || id === "ollama";

function normalizeEntry(kind, e) {
  if (!e || typeof e !== "object") return null;
  const provider = String(e.provider || "");
  if (!known(kind, provider)) return null;
  const baseUrl = needsUrl(provider) && URL_RE.test(String(e.baseUrl || "")) ? String(e.baseUrl).replace(/\/+$/, "") : "";
  const models = [...new Set((Array.isArray(e.models) ? e.models : []).map(String).filter((m) => MODEL_RE.test(m)))].slice(0, MAX_MODELS);
  const n = Math.floor(Number(e.cap));
  const cap = Number.isFinite(n) && n > 0 ? Math.min(n, MAX_CAP) : 0;
  return { provider, baseUrl, models, cap };
}

function normalizeChain(kind, list) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const e = normalizeEntry(kind, raw);
    if (e && !out.some((x) => x.provider === e.provider)) out.push(e);
    if (out.length >= MAX_ENTRIES) break;
  }
  return out;
}

// Settings written before the chains existed hold a single provider: they become a one-entry chain.
function legacyChat(s) {
  const provider = PROVIDERS[s.provider] ? s.provider : "gemini";
  const model = s.model && s.model !== "auto" && MODEL_RE.test(s.model) ? [s.model] : [];
  return [{ provider, baseUrl: needsUrl(provider) && URL_RE.test(String(s.baseUrl || "")) ? String(s.baseUrl).replace(/\/+$/, "") : "", models: model, cap: 0 }];
}
function legacyTranscription(s) {
  const engine = s.transcriptionEngine;
  if (engine === "local") return [{ provider: "local", baseUrl: "", models: [], cap: 0 }];
  if (engine === "openai") {
    const model = MODEL_RE.test(String(s.transcriptionModel || "")) ? [s.transcriptionModel] : [];
    const url = URL_RE.test(String(s.transcriptionBaseUrl || "")) ? String(s.transcriptionBaseUrl).replace(/\/+$/, "") : "";
    const named = ["groq", "openai", "mistral"].find((id) => PROVIDERS[id].base === url);
    return [{ provider: named || "custom", baseUrl: named ? "" : url, models: model, cap: 0 }];
  }
  return [{ provider: "gemini", baseUrl: "", models: [], cap: 0 }];
}

function chatChainOf(s) {
  const c = normalizeChain("chat", s && s.chain);
  return c.length ? c : legacyChat(s || {});
}
function transcriptionChainOf(s) {
  const c = normalizeChain("transcription", s && s.transcriptionChain);
  return c.length ? c : legacyTranscription(s || {});
}

// Puts the entry first, keeping the cap of the same provider if it was already in the chain.
function withHead(chain, entry) {
  const old = chain.find((x) => x.provider === entry.provider);
  return [{ ...(old || { cap: 0, models: [] }), ...entry }, ...chain.filter((x) => x.provider !== entry.provider)].slice(0, MAX_ENTRIES);
}

// The single-provider fields other parts of Jarvis still read (status, privacy badges, summaries) follow the head of each chain.
function chatLegacyFields(chain) {
  const h = chain[0];
  return { provider: h.provider, baseUrl: h.baseUrl, model: h.models[0] || "auto" };
}
function transcriptionLegacyFields(chain, providerBase) {
  const h = chain[0];
  if (h.provider === "gemini" || h.provider === "local") return { transcriptionEngine: h.provider };
  return { transcriptionEngine: "openai", transcriptionBaseUrl: h.baseUrl || providerBase(h.provider) || "", transcriptionModel: h.models[0] || STT_DEFAULTS[h.provider][0] || "" };
}

// Local calendar day: the cap resets at the user's midnight, not UTC's.
function dayOf(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function createCounters(file, now = () => new Date()) {
  let data = null;
  function load() {
    const day = dayOf(now());
    if (data && data.day === day) return data;
    try { data = JSON.parse(fs.readFileSync(file, "utf8")); } catch (_) { data = null; }
    if (!data || data.day !== day || typeof data.counts !== "object" || !data.counts) data = { day, counts: {} };
    return data;
  }
  const key = (kind, id) => kind + ":" + id;
  return {
    used: (kind, id) => load().counts[key(kind, id)] || 0,
    add(kind, id) {
      const d = load();
      d.counts[key(kind, id)] = (d.counts[key(kind, id)] || 0) + 1;
      try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(d, null, 2), "utf8"); } catch (_) {}
      return d.counts[key(kind, id)];
    },
    day: () => load().day,
  };
}

const shared = new Map();
function countersFor(dataDir) {
  const file = path.join(dataDir, "compteurs.json");
  if (!shared.has(file)) shared.set(file, createCounters(file));
  return shared.get(file);
}

// Moves on to the next entry when the service is out of quota (429), overloaded (5xx), too slow (0, 408),
// does not know the model (404), has no key yet, or the entry reached its cap.
const switchable = (r) => !!(r.capped || r.missing || r.status === 0 || r.status === 404 || r.status === 408 || r.status === 429 || r.status >= 500);

// attempt(entry, spend) returns { ok: true, ... } or { status, error, missing?, capped? }.
// spend() counts one request for the entry and returns false once its cap is reached: the attempt then stops with { capped: true }.
async function run(kind, entries, counters, attempt, { deadline = Infinity, minLeft = 4000, now = Date.now } = {}) {
  let first = null, firstMissing = null;
  for (const entry of entries) {
    if (now() > deadline - minLeft) break;
    const over = () => !!(counters && entry.cap && counters.used(kind, entry.provider) >= entry.cap);
    if (over()) continue;
    const spend = () => { if (over()) return false; if (counters) counters.add(kind, entry.provider); return true; };
    const r = await attempt(entry, spend);
    if (r && r.ok) return { ...r, entry };
    const res = r || { status: 0 };
    if (!res.capped) {
      if (res.missing) firstMissing = firstMissing || { ...res, entry };
      else first = first || { ...res, entry };
    }
    if (!switchable(res)) return { ...res, entry };
  }
  return first || firstMissing || { capped: true };
}

module.exports = {
  KINDS, CHAT_DEFAULTS, STT_DEFAULTS, MAX_ENTRIES,
  normalizeEntry, normalizeChain, chatChainOf, transcriptionChainOf, withHead,
  legacyChat, legacyTranscription, chatLegacyFields, transcriptionLegacyFields,
  createCounters, countersFor, dayOf, switchable, run,
};
