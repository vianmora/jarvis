// "Récupérer depuis…": finds the MCP servers already set up in other apps on this computer and turns them into
// Jarvis's shape. Read only: nothing is ever written to these files.
//  - Claude Desktop: claude_desktop_config.json (mcpServers)
//  - Claude Code: ~/.claude.json (mcpServers, and projects.<path>.mcpServers) and the .mcp.json of those projects
//  - ChatGPT desktop: shares the Codex configuration, ~/.codex/config.toml ([mcp_servers.<name>]), per OpenAI's docs
//  - Mistral Vibe: ~/.vibe/config.toml ([[mcp_servers]]), or $VIBE_HOME/config.toml
const fs = require("fs");
const os = require("os");
const path = require("path");

// ---- a small TOML reader: the subset these config files use ----
// tables, arrays of tables, dotted and quoted keys, strings (basic, literal, multi-line), numbers, booleans,
// arrays (over several lines too) and inline tables. Anything else throws.
function parseToml(src) {
  const root = {};
  let cur = root, i = 0;
  const s = String(src).replace(/^﻿/, "").replace(/\r\n/g, "\n");
  const err = (m) => { throw new Error("TOML: " + m + " (position " + i + ")"); };
  const ws = () => { while (i < s.length && (s[i] === " " || s[i] === "\t")) i++; };
  const wsnl = () => { for (;;) { ws(); if (s[i] === "#") while (i < s.length && s[i] !== "\n") i++; if (s[i] === "\n") { i++; continue; } break; } };
  const ESC = { b: "\b", t: "\t", n: "\n", f: "\f", r: "\r", '"': '"', "\\": "\\" };
  function str() {
    if (s.startsWith('"""', i)) {
      i += 3; if (s[i] === "\n") i++;
      let out = "";
      while (i < s.length && !s.startsWith('"""', i)) {
        if (s[i] === "\\") {
          i++;
          if (s[i] === "\n" || s[i] === " ") { while (/\s/.test(s[i])) i++; continue; }
          out += esc();
        } else out += s[i++];
      }
      i += 3; return out;
    }
    if (s.startsWith("'''", i)) {
      i += 3; if (s[i] === "\n") i++;
      const end = s.indexOf("'''", i); if (end < 0) err("chaîne non fermée");
      const out = s.slice(i, end); i = end + 3; return out;
    }
    if (s[i] === "'") { const end = s.indexOf("'", i + 1); if (end < 0) err("chaîne non fermée"); const out = s.slice(i + 1, end); i = end + 1; return out; }
    i++;
    let out = "";
    while (s[i] !== '"') { if (i >= s.length || s[i] === "\n") err("chaîne non fermée"); if (s[i] === "\\") { i++; out += esc(); } else out += s[i++]; }
    i++; return out;
  }
  function esc() {
    const c = s[i++];
    if (ESC[c] !== undefined) return ESC[c];
    if (c === "u" || c === "U") { const n = c === "u" ? 4 : 8; const h = s.slice(i, i + n); i += n; return String.fromCodePoint(parseInt(h, 16)); }
    err("échappement inconnu");
  }
  function key() {
    ws();
    if (s[i] === '"' || s[i] === "'") return str();
    const m = /^[A-Za-z0-9_-]+/.exec(s.slice(i)); if (!m) err("clé attendue");
    i += m[0].length; return m[0];
  }
  function keyPath() { const ks = [key()]; ws(); while (s[i] === ".") { i++; ks.push(key()); ws(); } return ks; }
  function value() {
    ws();
    const c = s[i];
    if (c === '"' || c === "'") return str();
    if (c === "[") {
      i++; const arr = [];
      for (;;) { wsnl(); if (s[i] === "]") { i++; return arr; } arr.push(value()); wsnl(); if (s[i] === ",") { i++; continue; } wsnl(); if (s[i] === "]") { i++; return arr; } err("tableau mal formé"); }
    }
    if (c === "{") {
      i++; const obj = {}; ws();
      if (s[i] === "}") { i++; return obj; }
      for (;;) { const ks = keyPath(); if (s[i] !== "=") err("= attendu"); i++; setPath(obj, ks, value()); ws(); if (s[i] === ",") { i++; continue; } if (s[i] === "}") { i++; return obj; } err("table en ligne mal formée"); }
    }
    const m = /^[^\s,\]}#]+/.exec(s.slice(i)); if (!m) err("valeur attendue");
    i += m[0].length;
    const v = m[0];
    if (v === "true") return true;
    if (v === "false") return false;
    if (/^[+-]?(\d[\d_]*)(\.\d+)?([eE][+-]?\d+)?$/.test(v)) return Number(v.replace(/_/g, ""));
    return v; // dates and the like: kept as text
  }
  function setPath(obj, ks, v) {
    let o = obj;
    for (const k of ks.slice(0, -1)) { if (o[k] === undefined) o[k] = {}; o = o[k]; if (typeof o !== "object") err("clé en double"); }
    o[ks[ks.length - 1]] = v;
  }
  function table(ks, isArray) {
    let o = root;
    ks.forEach((k, n) => {
      const last = n === ks.length - 1;
      if (last && isArray) { if (!Array.isArray(o[k])) o[k] = []; const t = {}; o[k].push(t); o = t; return; }
      if (o[k] === undefined) o[k] = {};
      o = Array.isArray(o[k]) ? o[k][o[k].length - 1] : o[k];
    });
    return o;
  }
  for (;;) {
    wsnl();
    if (i >= s.length) break;
    if (s[i] === "[") {
      const arr = s[i + 1] === "[";
      i += arr ? 2 : 1;
      const ks = keyPath();
      if (s[i] !== "]" || (arr && s[i + 1] !== "]")) err("] attendu");
      i += arr ? 2 : 1;
      cur = table(ks, arr);
      continue;
    }
    const ks = keyPath();
    if (s[i] !== "=") err("= attendu");
    i++;
    setPath(cur, ks, value());
    ws();
    if (s[i] === "#") while (i < s.length && s[i] !== "\n") i++;
    if (i < s.length && s[i] !== "\n") err("fin de ligne attendue");
  }
  return root;
}

