// Plain node check of the models a free key cannot use (#145): the static paid list (providers.js),
// the "no access on this plan" answers (chain.js classify), and what the model states remember per key.
// Run: node test/paid-models.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const chain = require("../chain");
const { paidOnly } = require("../providers");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-paid-"));
const DAY = 24 * 3600000;

(async () => {
  // Static list: Gemini Pro, image and other models without a free tier; Groq's Enterprise models. The defaults stay free.
  for (const m of ["gemini-3.1-pro-preview", "gemini-pro-latest", "gemini-2.5-pro", "gemini-3-pro-image", "gemini-2.5-flash-image", "gemini-4-carbon", "gemini-omni-1.2-flash"]) assert.ok(paidOnly("gemini", m), m);
  for (const m of [...chain.CHAT_DEFAULTS.gemini, "gemini-3.8-flash", "gemini-3.1-flash-lite", "gemini-4-hydrogen", "gemini-3.5-transcribe"]) assert.ok(!paidOnly("gemini", m), m);
  assert.ok(paidOnly("groq", "llama-3.3-70b-versatile"));
  for (const m of [...chain.CHAT_DEFAULTS.groq, ...chain.STT_DEFAULTS.groq]) assert.ok(!paidOnly("groq", m), m);
  assert.ok(!paidOnly("openai", "gpt-pro") && !paidOnly("gemini", ""));

  // Answers that mean "not on this plan".
  const gem = { provider: "gemini", model: "gemini-3.1-pro-preview" };
  const groq = { provider: "groq", model: "llama-3.3-70b-versatile" };
  const limit0 = { status: 429, body: { error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 0, model: gemini-3.1-pro" } } };
  assert.strictEqual(chain.classify(gem, limit0).kind, "paid");
  const quota0 = { status: 429, body: { error: { message: "Quota exceeded.", details: [{ "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier", quotaValue: "0" }] }] } } };
  assert.strictEqual(chain.classify(gem, quota0).kind, "paid");
  // a quota really used up stays a pause
  const perDay = { status: 429, body: { error: { message: "Quota exceeded, limit: 250", details: [{ "@type": "type.googleapis.com/google.rpc.QuotaFailure", violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier", quotaValue: "250" }] }] } } };
  assert.strictEqual(chain.classify(gem, perDay).kind, "day");
  assert.strictEqual(chain.classify(gem, { status: 403, body: { error: { status: "PERMISSION_DENIED", message: "Your project does not have access to model gemini-3.1-pro-preview." } } }).kind, "paid");
  // the key itself refused: still a key error
  assert.strictEqual(chain.classify(gem, { status: 403, body: { error: { status: "PERMISSION_DENIED", message: "Method doesn't allow unregistered callers. Please use API key." } } }).kind, "key");
  assert.strictEqual(chain.classify(gem, { status: 403, body: { error: { message: "Requests to this model are blocked.", details: [{ reason: "API_KEY_SERVICE_BLOCKED" }] } } }).kind, "key");
  assert.strictEqual(chain.classify(groq, { status: 403, body: { error: { code: "model_permission_blocked_org", message: "The model is blocked at the organization level." } } }).kind, "paid");
  assert.strictEqual(chain.classify(groq, { status: 403, body: { error: { message: "Invalid API Key" } } }).kind, "key");
  assert.strictEqual(chain.classify(groq, { status: 404, body: { error: { code: "model_not_found" } } }).kind, "model");
  assert.strictEqual(chain.classify({ provider: "openai", model: "x" }, limit0).kind, "minute");
  assert.ok(chain.SWITCH.has("paid"));

  // Remembered per key, for a week; another key, or a week later, tries again.
  let now = 1_800_000_000_000;
  const st = chain.createStates(path.join(tmp, "a.json"), () => now);
  const free = { provider: "gemini", model: "gemini-flash-latest" };
  assert.ok(st.paid(gem, "k1"), "static list");
  assert.ok(!st.paid(free, "k1"));
  st.failure(free, { kind: "paid" }, "k1");
  assert.ok(st.paid(free, "k1") && !st.available(free, "k1"));
  assert.strictEqual(st.get(free, "k1").reason, "paid");
  assert.ok(!st.paid(free, "k2") && st.available(free, "k2"), "another key");
  st.failure(free, { kind: "paid" }, "k1");
  now += 8 * DAY;
  assert.ok(!st.paid(free, "k1") && st.available(free, "k1"), "a week later");
  // saving the lists does not forget it (unlike an unknown model)
  st.failure(free, { kind: "paid" }, "k1");
  st.clearModels();
  assert.ok(st.paid(free, "k1"));

  // A success on a model of the static list lifts the list for that key only.
  st.success(gem, {}, "k1");
  assert.ok(st.paidPlan("gemini", "k1") && !st.paid(gem, "k1") && !st.paid({ provider: "gemini", model: "gemini-pro-latest" }, "k1"));
  assert.ok(st.paid(gem, "k2"));
  // a later "no access" on a paid model takes it back
  st.failure(gem, { kind: "paid" }, "k1");
  assert.ok(!st.paidPlan("gemini", "k1") && st.paid({ provider: "gemini", model: "gemini-pro-latest" }, "k1"));
  st.success(gem, {}, "k1");
  st.clearProvider("gemini");
  assert.ok(!st.paidPlan("gemini", "k1") && !st.paid(free, "k1"));
  // kept in the file
  st.failure(free, { kind: "paid" }, "k1");
  const again = chain.createStates(path.join(tmp, "a.json"), () => now);
  assert.ok(again.paid(free, "k1"));

  // Walking a list: the model without access is skipped next time, the next one answers.
  const st2 = chain.createStates(path.join(tmp, "b.json"), () => now);
  const calls = [];
  const attempt = async (i) => { calls.push(i.model); return i.model === gem.model ? limit0 : { ok: true }; };
  let r = await chain.run([gem, free], attempt, { states: st2, keyPrint: () => "k1", now: () => now });
  assert.ok(r.ok && r.item.model === free.model);
  r = await chain.run([gem, free], attempt, { states: st2, keyPrint: () => "k1", now: () => now });
  assert.deepStrictEqual(calls, [gem.model, free.model, free.model]);

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("paid-models: ok");
})().catch((e) => { console.error(e); process.exit(1); });
