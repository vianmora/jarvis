// Optional external profile (issue #107): a local .md/.txt file or a web address, added to the AI context.
// Files are re-read when their mtime changes; web pages are cached on disk and the last good copy is kept on failure.
const fs = require("fs");
const os = require("os");
const path = require("path");

const SOURCES = ["text", "file", "url"];
const FILE_EXT = /\.(md|markdown|txt|text)$/i; // the page can only make Jarvis read text files, not any file
const MAX_RAW = 2 * 1024 * 1024; // refuse bigger files and pages before reading them
const PREVIEW_CHARS = 600;

function htmlToText(html) {
  const ents = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|head|svg)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|tr|table|section|article|header|footer|pre|blockquote)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
      if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : " "; }
      return ents[e.toLowerCase()] || " ";
    })
    .replace(/[ \t\f\v ]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{2,}/g, "\n").trim();
}

function createProfileSource({ dataDir, fetch = globalThis.fetch, now = Date.now, maxChars = 20000, ttlMs = 15 * 60 * 1000, timeoutMs = 10000, log = () => {} }) {
  const cacheFile = path.join(dataDir, "profil-source.json");
  let fileCache = null; // { path, mtimeMs, size, result }
  let urlCache = null; // { url, text, readAt, at }
  let inflight = null; // { url, promise }

  const finish = (text) => {
    const t = String(text).replace(/\r\n/g, "\n").trim();
    if (!t) return { ok: false, error: "Le contenu est vide." };
    const truncated = t.length > maxChars;
    const kept = truncated ? t.slice(0, maxChars) : t;
    return { ok: true, text: kept, size: kept.length, truncated, readAt: new Date(now()).toISOString() };
  };

  function readFile(p) {
    let file = String(p || "").trim();
    if (!file) return { ok: false, error: "Aucun chemin de fichier renseigné." };
    if (file.includes("\0")) return { ok: false, error: "Chemin de fichier invalide." };
    if (file === "~" || /^~[\\/]/.test(file)) file = path.join(os.homedir(), file.slice(1));
    if (!FILE_EXT.test(file)) return { ok: false, error: "Le fichier doit être un .md ou un .txt." };
    let st;
    try { st = fs.statSync(file); } catch (_) { return { ok: false, error: "Fichier introuvable." }; }
    if (!st.isFile()) return { ok: false, error: "Ce chemin n'est pas un fichier." };
    if (st.size > MAX_RAW) return { ok: false, error: "Fichier trop volumineux." };
    if (fileCache && fileCache.path === file && fileCache.mtimeMs === st.mtimeMs && fileCache.size === st.size) return fileCache.result;
    let raw;
    try { raw = fs.readFileSync(file, "utf8"); } catch (_) { return { ok: false, error: "Impossible de lire le fichier." }; }
    const result = finish(raw);
    fileCache = { path: file, mtimeMs: st.mtimeMs, size: st.size, result };
    return result;
  }

  function loadDisk(url) {
    if (urlCache && urlCache.url === url) return urlCache;
    try {
      const c = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
      if (c && c.url === url && typeof c.text === "string" && c.text) return (urlCache = { url, text: c.text, readAt: c.readAt, at: +c.at || 0 });
    } catch (_) {}
    return null;
  }

  async function download(url) {
    if (!/^https?:\/\/[^\s]{3,}$/i.test(url)) return { ok: false, error: "Adresse invalide : seules les adresses http et https sont acceptées." };
    let res;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { Accept: "text/markdown, text/plain, text/html;q=0.8, */*;q=0.5" } });
    } catch (e) {
      return { ok: false, error: e && (e.name === "TimeoutError" || e.name === "AbortError") ? "Délai dépassé : l'adresse ne répond pas." : "Adresse injoignable." };
    }
    if (!res.ok) return { ok: false, error: "Erreur HTTP " + res.status };
    const header = (k) => (res.headers && res.headers.get ? res.headers.get(k) : null);
    if (+header("content-length") > MAX_RAW) return { ok: false, error: "Page trop volumineuse." };
    let body;
    try { body = String(await res.text()).slice(0, MAX_RAW); } catch (_) { return { ok: false, error: "Adresse injoignable." }; }
    const type = String(header("content-type") || "");
    const isHtml = /html/i.test(type) || (!/text\/(plain|markdown)/i.test(type) && /^\s*(<!doctype html|<html)/i.test(body));
    return finish(isHtml ? htmlToText(body) : body);
  }

  async function readUrl(url, force) {
    url = String(url || "").trim();
    if (!url) return { ok: false, error: "Aucune adresse renseignée." };
    const cached = loadDisk(url);
    if (cached && !force && now() - cached.at < ttlMs) return { ok: true, text: cached.text, size: cached.text.length, truncated: false, readAt: cached.readAt };
    if (!inflight || inflight.url !== url) {
      const promise = download(url).finally(() => { inflight = null; });
      inflight = { url, promise };
    }
    const r = await inflight.promise;
    if (r.ok) {
      urlCache = { url, text: r.text, readAt: r.readAt, at: now() };
      try { fs.mkdirSync(dataDir, { recursive: true }); fs.writeFileSync(cacheFile, JSON.stringify({ url, text: r.text, readAt: r.readAt, at: urlCache.at }), "utf8"); } catch (e) { log("profile cache: " + e.message); }
      return r;
    }
    // keep the last good copy; retry after the TTL, not on every question
    if (cached) {
      urlCache = { ...cached, at: now() };
      return { ok: true, stale: true, error: r.error, text: cached.text, size: cached.text.length, truncated: false, readAt: cached.readAt };
    }
    return r;
  }

  // st: settings with profileSource / profileFile / profileUrl
  async function read(st, { force = false } = {}) {
    if (st.profileSource === "file") return readFile(st.profileFile);
    if (st.profileSource === "url") return readUrl(st.profileUrl, force);
    return { ok: false, error: "Aucune source externe choisie." };
  }

  // Synchronous for buildSystemPrompt: a file is read now, a web page comes from the cache and is refreshed in the background.
  function promptText(st) {
    if (st.profileSource === "file") { const r = readFile(st.profileFile); return r.ok ? r.text : ""; }
    if (st.profileSource === "url") {
      const url = String(st.profileUrl || "").trim();
      if (!url) return "";
      const c = loadDisk(url);
      if (!c || now() - c.at >= ttlMs) readUrl(url, false).catch(() => {});
      return c ? c.text : "";
    }
    return "";
  }

  const preview = (r) => ({ ok: !!r.ok, error: r.error || "", stale: !!r.stale, size: r.size || 0, truncated: !!r.truncated, readAt: r.readAt || "", preview: r.ok ? r.text.slice(0, PREVIEW_CHARS) : "" });

  return { read, promptText, preview };
}

module.exports = { createProfileSource, htmlToText, SOURCES };
