// Plain node check of the dictionary (issue #157): snippet replacement and the words given to the transcription prompts.
// Run: node test/dictionary.js
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { applySnippets } = require("../public/dictionary.js");
const store = require("../dictionary-store");
const stt = require("../stt");

const snips = [
  { trigger: "mon lien", text: "https://exemple.fr/a?b=1&c=$&" },
  { trigger: "Signature", text: "Cordialement,\nMoi" },
  { trigger: "mon lien vers le site", text: "https://site.fr" },
];
const run = (t) => applySnippets(t, snips);

// case, accents and punctuation do not matter
assert.strictEqual(run("Voici MON LIEN."), "Voici https://exemple.fr/a?b=1&c=$&.");
assert.strictEqual(run("voici mon, lien !"), "voici https://exemple.fr/a?b=1&c=$& !");
assert.strictEqual(run("signature"), "Cordialement,\nMoi");
assert.strictEqual(applySnippets("Ça va", [{ trigger: "ca va", text: "ok" }]), "ok");
// the longest trigger wins; whole words only
assert.strictEqual(run("mon lien vers le site"), "https://site.fr");
assert.strictEqual(run("ma signatures"), "ma signatures");
assert.strictEqual(run("mon lienx"), "mon lienx");
// several triggers, and the inserted text is not scanned again
assert.strictEqual(applySnippets("a b a", [{ trigger: "a", text: "b" }, { trigger: "b", text: "c" }]), "b c b");
// nothing to do
assert.strictEqual(run("bonjour"), "bonjour");
assert.strictEqual(applySnippets("bonjour", []), "bonjour");
assert.strictEqual(applySnippets("", snips), "");

// sanitising and storage
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jarvis-dict-"));
store.init({ dataDir: dir });
assert.deepStrictEqual(store.read(), { words: [], snippets: [] });
const saved = store.save({
  words: [" Notion ", "notion", "", "RGPD"],
  snippets: [{ trigger: "Mon  Lien", text: "x" }, { trigger: "mon lien", text: "dup" }, { trigger: "?!", text: "no word" }, { trigger: "vide", text: "  " }],
});
assert.deepStrictEqual(saved, { words: ["Notion", "RGPD"], snippets: [{ trigger: "Mon Lien", text: "x" }] });
assert.deepStrictEqual(store.read(), saved);
assert(fs.existsSync(path.join(dir, "dictionnaire.json")));

// the words reach the transcription prompts (meetings and dictation) and are absent when the dictionary is empty
assert(stt._test.geminiPrompt({ language: "fr", hasMic: true, hasPc: false }).includes("Notion, RGPD"));
assert(store.wordsHint().includes("Notion, RGPD"));
store.save({ words: [], snippets: [] });
assert.strictEqual(store.wordsHint(), "");
assert(!stt._test.geminiPrompt({ language: "fr", hasMic: true, hasPc: false }).includes("orthographier"));
assert(stt._test.geminiPrompt({ language: "fr", hasMic: true, hasPc: false, words: ["Zed"] }).includes("Zed"));

fs.rmSync(dir, { recursive: true, force: true });
console.log("ok");
