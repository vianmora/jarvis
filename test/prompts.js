// Plain node check of the editable prompts (#158): override used, default restored, length limit.
// Run: node test/prompts.js
const assert = require("assert");
const prompts = require("../prompts");

// no override: defaults
let p = prompts.normalize(undefined);
assert.deepStrictEqual(p, { dictation: "", dialog: "", cleanDictation: false });
assert.strictEqual(prompts.effective("dictation", p), prompts.DEFAULTS.dictation);
assert.ok(/processeur de texte UNIQUEMENT/.test(prompts.DEFAULTS.dictation) && /é/.test(prompts.DEFAULTS.dictation));

// override used
p = prompts.normalize({ dictation: "  Corrige seulement les fautes.  ", dialog: "Tu es Jarvis. Date : {{date}}. {{longueur}}", cleanDictation: true });
assert.strictEqual(prompts.effective("dictation", p), "Corrige seulement les fautes.");
assert.strictEqual(prompts.dialogText(p, { date: "lundi", length: "court" }), "Tu es Jarvis. Date : lundi. court");
assert.strictEqual(p.cleanDictation, true);

// default text restored: empty, blank, or equal to the default all mean "no override"
for (const v of ["", "   ", prompts.DEFAULTS.dictation, prompts.DEFAULTS.dictation.replace(/\n/g, "\r\n")]) {
  assert.strictEqual(prompts.normalize({ dictation: v }).dictation, "", JSON.stringify(v).slice(0, 20));
}
assert.ok(prompts.dialogText(prompts.normalize({}), { date: "lundi 7 décembre", length: "L" }).includes("Nous sommes le lundi 7 décembre (heure de Paris)."));
assert.ok(!/\{\{/.test(prompts.dialogText(prompts.normalize({}), { date: "d", length: "l" })));

// length limit and bad input
assert.strictEqual(prompts.normalize({ dialog: "x".repeat(prompts.MAX + 500) }).dialog.length, prompts.MAX);
assert.deepStrictEqual(prompts.normalize("nope"), { dictation: "", dialog: "", cleanDictation: false });
assert.strictEqual(prompts.normalize({ cleanDictation: "true" }).cleanDictation, false);
console.log("prompts: ok");
