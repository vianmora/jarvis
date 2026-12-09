// Several API services ("custom") and several local servers ("ollama") at the same time (#284), each with its own
// key and model catalogue, removed one by one; plus the per-model counters of the usage bars (#286). Fake OpenAI-compatible servers on 127.0.0.1.
// Run: node test/multi-providers.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");
const { createUsage } = require("./../usage-counter");

// counters: per model, per day, reset at midnight UTC
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-usage-"));
  let t = Date.parse("2026-12-09T10:00:30Z");
  const u = createUsage({ dataDir: dir, now: () => t });
  u.record({ provider: "groq", model: "m1" }, 100);
  u.record({ provider: "groq", model: "m1" }, 50);
  u.record({ provider: "groq", model: "m2" });
  u.record({ provider: "custom", model: "m1", baseUrl: "http://a/v1" }, 5);
  u.record({ provider: "chrome", model: "" });
  assert.deepStrictEqual(u.today("groq").find((x) => x.model === "m1"), { model: "m1", requests: 2, tokens: 150, minuteRequests: 2, minuteTokens: 150 });
  assert.strictEqual(u.today("custom", "http://b/v1").length, 0);
  assert.strictEqual(u.today("custom", "http://a/v1").length, 1);
  assert.strictEqual(u.today("chrome").length, 0);
  t += 61000;
  assert.strictEqual(u.today("groq").find((x) => x.model === "m1").minuteRequests, 0);
  t = Date.parse("2026-12-10T00:00:10Z");
  assert.strictEqual(u.today("groq").length, 0);
}

function fake(name, log) {
  const srv = http.createServer((req, res) => {
    let body = "";
    req.on("data", (d) => { body += d; });
    req.on("end", () => {
      log.push({ name, url: req.url, auth: req.headers.authorization || "none" });
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/v1/models") return res.end(JSON.stringify({ data: [{ id: name + "-model-a" }, { id: name + "-model-b" }] }));
      if (req.url === "/v1/chat/completions") return res.end(JSON.stringify({ choices: [{ message: { content: "salut de " + name } }], usage: { prompt_tokens: 7, completion_tokens: 3 } }));
      res.statusCode = 404; res.end("{}");
    });
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}/v1` })));
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-multi-"));
  const data = path.join(tmp, "data");
  fs.mkdirSync(data);
  fs.writeFileSync(path.join(data, "MES_CLES.txt"), "GEMINI_API_KEY=fake-gemini-key-000000000\n");
  fs.writeFileSync(path.join(data, "reglages.json"), JSON.stringify({ provider: "gemini", model: "auto" }));
  const log = [];
  const A = await fake("scw", log), B = await fake("infomaniak", log), C = await fake("lmstudio", log), D = await fake("jan", log);
  const port = 47980 + Math.floor(Math.random() * 15);
  const srv = spawn(process.execPath, [path.join(__dirname, "..", "server.js")],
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
    const models = (x, provider) => x.body.compatible.chat.filter((m) => m.provider === provider).map((m) => m.model).sort();
    const inst = (x, id) => (x.body.providers.find((p) => p.id === id) || {}).instances || [];

    // Two API services, one after the other: the first one stays, each has its own key and catalogue.
    let x = await call("POST", "/api/ai/providers", { id: "custom", baseUrl: A.url, key: "key-of-scaleway-0000" });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    x = await call("POST", "/api/ai/providers", { id: "custom", baseUrl: B.url, key: "key-of-infomaniak-0000" });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    assert.deepStrictEqual(inst(x, "custom").map((i) => i.baseUrl), [A.url, B.url]);
    assert.ok(inst(x, "custom").every((i) => i.hasKey && i.keyState === "ok"));
    assert.deepStrictEqual(models(x, "custom"), ["infomaniak-model-a", "infomaniak-model-b", "scw-model-a", "scw-model-b"]);
    const keys = fs.readFileSync(path.join(data, "MES_CLES.txt"), "utf8");
    assert.ok(/CUSTOM_API_KEY_[0-9A-F]{10}=key-of-scaleway-0000/.test(keys) && /CUSTOM_API_KEY_[0-9A-F]{10}=key-of-infomaniak-0000/.test(keys));
    assert.ok(!JSON.stringify(x.body).includes("key-of-"));

    // Two local servers: the second does not replace the first.
    x = await call("POST", "/api/ai/providers", { id: "ollama", baseUrl: C.url });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    x = await call("POST", "/api/ai/providers", { id: "ollama", baseUrl: D.url });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    assert.deepStrictEqual(inst(x, "ollama").map((i) => i.baseUrl).filter((u) => u === C.url || u === D.url), [C.url, D.url]);
    assert.deepStrictEqual(models(x, "ollama"), ["jan-model-a", "jan-model-b", "lmstudio-model-a", "lmstudio-model-b"]);

    // Each service is called with its own key (and none for the local ones).
    x = await call("PUT", "/api/ai/chains", { chat: [{ provider: "custom", model: "infomaniak-model-a", baseUrl: B.url }, { provider: "custom", model: "scw-model-a", baseUrl: A.url }] });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    log.length = 0;
    x = await call("POST", "/api/chat", { history: [{ role: "user", text: "coucou" }] });
    assert.strictEqual(x.body.text, "salut de infomaniak", JSON.stringify(x.body));
    const chatCall = log.find((l) => l.url === "/v1/chat/completions");
    assert.deepStrictEqual([chatCall.name, chatCall.auth], ["infomaniak", "Bearer key-of-infomaniak-0000"]);
    x = await call("GET", "/api/ai");
    const used = inst(x, "custom").find((i) => i.baseUrl === B.url).usage;
    assert.deepStrictEqual([used[0].model, used[0].requests, used[0].tokens], ["infomaniak-model-a", 1, 10]);
    assert.strictEqual(inst(x, "custom").find((i) => i.baseUrl === A.url).usage.length, 0);

    // Removing one service keeps the others, with their models and keys.
    x = await call("DELETE", "/api/ai/providers/custom?baseUrl=" + encodeURIComponent(A.url));
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    assert.deepStrictEqual(inst(x, "custom").map((i) => i.baseUrl), [B.url]);
    assert.deepStrictEqual(models(x, "custom"), ["infomaniak-model-a", "infomaniak-model-b"]);
    assert.ok(!x.body.chains.chat.some((i) => i.baseUrl === A.url));
    assert.ok(!/key-of-scaleway/.test(fs.readFileSync(path.join(data, "MES_CLES.txt"), "utf8")));
    assert.ok(/key-of-infomaniak/.test(fs.readFileSync(path.join(data, "MES_CLES.txt"), "utf8")));
    x = await call("DELETE", "/api/ai/providers/ollama?baseUrl=" + encodeURIComponent(C.url));
    assert.deepStrictEqual(models(x, "ollama"), ["jan-model-a", "jan-model-b"]);
    // without an address, every address of the provider goes
    x = await call("DELETE", "/api/ai/providers/custom");
    assert.deepStrictEqual(inst(x, "custom"), []);
    assert.ok(!/CUSTOM_API_KEY/.test(fs.readFileSync(path.join(data, "MES_CLES.txt"), "utf8")));
    console.log("ok multi-providers");
  } finally {
    srv.kill();
    for (const s of [A, B, C, D]) s.srv.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
