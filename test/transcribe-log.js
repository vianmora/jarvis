// Plain node check of #129 and #131: a queued chunk tells the page at once (pending >= 1), a transcribed chunk gets
// transcribedAt and its call time, and transcription.log gets one line per event without any transcribed text.
// Run: node test/transcribe-log.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const real = require("../meetings");
const stt = require("../stt");
const transcribe = require("../transcribe");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-test-log-"));
fs.mkdirSync(path.join(tmp, "audio", "r1"), { recursive: true });
fs.writeFileSync(path.join(tmp, "audio", "r1", "1-mic.wav"), Buffer.alloc(64));

const SECRET_TEXT = "phrase confidentielle";
let calls = 0;
stt.transcribeChunk = async () => {
  calls++;
  await new Promise((r) => setTimeout(r, 20));
  return { segments: [{ track: "mic", start_time: 0, end_time: 2, text: SECRET_TEXT }], used: { engine: "gemini", host: "" } };
};

const m = {
  id: "test-0002", status: "enregistrement", transcript: [], recordings: [], startedAt: new Date().toISOString(),
  chunks: [{ rec: 1, index: 1, offset: 0, duration: 15, micPeak: 0.01, sysPeak: 0, mic: "r1/1-mic.wav", sys: null, audio: true, transcribed: false }],
};
const meetings = {
  read: (id) => (id === m.id ? JSON.parse(JSON.stringify(m)) : null),
  write: (x) => Object.assign(m, JSON.parse(JSON.stringify(x))),
  list: () => [{ id: m.id }],
  dirOf: () => tmp,
  missingChunks: real.missingChunks,
  silentChunks: real.silentChunks,
};
const sent = [];
transcribe.init({ meetings, dataDir: tmp, notify: (id, payload) => sent.push({ id, ...payload }) });

transcribe.enqueue(m.id, m.chunks[0]);
// #129: the page hears about the chunk before Gemini answers, with only pending (no error key to clear a shown error).
assert.ok(sent.length >= 1, "enqueue must notify the page");
assert.strictEqual(sent[0].id, m.id);
assert.ok(sent[0].pending >= 1, "pending must count the queued chunk");
assert.ok(!("segments" in sent[0]) && !("error" in sent[0]));

transcribe.enqueue(m.id, m.chunks[0]);                 // already queued: no second notice
assert.strictEqual(sent.length, 1);

setTimeout(() => {
  // #131: the chunk records when it was transcribed and how long the call took.
  const c = m.chunks[0];
  assert.strictEqual(c.transcribed, true);
  assert.ok(c.transcribedAt && !isNaN(Date.parse(c.transcribedAt)));
  assert.ok(Number.isInteger(c.transcribeMs) && c.transcribeMs >= 15);
  const last = sent[sent.length - 1];
  assert.strictEqual(last.pending, 0);

  const log = fs.readFileSync(path.join(tmp, "transcription.log"), "utf8").trim().split("\n");
  assert.deepStrictEqual(log.map((l) => l.split(" ")[1]), ["queued", "start", "done"]);
  assert.ok(log.every((l) => l.includes("test-0002 r1 #1")));
  assert.match(log[2], /ms=\d+ engine=gemini segments=1$/);
  assert.ok(!log.join("\n").includes(SECRET_TEXT), "never the transcribed text");

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("ok");
  process.exit(0);
}, 300);
