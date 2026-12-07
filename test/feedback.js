// Plain node check of the feedback form's server side (feedback.js, #180), with a fake fetch: nothing is sent. Run: node test/feedback.js
const assert = require("assert");
const { createFeedback, MAX_MESSAGE, MAX_PER_HOUR, WEBHOOK_URL } = require("../feedback");

(async () => {
  const calls = [];
  let reply = { ok: true, status: 200 };
  const fetchFn = async (url, opts) => { calls.push({ url, opts }); if (reply instanceof Error) throw reply; return reply; };
  let t = 1_000_000;
  const f = createFeedback({ version: "9.9.9", fetchFn, now: () => t });

  assert.strictEqual((await f.send({})).status, 400);
  assert.strictEqual((await f.send({ type: "autre", message: "x" })).status, 400);
  assert.strictEqual((await f.send({ type: "envie", message: "   " })).status, 400);
  assert.strictEqual((await f.send({ type: "envie", message: "x".repeat(MAX_MESSAGE + 1) })).status, 400);
  assert.strictEqual((await f.send({ type: "envie", message: "ok", email: "pas-un-mail" })).status, 400);
  assert.strictEqual(calls.length, 0);

  let r = await f.send({ type: "probleme", message: " Ça plante ", nom: "Léa", email: "lea@example.org", cle: "SECRET" });
  assert.deepStrictEqual(r, { status: 200, body: { ok: true } });
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].url, WEBHOOK_URL);
  const payload = JSON.parse(calls[0].opts.body);
  assert.deepStrictEqual(Object.keys(payload).sort(), ["email", "message", "nom", "objet"]);
  assert.ok(payload.objet.startsWith("Jarvis · Problème · v9.9.9"));
  assert.strictEqual(payload.message, "Ça plante");
  assert.ok(calls[0].opts.signal);

  // name and e-mail are optional
  r = await f.send({ type: "envie", message: "Une idée" });
  assert.strictEqual(r.status, 200);
  assert.ok(JSON.parse(calls[1].opts.body).objet.startsWith("Jarvis · Envie"));

  // a webhook failure is reported and does not use up the quota
  reply = { ok: false, status: 500 };
  assert.strictEqual((await f.send({ type: "envie", message: "a" })).status, 502);
  reply = new Error("offline");
  assert.strictEqual((await f.send({ type: "envie", message: "a" })).status, 502);
  reply = { ok: true, status: 200 };

  // rate limit, then it frees up after an hour
  for (let i = 2; i < MAX_PER_HOUR; i++) assert.strictEqual((await f.send({ type: "envie", message: "m" + i })).status, 200);
  assert.strictEqual((await f.send({ type: "envie", message: "de trop" })).status, 429);
  t += 3600 * 1000 + 1;
  assert.strictEqual((await f.send({ type: "envie", message: "plus tard" })).status, 200);
  console.log("ok");
})().catch((e) => { console.error(e); process.exit(1); });
