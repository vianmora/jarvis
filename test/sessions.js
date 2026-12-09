// Plain node check, through server.js, of the Dialogue's sessions (#249): files written by older versions are
// listed, a rewrite keeps the agent that answered, and nothing else in sessions/ is touched.
// Run: node test/sessions.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-sess-"));

(async () => {
  const data = path.join(tmp, "data");
  const dir = path.join(data, "sessions");
  fs.mkdirSync(dir, { recursive: true });
  // as v1.33.0 wrote them
  const old = (id, at, text) => ({ id, startedAt: at, updatedAt: at, title: text, messages: [{ role: "user", text, at }, { role: "assistant", text: "Salut", at, via: "Gemini · x" }] });
  fs.writeFileSync(path.join(dir, "old-aaaa1.json"), JSON.stringify(old("old-aaaa1", "2026-11-01T10:00:00.000Z", "Bonjour 1"), null, 2));
  fs.writeFileSync(path.join(dir, "old-aaaa2.json"), JSON.stringify(old("old-aaaa2", "2026-11-02T10:00:00.000Z", "Bonjour 2"), null, 2));
  const before = fs.readFileSync(path.join(dir, "old-aaaa1.json"), "utf8");
  const port = 47900 + Math.floor(Math.random() * 80);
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

    let list = (await call("GET", "/api/sessions")).body;
    assert.deepStrictEqual(list.map((s) => s.id), ["old-aaaa2", "old-aaaa1"], "old sessions listed, newest first");
    assert.strictEqual(list[0].count, 2);
    assert.strictEqual(fs.readFileSync(path.join(dir, "old-aaaa1.json"), "utf8"), before, "listing never rewrites a file");

    // the agent that answered survives the rewrite; a bad value is dropped
    const at = "2026-12-09T10:00:00.000Z";
    await call("PUT", "/api/sessions/new-bbbb1", { messages: [
      { role: "user", text: "Bonjour", at },
      { role: "assistant", text: "Salut", at, via: "Gemini · x", agent: "ag-compta" },
      { role: "assistant", text: "Encore", at, agent: "../x" },
    ] });
    const s = (await call("GET", "/api/sessions/new-bbbb1")).body;
    assert.strictEqual(s.messages[1].agent, "ag-compta");
    assert.ok(!("agent" in s.messages[2]));
    list = (await call("GET", "/api/sessions")).body;
    assert.strictEqual(list.length, 3);
    console.log("sessions: ok");
  } catch (e) {
    console.error(out.slice(-3000));
    throw e;
  } finally {
    srv.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
