// Preloaded into server.js by test/provider-chain.js (node -r): no request leaves the machine.
// Gemini is out of quota (429), Groq answers. Every AI request is appended to calls.log in the data folder.
const fs = require("fs");
const path = require("path");
const log = path.join(process.env.JARVIS_DATA, "calls.log");
const json = (status, body, headers = {}) => ({ status, ok: status === 200, url: "", headers: new Map(Object.entries(headers)), json: async () => body, text: async () => JSON.stringify(body) });
global.fetch = async (url, opts = {}) => {
  url = String(url);
  if (/generativelanguage/.test(url)) {
    const m = /models\/([^:?]+):generateContent/.exec(url);
    if (m) { fs.appendFileSync(log, "gemini " + m[1] + "\n"); return json(429, { error: { code: 429, message: "quota" } }); }
    return json(200, { models: [] });
  }
  if (/api\.groq\.com\/openai\/v1\/chat\/completions/.test(url)) {
    const model = JSON.parse(opts.body).model;
    fs.appendFileSync(log, "groq " + model + "\n");
    return json(200, { choices: [{ message: { content: "Bonjour de Groq" } }] }, { "x-ratelimit-remaining-requests": "999", "x-ratelimit-reset-requests": "1m0s" });
  }
  if (/api\.groq\.com\/openai\/v1\/models/.test(url)) {
    return json(200, { data: [{ id: "openai/gpt-oss-120b" }, { id: "openai/gpt-oss-20b" }, { id: "whisper-large-v3-turbo" }, { id: "whisper-large-v3" }] });
  }
  return json(404, {});
};
