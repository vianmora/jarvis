// Plain node check of public/ai-catalog.js (#204): model prices, "free" models, and every provider of providers.js described.
// Run: node test/ai-catalog.js
const assert = require("assert");
global.window = {};
global.LOCALE = "en-GB";
require("../public/ai-catalog.js");
const C = window.AiCatalog;
const { PROVIDERS } = require("../providers.js");

assert.match(C.UPDATED, /^\d{4}-\d{2}-\d{2}$/);
for (const id of [...Object.keys(PROVIDERS), "local"]) {
  const p = C.info(id);
  assert.ok(p, "no catalog entry for " + id);
  assert.ok(p.free && p.cost && p.caps, id);
}

const price = (p, m) => C.priceText(C.priceOf(p, m));
assert.strictEqual(price("groq", "openai/gpt-oss-120b"), "$0.33 / $0.71");
assert.strictEqual(price("groq", "whisper-large-v3-turbo"), "$0.04 / h");
assert.strictEqual(price("groq", "whisper-large-v3"), "$0.111 / h");
assert.strictEqual(price("openai", "gpt-5.4-mini"), "$0.75 / $4.50");
assert.strictEqual(price("openai", "gpt-5.4"), "$2.50 / $15");
assert.strictEqual(price("openai", "whisper-1"), "$0.006 / min");
// a shorter id must not take the price of a longer one, and dated ids keep theirs
assert.strictEqual(price("anthropic", "claude-opus-5-5"), "$4 / $20");
assert.strictEqual(price("anthropic", "claude-opus-5"), "$5 / $25");
assert.strictEqual(price("anthropic", "claude-haiku-4-5-20251001"), "$1 / $5");
assert.strictEqual(price("gemini", "gemini-flash-latest"), "≈ $0.75 / $3.75");
assert.strictEqual(price("mistral", "voxtral-mini-latest"), "$0.0035 / min");
assert.strictEqual(price("openrouter", "meta/llama:free"), "");
assert.strictEqual(price("openai", "unknown-model"), "");

assert.strictEqual(C.isFree({ provider: "gemini", model: "gemini-flash-latest" }), true);
assert.strictEqual(C.isFree({ provider: "gemini", model: "gemini-3.1-pro-preview", paid: true }), false);
assert.strictEqual(C.isFree({ provider: "openrouter", model: "a/b:free" }), true);
assert.strictEqual(C.isFree({ provider: "openrouter", model: "a/b" }), false);
assert.strictEqual(C.isFree({ provider: "anthropic", model: "claude-opus-5-5" }), false);
assert.strictEqual(C.isFree({ provider: "local", model: "" }), true);
console.log("ok");