// ${VAR} and ${VAR:-default} (Claude Code): the value from this computer's environment, "" when unknown
const expand = (v) => String(v == null ? "" : v).replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g, (_, n, d) => process.env[n] || d || "");
const strMap = (o) => {
  const out = {};
  if (o && typeof o === "object" && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[k] = expand(v);
  return out;
};
const strList = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === "string" || typeof x === "number").map((x) => expand(x)) : []);

// Turns one entry into { name, transport, command, args, env, url, headers } or { name, unsupported }.
function fromJsonEntry(name, e) {
  if (!e || typeof e !== "object") return null;
  const type = String(e.type || e.transport || (e.url ? "http" : "stdio")).toLowerCase();
  if (type === "stdio") return e.command ? { name, transport: "stdio", command: expand(e.command), args: strList(e.args), env: strMap(e.env) } : null;
  if (type === "http" || type === "streamable-http" || type === "streamablehttp") return e.url ? { name, transport: "http", url: expand(e.url), headers: strMap(e.headers) } : null;
  return { name, unsupported: type };
}
function fromCodexEntry(name, e) {
  if (!e || typeof e !== "object") return null;
  const env = strMap(e.env);
  for (const v of Array.isArray(e.env_vars) ? e.env_vars : []) {
    const n = typeof v === "string" ? v : v && v.name;
    if (n && process.env[n] !== undefined) env[n] = process.env[n];
  }
  const base = { name, disabled: e.enabled === false };
  if (e.command) return { ...base, transport: "stdio", command: String(e.command), args: strList(e.args), env };
  if (e.url) {
    const headers = strMap(e.http_headers);
    for (const [h, n] of Object.entries(e.env_http_headers || {})) if (process.env[n]) headers[h] = process.env[n];
    if (e.bearer_token_env_var && process.env[e.bearer_token_env_var]) headers.Authorization = "Bearer " + process.env[e.bearer_token_env_var];
    return { ...base, transport: "http", url: String(e.url), headers };
  }
  return null;
}
function fromVibeEntry(e) {
  if (!e || typeof e !== "object" || !e.name) return null;
  const name = String(e.name), type = String(e.transport || (e.url ? "http" : "stdio")).toLowerCase();
  if (type === "stdio") return e.command ? { name, transport: "stdio", command: String(e.command), args: strList(e.args), env: strMap(e.env) } : null;
  if (!e.url) return null;
  const auth = e.auth && typeof e.auth === "object" ? e.auth : {};
  if (auth.type === "oauth") return { name, unsupported: "oauth" };
  const headers = { ...strMap(e.headers), ...strMap(auth.headers) };
  const keyEnv = e.api_key_env || auth.api_key_env;
  if (keyEnv && process.env[keyEnv]) headers[e.api_key_header || auth.api_key_header || "Authorization"] = String(e.api_key_format || auth.api_key_format || "Bearer {token}").replace("{token}", process.env[keyEnv]);
  return { name, transport: "http", url: String(e.url), headers };
}

