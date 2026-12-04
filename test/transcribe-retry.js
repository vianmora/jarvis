// Plain node check of "Réessayer": a chunk given up (not in the queue) with audio and no text is queued again and transcribed.
// Run: node test/transcribe-retry.js
const assert = require("assert");
const os = require("os");
const real = require("../meetings");
const transcribe = require("../transcribe");

const m = {
  id: "test-0001", status: "enregistrée", transcript: [], recordings: [], startedAt: new Date().toISOString(),
  chunks: [
    { rec: 1, index: 1, offset: 0, duration: 60, micPeak: 0, sysPeak: 0, audio: true, transcribed: false },
    { rec: 1, index: 2, offset: 60, duration: 60, micPeak: 0, sysPeak: 0, audio: true, transcribed: true },
  ],
};
const meetings = {
  read: (id) => (id === m.id ? JSON.parse(JSON.stringify(m)) : null),
  write: (x) => Object.assign(m, JSON.parse(JSON.stringify(x))),
  list: () => [{ id: m.id }],
  dirOf: () => os.tmpdir() + "/jarvis-test-none",
  missingChunks: real.missingChunks,
  silentChunks: real.silentChunks,
};
let finals = 0;
transcribe.init({ meetings, onFinal: () => finals++ });

assert.deepStrictEqual(meetings.missingChunks(m), [{ rec: 1, index: 1, offset: 0, duration: 60 }]);
assert.strictEqual(transcribe.retry("test-0001"), 1);          // chunk 1 had been given up: queued again
assert.strictEqual(transcribe.retry("nope-0000"), 0);
setTimeout(() => {
  assert.strictEqual(m.chunks[0].transcribed, true);
  assert.deepStrictEqual(meetings.missingChunks(m), []);
  assert.strictEqual(m.chunks[0].silent, true);                 // both peaks under the threshold: marked, not just empty
  assert.deepStrictEqual(meetings.silentChunks(m), [{ rec: 1, index: 1, offset: 0 }]);
  assert.strictEqual(finals, 1);                                 // the summary starts only once nothing is missing
  console.log("ok");
  process.exit(0);
}, 300);
