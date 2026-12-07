// Plain node check of notes-perso.js (#152): personal notes CRUD in <data>/notes/<id>.json, and its /api/notes routes.
// Run: node test/notes-perso.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const notes = require("../notes-perso");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-notes-"));
notes.init(dir);

(async () => {
  try {
    // empty folder (not even created yet)
    assert.deepStrictEqual(notes.list(), []);

    // create
    const a = notes.create({ title: "Courses\nsamedi", text: "pain, lait" });
    assert.match(a.id, /^[0-9a-z-]{6,60}$/);
    assert.strictEqual(a.title, "Courses samedi", "line breaks are removed from the title");
    assert.strictEqual(a.text, "pain, lait");
    assert.ok(fs.existsSync(path.join(dir, "notes", a.id + ".json")), "stored as notes/<id>.json");
    const b = notes.create({});
    assert.strictEqual(b.title, "");
    assert.strictEqual(b.text, "");

    // read
    assert.deepStrictEqual(notes.get(a.id), a);
    assert.strictEqual(notes.get("missing-id"), null);
    assert.strictEqual(notes.get("../reglages"), null, "no path outside the notes folder");

    // update: only the given fields change, updatedAt moves
    await new Promise((r) => setTimeout(r, 5));
    const a2 = notes.update(a.id, { text: "pain, lait, œufs" });
    assert.strictEqual(a2.title, "Courses samedi");
    assert.strictEqual(a2.text, "pain, lait, œufs");
    assert.ok(a2.updatedAt > a.updatedAt);
    assert.strictEqual(notes.update("missing-id", { text: "x" }), null);
    assert.strictEqual(notes.update(a.id, { text: "x".repeat(300000) }).text.length, 200000, "text is capped");

    // list: most recently changed first, with a preview
    const l = notes.list();
    assert.deepStrictEqual(l.map((n) => n.id), [a.id, b.id]);
    assert.strictEqual(l[0].preview.length, 140);
    assert.ok(!("text" in l[0]), "the list does not carry the full text");

    // delete
    assert.strictEqual(notes.remove(b.id), true);
    assert.strictEqual(notes.remove(b.id), false);
    assert.deepStrictEqual(notes.list().map((n) => n.id), [a.id]);

    // routes, with the same helpers as server.js
    const call = async (method, url, body) => {
      const req = { method };
      const out = {};
      const res = { status: 0 };
      const handled = await notes.handle(req, res, url, {
        readBody: async () => body || {},
        sendJson: (r, code, obj) => { out.code = code; out.body = obj; },
      });
      return { handled, ...out };
    };
    assert.strictEqual((await call("GET", "/api/notes-folder")).handled, false, "other routes are left to server.js");
    const c = await call("POST", "/api/notes", { title: "Idée", text: "appli de recettes" });
    assert.strictEqual(c.code, 200);
    const id = c.body.id;
    assert.strictEqual((await call("GET", "/api/notes")).body.length, 2);
    assert.strictEqual((await call("GET", "/api/notes/" + id)).body.title, "Idée");
    assert.strictEqual((await call("PUT", "/api/notes/" + id, { title: "Idée 2" })).body.title, "Idée 2");
    assert.strictEqual((await call("GET", "/api/notes/nope-123")).code, 404);
    assert.strictEqual((await call("DELETE", "/api/notes/" + id)).code, 200);
    assert.strictEqual((await call("DELETE", "/api/notes/" + id)).code, 404);
    assert.strictEqual((await call("PATCH", "/api/notes")).code, 405);
    console.log("ok");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
