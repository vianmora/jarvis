// What the setup screens need to know about this computer: memory, free disk space, and the local Ollama.
// Ollama has its own installer; once it runs, models are pulled through its HTTP API, so nobody needs a terminal.
const os = require("os");
const fs = require("fs");

const OLLAMA = "http://127.0.0.1:11434";
const pull = { model: "", progress: null, error: "", done: false };

function freeDiskGb(dir) {
  try {
    const s = fs.statfsSync(dir);
    return Math.round((s.bavail * s.bsize) / 1e9);
  } catch (_) { return null; }
}

// The chat model Jarvis suggests for this much memory; the speech model is suggested by the local engine.
function suggestedChatModel(ramGb) {
  return ramGb >= 12 ? { id: "mistral", sizeMb: 4100 } : { id: "llama3.2", sizeMb: 2000 };
}

async function ollamaStatus() {
  try {
    const r = await fetch(OLLAMA + "/api/tags", { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return { running: false, models: [] };
    const d = await r.json();
    return { running: true, models: (d.models || []).map((m) => String(m.name || m.model || "")).filter(Boolean) };
  } catch (_) { return { running: false, models: [] }; }
}

async function info(dataDir) {
  const ramGb = Math.round(os.totalmem() / 1e9);
  return {
    ramGb,
    freeDiskGb: freeDiskGb(dataDir),
    cpus: os.cpus().length,
    chatModel: suggestedChatModel(ramGb),
    ollama: { ...(await ollamaStatus()), pull: { ...pull } },
  };
}

async function ollamaPull(model) {
  if (!/^[a-z0-9][a-z0-9._:\/-]{0,80}$/i.test(model)) return { error: "Nom de modèle invalide." };
  if (pull.progress !== null && !pull.done && !pull.error) return { ok: true };
  const st = await ollamaStatus();
  if (!st.running) return { error: "Ollama ne répond pas. Installe-le, ouvre-le, puis réessaie." };
  Object.assign(pull, { model, progress: 0, error: "", done: false });
  (async () => {
    try {
      const r = await fetch(OLLAMA + "/api/pull", { method: "POST", body: JSON.stringify({ model, stream: true }) });
      if (!r.ok || !r.body) throw new Error("HTTP " + r.status);
      const dec = new TextDecoder();
      let buf = "";
      for await (const part of r.body) {
        buf += dec.decode(part, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!line) continue;
          const ev = JSON.parse(line);
          if (ev.error) throw new Error(ev.error);
          if (ev.total) pull.progress = Math.min(99, Math.round((ev.completed || 0) / ev.total * 100));
          if (ev.status === "success") { pull.progress = 100; pull.done = true; }
        }
      }
      if (!pull.done) throw new Error("téléchargement interrompu");
    } catch (e) {
      pull.error = "Le téléchargement du modèle a échoué (" + e.message + "). Réessaie.";
    }
  })();
  return { ok: true };
}

module.exports = { info, ollamaPull };
