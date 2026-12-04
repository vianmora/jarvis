// What the setup screens need to know about this computer: memory, free disk space, and whether Ollama already runs.
const os = require("os");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

const OLLAMA = "http://127.0.0.1:11434";

function diskInfo(dir) {
  try {
    const s = fs.statfsSync(dir);
    const total = s.blocks * s.bsize, free = s.bavail * s.bsize;
    return { freeGb: Math.round(free / 1e9), totalGb: Math.round(total / 1e9), usedPercent: total > 0 ? Math.round(100 * (1 - free / total)) : null };
  } catch (_) { return { freeGb: null, totalGb: null, usedPercent: null }; }
}

// Everything below only looks at counters the OS already keeps, or runs one short asynchronous command whose
// result is cached: nothing blocks the server, and nothing needs administrator rights.
const run = (cmd, args, ms = 4000) => new Promise((ok) => {
  try { execFile(cmd, args, { encoding: "utf8", timeout: ms, windowsHide: true }, (e, out) => ok(e ? "" : String(out))); } catch (_) { ok(""); }
});
const cached = (ttl, fn) => {
  let at = 0, val = null, pending = null;
  return () => {
    if (Date.now() - at < ttl) return Promise.resolve(val);
    if (!pending) pending = Promise.resolve().then(fn).catch(() => null).then((v) => { val = v; at = Date.now(); pending = null; return v; });
    return val === null || at === 0 ? pending : Promise.resolve(val);
  };
};

// Processor load since the previous call (os.cpus() times diffed), the same way on every system.
let lastCpu = null;
function cpuTimes() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) { for (const k in c.times) total += c.times[k]; idle += c.times.idle; }
  return { idle, total };
}
function getCpuUsage() {
  try {
    const now = cpuTimes(), prev = lastCpu;
    lastCpu = now;
    if (!prev || now.total <= prev.total) return null;
    return Math.max(0, Math.min(100, Math.round(100 * (1 - (now.idle - prev.idle) / (now.total - prev.total)))));
  } catch (_) { return null; }
}

// Memory the system could give to a program without swapping (os.freemem() ignores reclaimable cache on Linux and macOS).
const macFree = cached(5000, async () => {
  const out = await run("vm_stat", []);
  const ps = +(out.match(/page size of (\d+)/) || [])[1] || 4096;
  const n = (k) => +(out.match(new RegExp("Pages " + k + ":\\s+(\\d+)")) || [])[1] || 0;
  const pages = n("free") + n("inactive") + n("speculative") + n("purgeable");
  return pages ? pages * ps : null;
});
async function getAvailableRamGb() {
  try {
    let bytes = os.freemem();
    if (process.platform === "linux") {
      const m = fs.readFileSync("/proc/meminfo", "utf8").match(/MemAvailable:\s+(\d+) kB/);
      if (m) bytes = +m[1] * 1024;
    } else if (process.platform === "darwin") {
      bytes = (await macFree()) || bytes;
    }
    return Math.round((bytes / 1e9) * 10) / 10;
  } catch (_) { return null; }
}

// Battery: read the first battery found, at most once a minute; a computer without one gives null.
function linuxBattery() {
  const base = "/sys/class/power_supply";
  for (const d of fs.readdirSync(base)) {
    try {
      const p = path.join(base, d);
      if (fs.readFileSync(p + "/type", "utf8").trim() !== "Battery") continue;
      const num = (f) => { try { return parseFloat(fs.readFileSync(p + "/" + f, "utf8")); } catch (_) { return NaN; } };
      let pct = num("capacity");
      if (!(pct >= 0)) for (const [a, b] of [["energy_now", "energy_full"], ["charge_now", "charge_full"]]) { const v = (num(a) / num(b)) * 100; if (v >= 0) { pct = v; break; } }
      if (pct >= 0 && pct <= 100) return Math.round(pct);
    } catch (_) { }
  }
  return null;
}
const getBattery = cached(60000, async () => {
  if (process.platform === "linux") return linuxBattery();
  let out = "";
  if (process.platform === "darwin") out = await run("pmset", ["-g", "batt"]);
  else if (process.platform === "win32") out = await run("powershell", ["-NoProfile", "-NonInteractive", "-Command", "$b = Get-CimInstance Win32_Battery | Select-Object -First 1; if ($b) { $b.EstimatedChargeRemaining }"], 8000);
  const m = out.match(process.platform === "darwin" ? /(\d+)%/ : /^\s*(\d+)\s*$/m);
  return m && +m[1] >= 0 && +m[1] <= 100 ? +m[1] : null;
});

// What the local engine (whisper-server, process pid) costs: resident memory and share of the whole processor.
let lastProc = null;
const procStats = cached(3000, async () => {
  const pid = procPid;
  if (!pid) { lastProc = null; return null; }
  const cores = os.cpus().length || 1;
  if (process.platform === "linux") {
    const rssKb = +(fs.readFileSync(`/proc/${pid}/status`, "utf8").match(/VmRSS:\s+(\d+) kB/) || [])[1];
    const f = fs.readFileSync(`/proc/${pid}/stat`, "utf8").replace(/^.*\) /, "").split(" ");
    const ticks = +f[11] + +f[12], now = Date.now(), prev = lastProc;
    lastProc = { pid, ticks, now };
    const cpu = prev && prev.pid === pid && now > prev.now ? Math.min(100, Math.round(((ticks - prev.ticks) / 100) / ((now - prev.now) / 1000) / cores * 100)) : null;
    return { rssMb: Math.round(rssKb / 1024), cpuPercent: cpu };
  }
  if (process.platform === "darwin") {
    const [rss, cpu] = (await run("ps", ["-o", "rss=,%cpu=", "-p", String(pid)])).trim().split(/\s+/).map(parseFloat);
    return rss >= 0 ? { rssMb: Math.round(rss / 1024), cpuPercent: Math.min(100, Math.round(cpu / cores)) } : null;
  }
  if (process.platform === "win32") {
    const kb = parseInt(((await run("tasklist", ["/fi", "PID eq " + pid, "/fo", "csv", "/nh"])).trim().split('","').pop() || "").replace(/\D/g, ""), 10);
    return kb > 0 ? { rssMb: Math.round(kb / 1024), cpuPercent: null } : null;
  }
  return null;
});
let procPid = 0;

async function ollamaStatus() {
  try {
    const r = await fetch(OLLAMA + "/api/tags", { signal: AbortSignal.timeout(1500) });
    if (!r.ok) return { running: false, models: [] };
    const d = await r.json();
    return { running: true, models: (d.models || []).map((m) => String(m.name || m.model || "")).filter(Boolean) };
  } catch (_) { return { running: false, models: [] }; }
}

async function info(dataDir, enginePid = 0) {
  procPid = enginePid || 0;
  const disk = diskInfo(dataDir);
  const [ramAvailableGb, batteryPercent, engine] = await Promise.all([getAvailableRamGb(), getBattery(), procPid ? procStats() : null]);
  return {
    ramGb: Math.round(os.totalmem() / 1e9),
    ramAvailableGb,
    cpuPercent: getCpuUsage(),
    freeDiskGb: disk.freeGb,
    diskTotalGb: disk.totalGb,
    diskUsedPercent: disk.usedPercent,
    cpus: os.cpus().length,
    batteryPercent,
    engine,
    ollama: await ollamaStatus(),
  };
}

module.exports = { info };
