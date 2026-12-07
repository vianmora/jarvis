// Plain node check of screen captures sent to the AI: models that read images, private windows, the assistant's capture store.
// Run: node test/assistant.js
const assert = require("assert");
const a = require("../assistant");

assert.strictEqual(a.acceptsImages("gemini", ""), true);
assert.strictEqual(a.acceptsImages("anthropic", "claude-opus-5-5"), true);
assert.strictEqual(a.acceptsImages("groq", ""), false);
assert.strictEqual(a.acceptsImages("groq", "meta-llama/llama-4-scout-17b-16e-instruct"), true);
assert.strictEqual(a.acceptsImages("openai", "gpt-4o-mini"), true);
assert.strictEqual(a.acceptsImages("openai", "gpt-3.5-turbo"), false);
assert.strictEqual(a.acceptsImages("mistral", "codestral-latest"), false);
assert.strictEqual(a.acceptsImages("mistral", "mistral-large-latest"), true);
assert.strictEqual(a.acceptsImages("openrouter", "google/gemini-2.5-flash"), true);
assert.strictEqual(a.acceptsImages("openrouter", "deepseek/deepseek-r1:free"), null);
assert.strictEqual(a.acceptsImages("ollama", "llava:7b"), true);
assert.strictEqual(a.acceptsImages("custom", ""), null);

const list = [{ provider: "groq", model: "" }, { provider: "custom", model: "x" }, { provider: "gemini", model: "" }];
assert.deepStrictEqual(a.imageChain(list), list.slice(1));
assert.deepStrictEqual(a.imageChain([{ provider: "groq", model: "openai/gpt-oss-20b" }]), []);

assert.strictEqual(a.privateWindow("Base.kdbx - KeePass", "KeePass"), true);
assert.strictEqual(a.privateWindow("Coffre", "Bitwarden"), true);
assert.strictEqual(a.privateWindow("Nouvel onglet - [InPrivate] - Microsoft Edge", "msedge"), true);
assert.strictEqual(a.privateWindow("Mozilla Firefox Private Browsing", "firefox"), true);
assert.strictEqual(a.privateWindow("Rapport.docx - Word", "WINWORD"), false);

const img = "A".repeat(200);
assert.deepStrictEqual(a.shotFrom({ image: img, title: "Rapport", app: "WINWORD" }), { image: img, title: "Rapport", app: "WINWORD" });
assert.deepStrictEqual(a.shotFrom({ error: "La fenêtre est réduite." }), { error: "La fenêtre est réduite." });
assert.deepStrictEqual(a.shotFrom({ image: "<script>" }), { error: "La capture d'écran est illisible." });
assert.deepStrictEqual(a.shotFrom({ image: img, title: "Coffre", app: "1Password" }), { error: a.PRIVATE_WINDOW });

(async () => {
  let t = 0;
  const store = a.createShotStore({ maxAge: 60000, now: () => t });
  store.put({ image: "x" });
  assert.deepStrictEqual(await store.take(10), { image: "x" });
  assert.strictEqual(await store.take(10), null, "a capture is used once");
  store.put({ image: "old" });
  t = 61000;
  assert.strictEqual(await store.take(10), null, "a stale capture is not used");
  // the question may arrive before the capture
  const later = store.take(1000);
  setTimeout(() => store.put({ image: "late" }), 20);
  assert.deepStrictEqual(await later, { image: "late" });
  store.put({ image: "dropped" });
  store.drop();
  assert.strictEqual(await store.take(10), null);
  console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
