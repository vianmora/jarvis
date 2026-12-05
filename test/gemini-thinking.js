// Plain node check of the thinking setting sent with Gemini transcription: each request asks for the lowest level,
// a model that refuses it (400) is asked the next one, down to no setting, and the level that worked is remembered.
// Run: node test/gemini-thinking.js
const assert = require("assert");
const stt = require("../stt");

let calls = [];
let refused = {}; // model -> list of refused thinkingLevel values ("none" = the request without setting)
global.fetch = async (url, opts) => {
  const model = /models\/([^:]+):/.exec(url)[1];
  const body = JSON.parse(opts.body);
  const tc = body.generationConfig.thinkingConfig;
  const level = tc ? tc.thinkingLevel || "budget" + tc.thinkingBudget : "none";
  calls.push(model + ":" + level);
  if ((refused[model] || []).includes(level)) {
    const message = level === "minimal" ? "Thinking level MINIMAL is not supported for this model." : "Request contains an invalid argument.";
    return { status: 400, json: async () => ({ error: { code: 400, status: "INVALID_ARGUMENT", message } }) };
  }
  return { status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: "pensée", thought: true }, { text: '{"segments":[{"track":"micro","start":0,"text":"bonjour"}]}' }] } }] }) };
};
console.log = () => {};
console.error = () => {};
let models = ["gemini-flash-latest"];
const settings = () => ({ language: "fr", transcriptionChain: [{ provider: "gemini", models }] });
stt.configure({ getSettings: settings, getKeys: () => ({ GEMINI_API_KEY: "k" }), getGeminiModel: () => "gemini-flash-latest" });
const chunk = () => stt.transcribeChunk({ mic: Buffer.from("x") });
const clip = () => stt.transcribeClip(Buffer.from("x"), { engine: "chrome" });

(async () => {
  // Lowest level first, and the other generation settings are kept.
  let r = await chunk();
  assert.deepStrictEqual(r.segments.map((s) => s.text), ["bonjour"]);
  assert.deepStrictEqual(calls, ["gemini-flash-latest:minimal"]);
  let sent;
  global.fetch = ((f) => async (url, opts) => { sent = JSON.parse(opts.body).generationConfig; return f(url, opts); })(global.fetch);
  await chunk();
  assert.deepStrictEqual(sent.thinkingConfig, { thinkingLevel: "minimal" });
  assert.strictEqual(sent.responseMimeType, "application/json");
  assert.strictEqual(sent.temperature, 0);

  // Dictation too.
  calls = [];
  r = await clip();
  assert.deepStrictEqual(calls, ["gemini-flash-latest:minimal"]);
  assert.deepStrictEqual(sent.thinkingConfig, { thinkingLevel: "minimal" });

  // "minimal" refused (as Gemini 3 Flash does): asked "low" on the same model, then "low" straight away.
  calls = [];
  refused = { "gemini-flash-latest": ["minimal"] };
  r = await chunk();
  assert.deepStrictEqual(r.segments.map((s) => s.text), ["bonjour"]);
  assert.deepStrictEqual(calls, ["gemini-flash-latest:minimal", "gemini-flash-latest:low"]);
  calls = [];
  await chunk();
  assert.deepStrictEqual(calls, ["gemini-flash-latest:low"]);

  // Every level refused: retried without the setting, which is then remembered.
  calls = [];
  models = ["gemini-other"];
  refused = { "gemini-other": ["minimal", "low"] };
  r = await chunk();
  assert.deepStrictEqual(r.segments.map((s) => s.text), ["bonjour"]);
  assert.deepStrictEqual(calls, ["gemini-other:minimal", "gemini-other:low", "gemini-other:none"]);
  calls = [];
  await chunk();
  assert.deepStrictEqual(calls, ["gemini-other:none"]);

  // A 400 that also comes back without the setting (bad audio): nothing is remembered, the error is reported.
  calls = [];
  models = ["gemini-bad"];
  refused = { "gemini-bad": ["minimal", "low", "none"] };
  r = await chunk();
  assert.strictEqual(r.retry, true);
  assert.deepStrictEqual(calls, ["gemini-bad:minimal", "gemini-bad:low", "gemini-bad:none"]);
  assert.strictEqual(stt._test.thinkingStep.has("gemini-bad"), false);

  // A bad key is not a thinking refusal: no second request.
  calls = [];
  models = ["gemini-key"];
  global.fetch = async (url) => { calls.push(url); return { status: 400, json: async () => ({ error: { status: "INVALID_ARGUMENT", message: "API key not valid." } }) }; };
  r = await chunk();
  assert.strictEqual(calls.length, 1);

  // 2.5 Flash gets a zero budget; 2.0 gets no setting.
  const seen = [];
  global.fetch = async (url, opts) => { seen.push(JSON.parse(opts.body).generationConfig.thinkingConfig); return { status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"segments":[]}' }] } }] }) }; };
  models = ["gemini-2.5-flash"];
  await chunk();
  models = ["gemini-2.0-flash"];
  await chunk();
  assert.deepStrictEqual(seen, [{ thinkingBudget: 0 }, undefined]);

  process.stdout.write("ok\n");
})().catch((e) => { process.stderr.write(String(e.stack) + "\n"); process.exit(1); });
