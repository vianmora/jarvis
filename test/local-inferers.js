// Local inference servers (#279): address handling, labels, model list and chat against a fake OpenAI-compatible server.
const assert = require("assert");
const http = require("http");
const providers = require("./../providers");
const chain = require("./../chain");

assert.strictEqual(providers.normalizeLocalUrl("http://localhost:1234"), "http://localhost:1234/v1");
assert.strictEqual(providers.normalizeLocalUrl("http://localhost:1234/"), "http://localhost:1234/v1");
assert.strictEqual(providers.normalizeLocalUrl("http://nas:9000/api/v1/"), "http://nas:9000/api/v1");
assert.strictEqual(providers.localName("http://192.168.1.5:1234/v1"), "LM Studio");
assert.strictEqual(providers.localName("http://localhost:8080/v1"), "llama.cpp");
assert.strictEqual(providers.localName("http://localhost:1337/v1"), "Jan");
assert.strictEqual(providers.localName("http://localhost:9999/v1"), "");
// settings saved before this feature: no address, still "Ollama"
assert.strictEqual(chain.labelOf({ provider: "ollama", model: "llama3.2" }), "Ollama · llama3.2");
assert.strictEqual(chain.labelOf({ provider: "ollama", model: "m", baseUrl: "http://localhost:1234/v1" }), "LM Studio · m");
assert.strictEqual(chain.labelOf({ provider: "ollama", model: "m", baseUrl: "http://nas:9000/v1" }), "nas · m");
assert.ok(chain.isLocal({ provider: "ollama", model: "m", baseUrl: "http://192.168.1.5:1234/v1" }));

(async () => {
  let auth = "none";
  const srv = http.createServer((req, res) => {
    auth = req.headers.authorization || "none";
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/v1/models") return res.end(JSON.stringify({ data: [{ id: "qwen2.5-7b" }, { id: "llama-3.2-3b" }] }));
    if (req.url === "/v1/chat/completions") return res.end(JSON.stringify({ choices: [{ message: { content: "salut" } }], usage: { prompt_tokens: 3 } }));
    res.statusCode = 404; res.end("{}");
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const settings = { baseUrl: `http://127.0.0.1:${srv.address().port}/v1` };
  const list = await providers.listModels("ollama", settings, "");
  assert.deepStrictEqual(list.map((m) => m.id), ["llama-3.2-3b", "qwen2.5-7b"]);
  const r = await providers.chat("ollama", settings, "", "qwen2.5-7b", "sys", [{ role: "user", text: "coucou" }]);
  assert.strictEqual(r.text, "salut");
  assert.strictEqual(auth, "none", "no key is sent to a local server");
  srv.close();
  await assert.rejects(() => providers.listModels("ollama", { baseUrl: "http://127.0.0.1:1/v1" }, "", { timeout: 2000 }), /Serveur local|Impossible de joindre/);
  console.log("ok local-inferers");
})().catch((e) => { console.error(e); process.exit(1); });
