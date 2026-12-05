// Plain node check of the release notes of the installed version (issue #118), with a fake fetch. Run: node test/whatsnew.js
const assert = require("assert");
const { createWhatsNew } = require("../updater");

(async () => {
  let saved = {}, cache = {}, calls = 0, reply = { ok: true, json: async () => ({ body: "- one\n- two" }) };
  const w = createWhatsNew({
    readCache: () => cache, readSaved: () => saved, writeSaved: (o) => { saved = o; },
    fetch: async (url) => { calls++; assert(url.endsWith("/tags/v1.2.3")); if (reply instanceof Error) throw reply; return reply; },
  });
  cache = { latest: { version: "1.2.3", notes: "from cache" } };
  assert.deepStrictEqual(await w("1.2.3"), { version: "1.2.3", notes: "from cache" });
  assert.strictEqual(calls, 0);
  cache = { latest: { version: "1.2.4", notes: "other" } };
  assert.strictEqual((await w("1.2.3")).notes, "- one\n- two");
  assert.strictEqual(calls, 1);
  await w("1.2.3");
  assert.strictEqual(calls, 1, "second call uses the saved notes");
  saved = {}; reply = { ok: false, status: 403, json: async () => ({}) };
  assert.strictEqual((await w("1.2.3")).notes, "");
  reply = new Error("offline");
  assert.deepStrictEqual(await w("1.2.3"), { version: "1.2.3", notes: "" });
  assert.strictEqual((await w("garbage")).notes, "");
  console.log("whatsnew: ok");
})();
