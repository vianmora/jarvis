// Personal dictionary: words Jarvis must always recognise (fed to the transcription prompts)
// and text snippets (a spoken trigger replaced by saved text, done by the page: public/dictionary.js).
// Stored in dictionnaire.json in the data folder.
const fs = require("fs");
const path = require("path");

const MAX_WORDS = 300, MAX_SNIPPETS = 100, MAX_WORD = 60, MAX_TRIGGER = 60, MAX_TEXT = 5000;
let dir = __dirname;
function init({ dataDir }) { dir = dataDir; }
const file = () => path.join(dir, "dictionnaire.json");

// Same normal form as the page: lower case, no accents, letters and digits only.
const norm = (s) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

function sanitize(raw) {
  const o = raw && typeof raw === "object" ? raw : {};
  const words = [], seenW = new Set();
  for (const w of Array.isArray(o.words) ? o.words : []) {
    const t = String(w || "").replace(/\s+/g, " ").trim().slice(0, MAX_WORD);
    if (!t || seenW.has(t.toLowerCase())) continue;
    seenW.add(t.toLowerCase());
    words.push(t);
    if (words.length >= MAX_WORDS) break;
  }
  const snippets = [], seenS = new Set();
  for (const s of Array.isArray(o.snippets) ? o.snippets : []) {
    const trigger = String((s && s.trigger) || "").replace(/\s+/g, " ").trim().slice(0, MAX_TRIGGER);
    const text = String((s && s.text) || "").slice(0, MAX_TEXT);
    const key = norm(trigger).join(" ");
    if (!key || !text.trim() || seenS.has(key)) continue;
    seenS.add(key);
    snippets.push({ trigger, text });
    if (snippets.length >= MAX_SNIPPETS) break;
  }
  return { words, snippets };
}

function read() {
  try { return sanitize(JSON.parse(fs.readFileSync(file(), "utf8"))); } catch (_) { return { words: [], snippets: [] }; }
}

function save(body) {
  const d = sanitize(body);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(d, null, 2), "utf8");
  return d;
}

// One French sentence for the transcription prompts; empty when there is no word.
function wordsHint(words = read().words) {
  return words.length ? `Mots, noms et sigles à orthographier exactement ainsi quand tu les entends : ${words.join(", ")}.` : "";
}

module.exports = { init, read, save, sanitize, wordsHint, norm, MAX_WORDS, MAX_SNIPPETS, MAX_TEXT };