// where each app keeps its file, for this system (o.home / o.env let the tests point elsewhere)
function locations(o = {}) {
  const home = o.home || os.homedir(), env = o.env || process.env, plat = o.platform || process.platform;
  const appData = env.APPDATA || path.join(home, "AppData", "Roaming");
  const claudeDesktop = [];
  if (plat === "win32") {
    claudeDesktop.push(path.join(appData, "Claude", "claude_desktop_config.json"));
    // the Microsoft Store version keeps its files in its package folder
    const pk = path.join(env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "Packages");
    try { for (const d of fs.readdirSync(pk)) if (/^Claude_/i.test(d)) claudeDesktop.push(path.join(pk, d, "LocalCache", "Roaming", "Claude", "claude_desktop_config.json")); } catch (_) {}
  } else if (plat === "darwin") claudeDesktop.push(path.join(home, "Library", "Application Support", "Claude", "claude_desktop_config.json"));
  else claudeDesktop.push(path.join(env.XDG_CONFIG_HOME || path.join(home, ".config"), "Claude", "claude_desktop_config.json"));
  return {
    "claude-desktop": claudeDesktop,
    "claude-code": [path.join(env.CLAUDE_CONFIG_DIR || home, ".claude.json")],
    chatgpt: [path.join(env.CODEX_HOME || path.join(home, ".codex"), "config.toml")],
    vibe: [path.join(env.VIBE_HOME || path.join(home, ".vibe"), "config.toml")],
  };
}
const SOURCES = { "claude-desktop": "Claude Desktop", "claude-code": "Claude Code", chatgpt: "ChatGPT (Codex)", vibe: "Mistral Vibe" };

const readText = (f) => { try { const st = fs.statSync(f); if (!st.isFile() || st.size > 5e6) return null; return fs.readFileSync(f, "utf8"); } catch (_) { return null; } };

// Every app with what was found: { id, label, files: [paths read], servers: [...], error? }
function scan(o = {}) {
  const loc = locations(o);
  const out = [];
  for (const id of Object.keys(SOURCES)) {
    const src = { id, label: SOURCES[id], files: [], servers: [], error: "" };
    const add = (s, file) => { if (s) src.servers.push({ ...s, source: id, file }); };
    for (const f of loc[id]) {
      const text = readText(f);
      if (text == null) continue;
      src.files.push(f);
      try {
        if (id === "claude-desktop") {
          const j = JSON.parse(text);
          for (const [n, e] of Object.entries(j.mcpServers || {})) add(fromJsonEntry(n, e), f);
        } else if (id === "claude-code") {
          const j = JSON.parse(text);
          for (const [n, e] of Object.entries(j.mcpServers || {})) add(fromJsonEntry(n, e), f);
          for (const [dir, p] of Object.entries(j.projects || {})) {
            for (const [n, e] of Object.entries((p && p.mcpServers) || {})) add(fromJsonEntry(n, e), f + " › " + dir);
            const mf = path.join(dir, ".mcp.json"), mt = readText(mf);
            if (mt == null) continue;
            src.files.push(mf);
            try { for (const [n, e] of Object.entries(JSON.parse(mt).mcpServers || {})) add(fromJsonEntry(n, e), mf); } catch (_) {}
          }
        } else if (id === "chatgpt") {
          const t = parseToml(text);
          for (const [n, e] of Object.entries(t.mcp_servers || {})) add(fromCodexEntry(n, e), f);
        } else {
          const t = parseToml(text);
          for (const e of Array.isArray(t.mcp_servers) ? t.mcp_servers : []) add(fromVibeEntry(e), f);
        }
      } catch (_) { src.error = "Fichier illisible : " + f; }
    }
    // the same server seen twice (user scope and a project) is shown once
    const seen = new Set();
    src.servers = src.servers.filter((s) => { const k = JSON.stringify([s.name, s.command, s.args, s.url]); if (seen.has(k)) return false; seen.add(k); return true; });
    out.push(src);
  }
  return out;
}

module.exports = { scan, locations, parseToml, fromJsonEntry, fromCodexEntry, fromVibeEntry, SOURCES };
