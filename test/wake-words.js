// Plain node check (#247): every agent answers to its name in hands-free (public/wake-words.js).
// Run: node test/wake-words.js
const assert = require("assert");
const W = require("../public/wake-words.js");

const data = {
  builtin: [
    { id: "dialogue", name: "Jarvis" }, { id: "notes", name: "Notes" },
    { id: "reunion", name: "Nora" }, { id: "focus", name: "Timo" },
  ],
  agents: [
    { id: "a1b2c3", name: "Compta", enabled: true, triggers: [{ type: "manual" }] },
    { id: "d4e5f6", name: "Jean-Luc", enabled: true, triggers: [{ type: "schedule", when: "tous les jours à 8:00" }] },
    { id: "g7h8i9", name: "Zoé", enabled: false, triggers: [{ type: "manual" }] },
    { id: "j1k2l3", name: "Al", enabled: true, triggers: [{ type: "manual" }] },
  ],
};
const list = W.build(data);
const ids = list.map((e) => e.id).sort();
// Jarvis stays with app.js; a paused agent and a 2-letter name are never called
assert.deepStrictEqual(ids, ["a1b2c3", "d4e5f6", "focus", "notes", "reunion"]);
const m = (t) => W.match(t, list);

// variants: case, accents, punctuation, greeting, one extra final letter
assert.deepStrictEqual(m("Nora, résume la réunion."), { id: "reunion", kind: "builtin", name: "Nora", manual: false, rest: "résume la réunion." });
assert.strictEqual(m("nora résume la réunion").rest, "résume la réunion");
assert.strictEqual(m("NORA ! résume").id, "reunion");
assert.strictEqual(m("Norah, résume la réunion").id, "reunion");
assert.strictEqual(m("Dis Nora, c'était quoi la décision ?").rest, "c'était quoi la décision ?");
assert.strictEqual(m("Hey Timo 25 minutes").id, "focus");
assert.strictEqual(m("Timo.").rest, "");
assert.strictEqual(m("compta, combien j'ai dépensé ?").id, "a1b2c3");
assert.strictEqual(m("compta, combien j'ai dépensé ?").manual, true);
assert.strictEqual(m("Jean-Luc, fais le point").id, "d4e5f6");
assert.strictEqual(m("jean luc fais le point").rest, "fais le point");
assert.strictEqual(m("Jean Luc, fais le point").rest, "fais le point");

// false positives: a name said in passing, a word starting with the name, a paused or too short agent
assert.strictEqual(m("j'ai parlé à Nora hier"), null);
assert.strictEqual(m("Noraaa"), null);
assert.strictEqual(m("Normal, ça marche"), null);
assert.strictEqual(m("Timothée arrive"), null);
assert.strictEqual(m("Zoé, aide-moi"), null);
assert.strictEqual(m("Al, aide-moi"), null);
assert.strictEqual(m("Jarvis, quelle heure est-il ?"), null, "Jarvis keeps its own matching in app.js");
assert.strictEqual(m(""), null);
// a common word ("Notes") calls only after "dis", "ok"… or alone
assert.strictEqual(m("notes de la réunion de lundi, tu peux les résumer ?"), null);
assert.strictEqual(m("Dis Notes, acheter du pain").rest, "acheter du pain");
assert.strictEqual(m("OK notes acheter du pain").id, "notes");
assert.strictEqual(m("Notes").id, "notes");

// the Dialogue renamed: its new name is listed (it acts as "Jarvis")
const renamed = W.build({ builtin: [{ id: "dialogue", name: "Max" }], agents: [] });
assert.strictEqual(W.match("Max, quelle heure ?", renamed).id, "dialogue");
assert.strictEqual(W.match("Max quelle heure", renamed).rest, "quelle heure");

// longest name first
const two = W.build({ builtin: [], agents: [{ id: "aaa111", name: "Léo", triggers: [] }, { id: "bbb222", name: "Léo Pro", triggers: [] }] });
assert.strictEqual(W.match("Leo pro, vas-y", two).id, "bbb222");
assert.strictEqual(W.match("Léo, vas-y", two).id, "aaa111");

// non-Latin names
const ru = W.build({ builtin: [{ id: "reunion", name: "Нора" }], agents: [] });
assert.strictEqual(W.match("Нора, итоги встречи", ru).rest, "итоги встречи");

// warnings at typing
assert.strictEqual(W.nameIssue("Al"), "short");
assert.strictEqual(W.nameIssue("A.B"), "short");
assert.strictEqual(W.nameIssue("Notes"), "common");
assert.strictEqual(W.nameIssue("Réunion"), "common");
assert.strictEqual(W.nameIssue("Nora"), "");
assert.strictEqual(W.nameIssue("Compta"), "");
assert.ok(W.issueText("Al") && W.issueText("focus") && !W.issueText("Timo"));

// Focus: duration and task
assert.deepStrictEqual(W.splitFocus("25 minutes"), { minutes: 25, task: "" });
assert.deepStrictEqual(W.splitFocus("45 min sur le rapport"), { minutes: 45, task: "le rapport" });
assert.deepStrictEqual(W.splitFocus("une heure pour les mails"), { minutes: 60, task: "les mails" });
assert.deepStrictEqual(W.splitFocus("1 h 30 sur le budget."), { minutes: 90, task: "le budget" });
assert.deepStrictEqual(W.splitFocus("une demi-heure"), { minutes: 30, task: "" });
assert.deepStrictEqual(W.splitFocus("le rapport"), { minutes: 0, task: "le rapport" });
assert.deepStrictEqual(W.splitFocus(""), { minutes: 0, task: "" });

// the page wires it: script before app.js, shipped in the Windows installer
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "public", "index.html"), "utf8");
assert.ok(html.indexOf('src="/wake-words.js"') > 0 && html.indexOf('src="/wake-words.js"') < html.indexOf('src="/app.js"'));
assert.ok(fs.readFileSync(path.join(root, "installer", "Setup.cs"), "utf8").includes('@"public\\wake-words.js"'));
assert.ok(fs.readFileSync(path.join(root, "installer", "build-installer.ps1"), "utf8").includes("public\\wake-words.js,wake-words.js"));

console.log("ok");
