// What the setup screens need to know about this computer: memory, free disk space, and whether Ollama already runs.
const os = require("os");
const fs = require("fs");

const OLLAMA = "http://127.0.0.1:11434";

function freeDiskGb(dir) {
  try {
    const s = fs.statfsSync(dir);
    return Math.round((s.bavail * s.bsize) / 1e9);
  } catch (_) { return null; }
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
  return {
    ramGb: Math.round(os.totalmem() / 1e9),
    freeDiskGb: freeDiskGb(dataDir),
    cpus: os.cpus().length,
    ollama: await ollamaStatus(),
  };
}

module.exports = { info };
