// Plain node check of the provider chains: migration of single-provider settings, daily caps and their counters,
// moving on to the next provider (429, 503, timeout, cap), the transcription chain in stt.js,
// and the whole dialog path through server.js with a mocked fetch (Gemini out of quota, Groq answers).
// Run: node test/provider-chain.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");
const chain = require("../chain");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-chain-"));
const quiet = () => { console.log = () => {}; console.error = () => {}; };
const realLog = console.log;

(async () => {
  // Older settings become a one-entry chain.
  assert.deepStrictEqual(chain.chatChainOf({ provider: "openai", model: "gpt-x", baseUrl: "" }), [{ provider: "openai", baseUrl: "", models: ["gpt-x"], cap: 0 }]);
  assert.deepStrictEqual(chain.chatChainOf({ provider: "gemini", model: "auto" }), [{ provider: "gemini", baseUrl: "", models: [], cap: 0 }]);
  assert.deepStrictEqual(chain.chatChainOf({}), [{ provider: "gemini", baseUrl: "", models: [], cap: 0 }]);
  assert.deepStrictEqual(chain.transcriptionChainOf({ transcriptionEngine: "openai", transcriptionBaseUrl: "https://api.groq.com/openai/v1", transcriptionModel: "whisper-large-v3" }),
    [{ provider: "groq", baseUrl: "", models: ["whisper-large-v3"], cap: 0 }]);
  assert.deepStrictEqual(chain.transcriptionChainOf({ transcriptionEngine: "openai", transcriptionBaseUrl: "https://stt.example.com/v1/" }),
    [{ provider: "custom", baseUrl: "https://stt.example.com/v1", models: [], cap: 0 }]);
  assert.strictEqual(chain.transcriptionChainOf({ transcriptionEngine: "local" })[0].provider, "local");
  // A saved chain wins; bad entries, duplicates and bad caps are dropped.
  const saved = chain.chatChainOf({ provider: "gemini", chain: [{ provider: "groq", cap: "1000", models: ["m1", "bad model"] }, { provider: "groq" }, { provider: "nope" }, { provider: "gemini", cap: -3 }] });
  assert.deepStrictEqual(saved, [{ provider: "groq", baseUrl: "", models: ["m1"], cap: 1000 }, { provider: "gemini", baseUrl: "", models: [], cap: 0 }]);
  assert.deepStrictEqual(chain.withHead(saved, { provider: "gemini", models: ["m"] }).map((e) => e.provider), ["gemini", "groq"]);
  assert.strictEqual(chain.normalizeChain("transcription", [{ provider: "anthropic" }]).length, 0); // Claude does not transcribe

  // Counters: kept on disk, reset at local midnight.
  let now = new Date(2026, 11, 4, 23, 59);
  const file = path.join(tmp, "compteurs.json");
  const c = chain.createCounters(file, () => now);
  c.add("chat", "groq"); c.add("chat", "groq"); c.add("transcription", "groq");
  assert.strictEqual(c.used("chat", "groq"), 2);
  assert.strictEqual(chain.createCounters(file, () => now).used("chat", "groq"), 2);
  assert.strictEqual(JSON.parse(fs.readFileSync(file, "utf8")).day, "2026-12-04");
  now = new Date(2026, 11, 5, 0, 1);
  assert.strictEqual(c.used("chat", "groq"), 0);
  assert.strictEqual(chain.createCounters(file, () => now).used("transcription", "groq"), 0);

  // run(): 429, 503 and timeouts move on; a bad request stops; a full cap is skipped without a request.
  const entries = [{ provider: "gemini", models: [], cap: 2 }, { provider: "groq", models: [], cap: 0 }];
  const cnt = chain.createCounters(path.join(tmp, "c2.json"));
  const seen = [];
  const answers = { gemini: { status: 429, error: "quota" }, groq: { ok: true, raw: "hi" } };
  const attempt = async (e, spend) => { if (!spend()) return { capped: true }; seen.push(e.provider); return answers[e.provider]; };
  let r = await chain.run("chat", entries, cnt, attempt);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.entry.provider, "groq");
  assert.deepStrictEqual(seen, ["gemini", "groq"]);
  answers.gemini = { status: 503 }; await chain.run("chat", entries, cnt, attempt);
  assert.strictEqual(cnt.used("chat", "gemini"), 2);
  seen.length = 0;
  answers.gemini = { ok: true, raw: "gemini" };
  r = await chain.run("chat", entries, cnt, attempt);
  assert.deepStrictEqual(seen, ["groq"]);                                    // gemini at its cap of 2
  assert.strictEqual(r.entry.provider, "groq");
  answers.groq = { status: 0, error: "timeout" };
  r = await chain.run("chat", entries, cnt, attempt);
  assert.strictEqual(r.ok, undefined);
  assert.strictEqual(r.error, "timeout");
  answers.groq = { status: 400, error: "bad" };
  r = await chain.run("chat", [entries[1], { provider: "openai", models: [], cap: 0 }], cnt, async (e) => { seen.push(e.provider); return answers[e.provider] || { ok: true }; });
  assert.strictEqual(r.error, "bad");                                        // 400: no switch
  r = await chain.run("chat", [{ provider: "groq", models: [], cap: 1 }], cnt, attempt);
  assert.strictEqual(r.capped, true);                                       // every entry at its cap
  // The quota error of the first service is reported rather than a missing key further down.
  r = await chain.run("chat", [{ provider: "a", cap: 0 }, { provider: "b", cap: 0 }], null,
    async (e) => (e.provider === "a" ? { status: 429, error: "quota a" } : { status: 0, missing: true, error: "no key b" }));
  assert.strictEqual(r.error, "quota a");

  // Transcription chain in stt.js: Gemini overloaded, Groq's whisper answers, then Gemini's cap sends chunks straight to Groq.
  const stt = require("../stt");
  const calls = [];
  global.fetch = async (url) => {
    url = String(url);
    calls.push(url.replace(/^https:\/\/([^/]+).*?(models\/[^:]+|audio\/transcriptions).*$/, "$1 $2"));
    if (/generativelanguage/.test(url)) return { status: 503, json: async () => ({ error: { message: "high demand" } }) };
    return { status: 200, text: async () => JSON.stringify({ text: "bonjour", segments: [{ start: 0, end: 2, text: "bonjour" }] }) };
  };
  quiet();
  const sc = chain.createCounters(path.join(tmp, "c3.json"));
  stt.configure({
    counters: sc,
    getSettings: () => ({ language: "fr", transcriptionChain: [{ provider: "gemini", models: ["gemini-flash-latest"], cap: 1 }, { provider: "groq", models: ["whisper-large-v3-turbo"] }] }),
    getKeys: () => ({ GEMINI_API_KEY: "g", GROQ_API_KEY: "q" }),
  });
  r = await stt.transcribeChunk(Buffer.from("x"), { track: "mic", duration: 10 });
  assert.strictEqual(r.segments[0].text, "bonjour");
  assert.deepStrictEqual(r.used, { engine: "openai", host: "api.groq.com" });
  assert.deepStrictEqual(calls, ["generativelanguage.googleapis.com models/gemini-flash-latest", "api.groq.com audio/transcriptions"]);
  calls.length = 0;
  r = await stt.transcribeChunk(Buffer.from("x"), { track: "mic", duration: 10 });
  assert.deepStrictEqual(calls, ["api.groq.com audio/transcriptions"]);
  assert.strictEqual(sc.used("transcription", "groq"), 2);
  // Groq without a key and Gemini at its cap: the chunk waits with the missing-key message.
  stt.configure({ getKeys: () => ({ GEMINI_API_KEY: "g" }) });
  r = await stt.transcribeChunk(Buffer.from("x"), { track: "mic" });
  assert.strictEqual(r.retry, true);
  assert.strictEqual(r.code, "noKey");
  console.log = realLog;

  // The dialog through server.js: Gemini answers 429, Groq answers, the label says so and the counters are saved.
  const data = path.join(tmp, "data");
  fs.mkdirSync(data);
  fs.writeFileSync(path.join(data, "MES_CLES.txt"), "GEMINI_API_KEY=fake-gemini-key-000000000\n");
  fs.writeFileSync(path.join(data, "reglages.json"), JSON.stringify({ provider: "gemini", model: "auto" }));
  const port = 47900 + Math.floor(Math.random() * 80);
  const srv = spawn(process.execPath, ["-r", path.join(__dirname, "fixtures", "fetch-mock.js"), path.join(__dirname, "..", "server.js")],
    { env: { ...process.env, JARVIS_DATA: data, JARVIS_PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  srv.stdout.on("data", (d) => { out += d; });
  srv.stderr.on("data", (d) => { out += d; });
  try {
    for (let i = 0; i < 100 && !/en ligne/.test(out); i++) await new Promise((ok) => setTimeout(ok, 100));
    const call = (method, url, body) => new Promise((ok, ko) => {
      const req = http.request({ host: "127.0.0.1", port, path: url, method, headers: { Host: `127.0.0.1:${port}`, "Content-Type": "application/json" } }, (res) => {
        let s = ""; res.on("data", (d) => { s += d; }); res.on("end", () => { try { ok({ status: res.statusCode, body: JSON.parse(s) }); } catch (e) { ko(e); } });
      });
      req.on("error", ko);
      req.end(body ? JSON.stringify(body) : undefined);
    });
    let x = await call("GET", "/api/chain");
    assert.deepStrictEqual(x.body.chat.map((e) => [e.provider, e.models, e.cap]), [["gemini", [], 0]]);   // migrated
    x = await call("PUT", "/api/chain", { chat: [{ provider: "gemini", models: ["gemini-flash-latest"], cap: 1 }, { provider: "groq", models: [] }], keys: { groq: "gsk_fake_key_0000" } });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    assert.ok(!JSON.stringify(x.body).includes("gsk_fake_key_0000"));          // keys never go back to the page
    x = await call("POST", "/api/chat", { history: [{ role: "user", text: "salut" }] });
    assert.strictEqual(x.body.text, "Bonjour de Groq", JSON.stringify(x.body));
    assert.strictEqual(x.body.via, "Groq · openai/gpt-oss-120b");
    x = await call("POST", "/api/chat", { history: [{ role: "user", text: "encore" }] });
    assert.strictEqual(x.body.via, "Groq · openai/gpt-oss-120b");
    assert.deepStrictEqual(fs.readFileSync(path.join(data, "calls.log"), "utf8").trim().split("\n"),
      ["gemini gemini-flash-latest", "groq openai/gpt-oss-120b", "groq openai/gpt-oss-120b"]);   // Gemini skipped once at its cap
    x = await call("GET", "/api/chain");
    assert.deepStrictEqual(x.body.chat.map((e) => [e.provider, e.used]), [["gemini", 1], ["groq", 2]]);
    const st = JSON.parse(fs.readFileSync(path.join(data, "reglages.json"), "utf8"));
    assert.strictEqual(st.provider, "gemini");                               // the old fields follow the head
    assert.strictEqual(st.model, "gemini-flash-latest");
    assert.ok(/GROQ_API_KEY=gsk_fake_key_0000/.test(fs.readFileSync(path.join(data, "MES_CLES.txt"), "utf8")));
    // A provider picked elsewhere becomes the head of the chain, the rest is kept.
    await call("PUT", "/api/settings", { provider: "groq", model: "auto" });
    x = await call("GET", "/api/chain");
    assert.deepStrictEqual(x.body.chat.map((e) => e.provider), ["groq", "gemini"]);
    // The label is saved with the answer in the session.
    const id = "2026-12-04-120000-test";
    await call("PUT", "/api/sessions/" + id, { messages: [{ role: "user", text: "salut" }, { role: "assistant", text: "Bonjour", via: "Groq · m" }] });
    x = await call("GET", "/api/sessions/" + id);
    assert.strictEqual(x.body.messages[1].via, "Groq · m");
    assert.strictEqual(x.body.messages[0].via, undefined);
  } catch (e) {
    process.stderr.write(out + "\n");
    throw e;
  } finally {
    const exited = new Promise((ok) => srv.once("exit", ok));
    srv.kill();
    await exited;
  }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}   // Windows may still hold a file for a moment
  process.stdout.write("ok\n");
})().catch((e) => { process.stderr.write(String(e.stack) + "\n"); process.exit(1); });
