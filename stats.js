// Local usage counters (statistiques.json). Nothing here is ever sent anywhere.
const fs = require("fs");
const path = require("path");

const MAX_SEGMENT_SECONDS = 120;
const monthKey = (d) => d.toISOString().slice(0, 7);
const num = (n) => (Number.isFinite(+n) && +n > 0 ? +n : 0);

// seed() runs once, when the file does not exist yet: { since, meetings: { id: seconds }, dialogues }.
function createStats({ dataDir, seed = () => ({}) }) {
  const file = path.join(dataDir, "statistiques.json");
  let data = null;

  function load() {
    if (data) return data;
    try { data = JSON.parse(fs.readFileSync(file, "utf8")); } catch (_) { data = null; }
    if (!data || typeof data !== "object") {
      let s = {};
      try { s = seed() || {}; } catch (_) {}
      data = {
        since: s.since || new Date().toISOString(),
        words: {}, timedWords: 0, timedSeconds: 0,
        meetings: s.meetings || {}, dialogues: num(s.dialogues),
      };
      save();
    }
    data.words = data.words || {};
    data.meetings = data.meetings || {};
    return data;
  }
  function save() {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(file + ".tmp", JSON.stringify(data));
      fs.renameSync(file + ".tmp", file);
    } catch (_) {}
  }

  function addDictation(words, seconds, now = new Date()) {
    const w = Math.floor(num(words));
    if (!w) return;
    const d = load(), k = monthKey(now);
    d.words[k] = (d.words[k] || 0) + w;
    const s = Math.min(num(seconds), MAX_SEGMENT_SECONDS);
    if (s >= 1) { d.timedWords += w; d.timedSeconds += s; }
    save();
  }
  function addDialogue() { load().dialogues += 1; save(); }
  function setMeeting(id, seconds) {
    if (!/^[\w-]{1,80}$/.test(String(id))) return;
    load().meetings[id] = Math.round(num(seconds));
    save();
  }

  function view(now = new Date()) {
    const d = load();
    const total = Object.values(d.words).reduce((a, b) => a + b, 0);
    const ids = Object.keys(d.meetings);
    const since = new Date(d.since);
    return {
      since: d.since,
      days: Number.isNaN(since.getTime()) ? 0 : Math.max(0, Math.floor((now - since) / 86400000)),
      dictation: { words: total, wordsMonth: d.words[monthKey(now)] || 0, wpm: d.timedSeconds >= 10 ? Math.round(d.timedWords / (d.timedSeconds / 60)) : 0 },
      meetings: { count: ids.length, seconds: ids.reduce((a, id) => a + d.meetings[id], 0) },
      dialogues: d.dialogues,
    };
  }

  return { addDictation, addDialogue, setMeeting, view };
}

module.exports = { createStats, MAX_SEGMENT_SECONDS };
