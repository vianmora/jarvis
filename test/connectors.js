// Plain node check of the connectors (connectors-store.js and the /api/connectors routes of server.js):
// the older Notion and SMTP settings migrated to one connector each, adding, changing, testing and removing connectors,
// and no secret (Notion key, SMTP password, webhook address) ever sent back to the page.
// A local server stands in for Notion and for a webhook. Run: node test/connectors.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-conn-"));
const TOKEN = "ntn_" + "a".repeat(40);
const TOKEN2 = "ntn_" + "b".repeat(40);
const PASSWORD = "p@ss wörd=1";
const B64 = "b64:" + Buffer.from(PASSWORD, "utf8").toString("base64");
const DB = "0123456789abcdef0123456789abcdef";

const hits = [];
let srv = null;
const mock = http.createServer((req, res) => {
  let body = "";
  req.on("data", (d) => { body += d; });
  req.on("end", () => {
    hits.push({ method: req.method, url: req.url, auth: req.headers.authorization || "", body });
    const json = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url === "/notion/users/me") return req.headers.authorization === "Bearer " + TOKEN || req.headers.authorization === "Bearer " + TOKEN2 ? json({ bot: { workspace_name: "Asso" } }) : (res.writeHead(401), res.end("{}"));
    if (req.url === "/notion/search") return json({ results: [{ id: DB, title: [{ plain_text: "Réunions" }] }] });
    if (req.url.startsWith("/notion/databases/")) return json({ title: [{ plain_text: "Réunions" }], properties: { Nom: { type: "title" }, Type: { type: "select", select: { options: [] } } } });
    if (req.url === "/hook") return json({ message: "reçu" });
    res.writeHead(404); res.end("{}");
  });
});

