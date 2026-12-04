// What the setup screens need to know about this computer: memory, free disk space, and whether Ollama already runs.
const os = require("os");
const fs = require("fs");
const { execSync } = require("child_process");

const OLLAMA = "http://127.0.0.1:11434";

function freeDiskGb(dir) {
  try {
    const s = fs.statfsSync(dir);
    return Math.round((s.bavail * s.bsize) / 1e9);
  } catch (_) { return null; }
}

function getCpuUsage() {
  try {
    if (process.platform === "linux") {
      const stat = fs.readFileSync("/proc/stat", "utf8").split("\n")[0];
      const nums = stat.split(/\s+/).slice(1).map(Number);
      const idle = nums[3] + nums[4];
      const total = nums.reduce((a, b) => a + b, 0);
      return total > 0 ? Math.round(100 * (1 - idle / total)) : null;
    }
    if (process.platform === "darwin" || process.platform === "win32") {
      const loads = os.loadavg();
      const cpus = os.cpus().length;
      return Math.round(Math.min(100, (loads[0] / cpus) * 100));
    }
  } catch (_) { }
  return null;
}

function getAvailableRamGb() {
  try {
    const free = os.freemem();
    return Math.round((free / 1e9) * 10) / 10;
  } catch (_) { return null; }
}

function getBatteryPercent() {
  try {
    if (process.platform === "linux") {
      const paths = ["/sys/class/power_supply/BAT0", "/sys/class/power_supply/BAT1", "/sys/class/power_supply/battery"];
      for (const p of paths) {
        try {
          const energy = fs.readFileSync(p + "/energy_now", "utf8").trim();
          const full = fs.readFileSync(p + "/energy_full", "utf8").trim();
          if (energy && full) return Math.round((parseInt(energy) / parseInt(full)) * 100);
        } catch (_) { }
      }
    }
    if (process.platform === "darwin") {
      const out = execSync("pmset -g batt 2>/dev/null || echo ''", { encoding: "utf8", timeout: 2000 });
      const m = out.match(/(\d+)%/);
      return m ? parseInt(m[1]) : null;
    }
    if (process.platform === "win32") {
      try {
        const out = execSync("powershell -Command \"(Get-WmiObject -Class Win32_Battery -ErrorAction SilentlyContinue | Select -ExpandProperty EstimatedChargeRemaining) ?? ''\" 2>nul", { encoding: "utf8", timeout: 2000 });
        const pct = parseInt(out.trim());
        return !isNaN(pct) && pct >= 0 && pct <= 100 ? pct : null;
      } catch (_) { }
    }
  } catch (_) { }
  return null;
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
    ramAvailableGb: getAvailableRamGb(),
    cpuPercent: getCpuUsage(),
    freeDiskGb: freeDiskGb(dataDir),
    cpus: os.cpus().length,
    batteryPercent: getBatteryPercent(),
    ollama: await ollamaStatus(),
  };
}

module.exports = { info };
