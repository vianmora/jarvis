// Plain node check of the Gemini fallback for transcription: when the usual model is overloaded (503) or out of quota (429),
// the model that answered is used first for the next clips, for 10 minutes; then the usual model is tried again.
// Run: node test/gemini-fallback.js
const assert = require("assert");
const stt = require("../stt");

let calls = [];
let down = new Set(["gemini-flash-latest"]);
global.fetch = async (url) => {
  const model = /models\/([^:]+):/.exec(url)[1];
  calls.push(model);
  if (down.has(model)) return { status: 503, json: async () => ({ error: { message: "high demand" } }) };
  return { status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: "bonjour " + model }] } }] }) };
};
console.log = () => {};
console.error = () => {};
stt.configure({ getSettings: () => ({ language: "fr" }), getKeys: () => ({ GEMINI_API_KEY: "k" }), getGeminiModel: () => "gemini-flash-latest" });
const clip = () => stt.transcribeClip(Buffer.from("x"), { engine: "chrome" });

(async () => {
  const realNow = Date.now;
  let r = await clip();
  assert.strictEqual(r.text, "bonjour gemini-flash-lite-latest");
  assert.deepStrictEqual(calls, ["gemini-flash-latest", "gemini-flash-lite-latest"]); // straight to lite on 503

  calls = [];
  r = await clip();
  assert.deepStrictEqual(calls, ["gemini-flash-lite-latest"]);                        // remembered: no 503 paid again

  calls = [];
  down = new Set();
  Date.now = () => realNow() + 11 * 60 * 1000;
  r = await clip();
  assert.deepStrictEqual(calls, ["gemini-flash-latest"]);                             // 10 min later: the usual model again
  Date.now = realNow;

  // 429 on every model: moves on to the next one, then reports the quota.
  calls = [];
  global.fetch = async (url) => { calls.push(/models\/([^:]+):/.exec(url)[1]); return { status: 429, json: async () => ({}) }; };
  r = await clip();
  assert.strictEqual(r.code, "geminiQuota");
  assert.deepStrictEqual(calls, ["gemini-flash-latest", "gemini-flash-lite-latest"]);

  process.stdout.write("ok\n");
})().catch((e) => { process.stderr.write(String(e.stack) + "\n"); process.exit(1); });