(async () => {
  await new Promise((ok) => mock.listen(0, "127.0.0.1", ok));
  const mockPort = mock.address().port;
  const data = path.join(tmp, "data");
  fs.mkdirSync(data);
  const keysFile = path.join(data, "MES_CLES.txt");
  fs.writeFileSync(keysFile, "GEMINI_API_KEY=fake-gemini-key-000000000\nNOTION_TOKEN=" + TOKEN + "\nSMTP_PASSWORD=" + B64 + "\n");
  fs.writeFileSync(path.join(data, "notion.json"), JSON.stringify({ meetingsDb: DB, tasksDb: "", hidden: ["Type"] }));
  fs.writeFileSync(path.join(data, "mail.json"), JSON.stringify({ host: "smtp.example.org", port: 587, security: "starttls", user: "me@example.org", fromEmail: "me@example.org", fromName: "Moi" }));
  const port = 47980 + Math.floor(Math.random() * 15);
  let out = "";
  const start = async () => {
    out = "";
    srv = spawn(process.execPath, [path.join(__dirname, "..", "server.js")],
      { env: { ...process.env, JARVIS_DATA: data, JARVIS_PORT: String(port), JARVIS_NOTION_API: `http://127.0.0.1:${mockPort}/notion` }, stdio: ["ignore", "pipe", "pipe"] });
    srv.stdout.on("data", (d) => { out += d; });
    srv.stderr.on("data", (d) => { out += d; });
    for (let i = 0; i < 100 && !/en ligne/.test(out); i++) await new Promise((ok) => setTimeout(ok, 100));
  };
  const stop = () => new Promise((ok) => { if (!srv || srv.exitCode !== null) return ok(); srv.once("exit", ok); srv.kill(); });
  const call = (method, url, body) => new Promise((ok, ko) => {
    const req = http.request({ host: "127.0.0.1", port, path: url, method, headers: { Host: `127.0.0.1:${port}`, "Content-Type": "application/json" } }, (res) => {
      let s = ""; res.on("data", (d) => { s += d; }); res.on("end", () => { try { ok({ status: res.statusCode, body: JSON.parse(s), raw: s }); } catch (e) { ko(e); } });
    });
    req.on("error", ko);
    req.end(body ? JSON.stringify(body) : undefined);
  });
  const keys = () => Object.fromEntries(fs.readFileSync(keysFile, "utf8").split(/\r?\n/).filter((l) => /^[A-Z_0-9]+=./.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
  const secrets = [TOKEN, TOKEN2, PASSWORD, B64, "hooks.slack.com/services", "127.0.0.1:" + mockPort];
  const noSecret = (x, where) => { for (const s of secrets) assert.ok(!x.raw.includes(s), where + " sends a secret back to the page"); };

  try {
    await start();
    // Migration: one Notion and one E-mail connector, keys moved to per-connector names, old keys gone.
    let x = await call("GET", "/api/connectors");
    assert.strictEqual(x.status, 200, out);
    noSecret(x, "GET /api/connectors");
    const list = x.body.connectors;
    assert.deepStrictEqual(list.map((c) => c.type + ":" + c.name), ["notion:Notion", "email:E-mail"]);
    const notion = list[0], mail = list[1];
    assert.strictEqual(notion.meetingsDb, DB);
    assert.deepStrictEqual(notion.hidden, ["Type"]);
    assert.strictEqual(notion.hasToken, true);
    assert.strictEqual(notion.ready, true);
    assert.strictEqual(mail.host, "smtp.example.org");
    assert.strictEqual(mail.hasPassword, true);
    assert.strictEqual(mail.ready, true);
    let k = keys();
    assert.strictEqual(k["CONNECTOR_" + notion.id.toUpperCase() + "_TOKEN"], TOKEN);
    assert.strictEqual(k["CONNECTOR_" + mail.id.toUpperCase() + "_PASSWORD"], B64);
    assert.ok(!k.NOTION_TOKEN && !k.SMTP_PASSWORD, "old keys should be removed once the migration is confirmed");
    assert.ok(k.GEMINI_API_KEY, "other keys stay");

    // Notion detail: status read with the connector's own key, never the key itself.
    x = await call("GET", "/api/connectors/" + notion.id);
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    noSecret(x, "GET /api/connectors/:id");
    assert.strictEqual(x.body.notion.connected, true);
    assert.ok(hits.some((h) => h.auth === "Bearer " + TOKEN), "Notion is called with the connector's key");
    x = await call("GET", "/api/connectors/" + notion.id + "/databases");
    assert.deepStrictEqual(x.body.databases, [{ id: DB, name: "Réunions" }]);

    // A second Notion connector with its own key.
    x = await call("POST", "/api/connectors", { type: "notion", name: "Notion · Asso B" });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    const b = x.body.connector;
    assert.strictEqual(b.hasToken, false);
    x = await call("PUT", "/api/connectors/" + b.id, { token: "nope" });
    assert.strictEqual(x.status, 400);
    x = await call("PUT", "/api/connectors/" + b.id, { token: TOKEN2, meetingsDb: DB, tasksDb: DB });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    noSecret(x, "PUT /api/connectors/:id (Notion)");
    assert.strictEqual(x.body.connector.hasToken, true);
    assert.strictEqual(x.body.connector.tasks, true);
    assert.strictEqual(keys()["CONNECTOR_" + b.id.toUpperCase() + "_TOKEN"], TOKEN2);
    assert.strictEqual(keys()["CONNECTOR_" + notion.id.toUpperCase() + "_TOKEN"], TOKEN, "the first connector keeps its key");

    // Bad input.
    assert.strictEqual((await call("POST", "/api/connectors", { type: "brevo", name: "x" })).status, 400);
    assert.strictEqual((await call("POST", "/api/connectors", { type: "slack", name: "  " })).status, 400);
    assert.strictEqual((await call("PUT", "/api/connectors/zzzzzzzz", { name: "x" })).status, 404);

    // Slack: the address is checked and kept secret.
    x = await call("POST", "/api/connectors", { type: "slack", name: "Slack · #direction" });
    const slack = x.body.connector;
    x = await call("PUT", "/api/connectors/" + slack.id, { url: "https://example.org/hook" });
    assert.strictEqual(x.status, 400);
    x = await call("PUT", "/api/connectors/" + slack.id, { url: "https://hooks.slack.com/services/T000/B000/XXXXXXXX" });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    noSecret(x, "PUT /api/connectors/:id (Slack)");
    assert.strictEqual(x.body.connector.hasUrl, true);

    // Webhook: saved, then tested against the local server.
    x = await call("POST", "/api/connectors", { type: "webhook", name: "Webhook · n8n" });
    const hook = x.body.connector;
    assert.strictEqual((await call("PUT", "/api/connectors/" + hook.id, { url: "ftp://example.org" })).status, 400);
    x = await call("PUT", "/api/connectors/" + hook.id, { url: `http://127.0.0.1:${mockPort}/hook`, method: "POST", name: "n8n" });
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    noSecret(x, "PUT /api/connectors/:id (Webhook)");
    assert.strictEqual(x.body.connector.name, "n8n");
    x = await call("POST", "/api/connectors/" + hook.id + "/test");
    assert.strictEqual(x.status, 200, JSON.stringify(x.body));
    const sent = JSON.parse(hits.filter((h) => h.url === "/hook").pop().body);
    assert.strictEqual(sent.event, "test");
    assert.strictEqual(sent.source, "jarvis");

    // Everything listed, still no secret.
    x = await call("GET", "/api/connectors");
    noSecret(x, "GET /api/connectors");
    assert.strictEqual(x.body.connectors.length, 5);

    // Removing a connector forgets its secret only.
    x = await call("DELETE", "/api/connectors/" + slack.id);
    assert.strictEqual(x.status, 200);
    assert.ok(!keys()["CONNECTOR_" + slack.id.toUpperCase() + "_URL"], "the Slack address is forgotten");
    assert.ok(keys()["CONNECTOR_" + hook.id.toUpperCase() + "_URL"], "the webhook address stays");
    assert.strictEqual((await call("DELETE", "/api/connectors/" + slack.id)).status, 404);

    // The migration runs once: a restart keeps the same connectors.
    await stop();
    await start();
    x = await call("GET", "/api/connectors");
    assert.deepStrictEqual(x.body.connectors.map((c) => c.id), [notion.id, mail.id, b.id, hook.id]);
    console.log("connectors: ok");
  } finally {
    if (srv) await stop();
    mock.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exitCode = 1; if (srv) srv.kill(); mock.close(); });
