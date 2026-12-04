// Preloaded into server.js by test/provider-chain.js (node -r): no request leaves the machine.
// Gemini is out of quota (429), Groq answers. Every AI request is appended to calls.log in the data folder.
const fs = require("fs");
const path = require("path");
const log = path.join(process.env.JARVIS_DATA, "calls.log");
const json = (status, body) => ({ status, ok: status === 200, url: "", json: async () => body, text: async () => JSON.stringify(body) });
global.fetch = async (url, opts = {}) => {
  url = String(url);
  if (/generativelanguage/.test(url)) {
    const m = /models\/([^:?]+):generateContent/.exec(url);
    if (m) { fs.appendFileSync(log, "gemini " + m[1] + "\n"); return json(429, { error: { message: "quota" } }); }
    return json(200, { models: [] });
  }
  if (/api\.groq\.com\/openai\/v1\/chat\/completions/.test(url)) {
    const model = JSON.parse(opts.body).model;
    fs.appendFileSync(log, "groq " + model + "\n");
    return json(200, { choices: [{ message: { content: "Bonjour de Groq" } }] });
  }
  return json(404, {});
};
