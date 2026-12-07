// Plain node check of the keyboard shortcuts file (raccourcis.json): parsing, rules, conflicts, saving.
// Run: node test/shortcuts.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const s = require("../shortcuts");

const fmt = (str) => s.format(s.parse(str));
assert.strictEqual(fmt("win+ctrl"), "Ctrl+Win");
assert.strictEqual(fmt("Ctrl+Win+Win"), "Ctrl+Win+Win");
assert.strictEqual(fmt("Win+Ctrl+Ctrl"), "Win+Ctrl+Ctrl");
assert.strictEqual(fmt("j+shift+ctrl"), "Ctrl+Shift+J");
assert.strictEqual(fmt("Maj+Alt+Espace"), "Alt+Shift+Space");
assert.strictEqual(fmt(""), "");
assert.deepStrictEqual(s.parse("Ctrl+Win+Win"), { keys: ["Ctrl", "Win"], trigger: "Win", double: true });

const err = (kind, str) => s.problem(kind, s.parse(str));
assert.strictEqual(err("talk", "Ctrl+Win"), "");
assert.strictEqual(err("handsfree", "Ctrl+Win+Win"), "");
assert.strictEqual(err("assistant", "Alt+Win"), "");
assert.strictEqual(err("talk", "F9"), "");
assert.strictEqual(err("handsfree", "Ctrl+Ctrl"), "");
assert.strictEqual(err("assistant", ""), "");
assert.match(err("talk", ""), /obligatoire/);
assert.match(err("talk", "Ctrl+Win+Win"), /se maintient/);
assert.match(err("talk", "Ctrl+Tab"), /non prise en charge/);
assert.match(err("talk", "Ctrl+C"), /gênerait la frappe/);
assert.match(err("talk", "Shift+Win+A+B"), /Une seule touche/);
assert.match(err("talk", "Win"), /au moins deux/);
assert.match(err("talk", "Ctrl+Alt"), /AltGr/);
assert.match(err("talk", "Alt+Shift"), /langue du clavier/);
assert.match(err("talk", "Ctrl+Win+Ctrl+Win"), /répétée/);
assert.strictEqual(err("talk", "Ctrl+Shift+Space"), "");
assert.match(err("talk", "Shift+Space"), /gênerait/);

// Holding and double-pressing the same keys is the default, and allowed.
assert.strictEqual(s.conflict(s.DEFAULTS), null);
assert.deepStrictEqual(s.conflict({ talk: "Ctrl+Win", handsfree: "Ctrl+Win+Win", assistant: "Win+Ctrl" }), { field: "assistant", error: "Ce raccourci est déjà pris par « Parler »." });
assert.deepStrictEqual(s.conflict({ talk: "Ctrl+Win", handsfree: "Ctrl+Win", assistant: "" }), { field: "handsfree", error: "Ce raccourci est déjà pris par « Parler »." });
assert.strictEqual(s.conflict({ talk: "Ctrl+Win", handsfree: "", assistant: "Alt+Win" }), null);
assert.strictEqual(s.conflict({ talk: "Ctrl+Win", handsfree: "Alt+Win+Win", assistant: "Alt+Win" }), null);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-shortcuts-"));
assert.deepStrictEqual(s.read(dir), s.DEFAULTS);
assert.deepStrictEqual(s.save(dir, { assistant: "win+shift" }), { shortcuts: { talk: "Ctrl+Win", handsfree: "Ctrl+Win+Win", assistant: "Shift+Win" } });
assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, s.FILE), "utf8")).assistant, "Shift+Win");
assert.strictEqual(s.save(dir, { talk: "Shift+Win" }).field, "talk");
assert.strictEqual(s.save(dir, { talk: "Ctrl" }).field, "talk");
assert.strictEqual(s.read(dir).talk, "Ctrl+Win");
assert.deepStrictEqual(s.save(dir, { handsfree: "" }).shortcuts.handsfree, "");
// A hand-edited file with a bad value falls back to the default for that shortcut only.
fs.writeFileSync(path.join(dir, s.FILE), JSON.stringify({ talk: "Ctrl+C", assistant: "" }));
assert.deepStrictEqual(s.read(dir), { talk: "Ctrl+Win", handsfree: "Ctrl+Win+Win", assistant: "" });
fs.writeFileSync(path.join(dir, s.FILE), "{ broken");
assert.deepStrictEqual(s.read(dir), s.DEFAULTS);
fs.rmSync(dir, { recursive: true, force: true });

console.log("ok");
