// Local file tools for local-tools.js: list, search, read a small text file, rename, move, create a folder, undo.
// Only inside the folders the user ticked (fileFolders in actions.json). Never a deletion nor an overwrite:
// "delete" moves to "_A trier" in the same allowed folder, and an existing name gets a " (2)" suffix.
// Every path is checked lexically and through realpath; symbolic links, hidden files, system folders,
// network paths, MES_CLES.txt and Jarvis's own data folder are refused.
const fs = require("fs");
const path = require("path");
const os = require("os");

let DATA_DIR = "", JOURNAL = "";
let log = () => {};

const IS_WIN = process.platform === "win32";
const MAX_OPS = 200;
const MAX_LIST = 200;
const MAX_RESULTS = 100;
const MAX_VISITS = 5000;
const MAX_DEPTH = 6;
const MAX_READ = 20000;
const TRASH = "_A trier";
const TEXT_EXT = [".txt", ".md", ".markdown", ".csv", ".tsv", ".json", ".log", ".xml", ".html", ".htm", ".yaml", ".yml", ".srt", ".vtt", ".rtf", ".ini", ".ics", ".vcf"];
// Names the file tools never touch, wherever they are.
const BLOCKED_NAME = /^(mes_cles.*|desktop\.ini|thumbs\.db|\$recycle\.bin|system volume information|icon\r?)$/i;

function init(o) {
  DATA_DIR = o.dataDir || "";
  JOURNAL = path.join(DATA_DIR, "fichiers-annulation.json");
  if (o.log) log = o.log;
}

const clip = (s, n) => String(s == null ? "" : s).trim().slice(0, n);
const lower = (p) => (IS_WIN || process.platform === "darwin" ? p.toLowerCase() : p);
function inside(child, parent) {
  if (!child || !parent) return false;
  const rel = path.relative(lower(path.resolve(parent)), lower(path.resolve(child)));
  return rel === "" || (!!rel && !rel.startsWith("..") && !path.isAbsolute(rel));
}
function real(p) { try { return fs.realpathSync.native(p); } catch (_) { return null; } }
const segs = (rel) => rel.split(/[\\/]+/).filter(Boolean);
function norm(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.*]+/g, " ").trim(); }

// ---- folders ----
// Known folders per system, offered (never ticked by default) in Settings > Computer control.
function knownFolders(home = os.homedir(), platform = process.platform, env = process.env) {
  const j = (...p) => path.join(home, ...p);
  const out = [];
  const add = (id, p) => { if (p && !out.some((x) => x.path.toLowerCase() === p.toLowerCase())) out.push({ id, path: p }); };
  let xdg = {};
  if (platform === "linux") {
    try {
      const txt = fs.readFileSync(env.XDG_CONFIG_HOME ? path.join(env.XDG_CONFIG_HOME, "user-dirs.dirs") : j(".config", "user-dirs.dirs"), "utf8");
      for (const m of txt.matchAll(/^XDG_(DOWNLOAD|DESKTOP|PICTURES|DOCUMENTS)_DIR="([^"]+)"/gm)) xdg[m[1]] = m[2].replace(/^\$HOME/, home);
    } catch (_) {}
  }
  const one = env.OneDrive && platform === "win32" ? env.OneDrive : "";
  const pictures = [xdg.PICTURES || j("Pictures"), one && path.join(one, "Pictures"), platform === "linux" && j("Images")].filter(Boolean);
  add("downloads", xdg.DOWNLOAD || j("Downloads"));
  if (platform === "linux") add("downloads", j("Téléchargements"));
  for (const d of [xdg.DESKTOP || j("Desktop"), one && path.join(one, "Desktop"), platform === "linux" && j("Bureau")]) add("desktop", d);
  for (const p of pictures) { add("screenshots", path.join(p, "Screenshots")); add("screenshots", path.join(p, "Captures d'écran")); add("screenshots", path.join(p, "Captures")); }
  for (const p of pictures) add("pictures", p);
  for (const d of [xdg.DOCUMENTS || j("Documents"), one && path.join(one, "Documents")]) add("documents", d);
  return out.filter((x) => { try { return fs.statSync(x.path).isDirectory() && !rootProblem(x.path); } catch (_) { return false; } });
}

// System folders: refused as an allowed folder, and anything inside them. The temp folder stays usable (tests).
function systemDirs() {
  const h = os.homedir(), e = process.env;
  let list;
  if (IS_WIN) list = [e.SystemRoot || "C:\\Windows", e.ProgramFiles, e["ProgramFiles(x86)"], e.ProgramData, e.LOCALAPPDATA, e.APPDATA, path.join(h, "AppData")];
  else if (process.platform === "darwin") list = ["/System", "/Library", "/Applications", "/usr", "/bin", "/sbin", "/etc", "/private", "/var", "/opt", "/cores", path.join(h, "Library")];
  else list = ["/etc", "/usr", "/bin", "/sbin", "/lib", "/lib32", "/lib64", "/var", "/boot", "/proc", "/sys", "/dev", "/run", "/opt", "/root", "/snap", "/srv"];
  return list.filter(Boolean);
}
const tmpReal = () => real(os.tmpdir()) || os.tmpdir();
function isSystem(p) {
  const r = real(p) || p;
  if (inside(r, tmpReal()) || inside(p, os.tmpdir())) return false;
  return systemDirs().some((d) => { const dr = real(d) || d; return inside(p, d) || inside(r, dr) || inside(d, p) || inside(dr, r); });
}
function inData(p) {
  if (!DATA_DIR) return false;
  const d = real(DATA_DIR) || path.resolve(DATA_DIR), r = real(p) || p;
  return inside(p, DATA_DIR) || inside(r, d);
}
const unsafeInput = (p) => !p || /[\0-\x1f]/.test(p) || /^\\\\|^\/\//.test(p) || /^[a-z]:[^\\/]/i.test(p) || (IS_WIN && /:/.test(p.slice(2)));
// Why a folder cannot be an allowed root, or "".
function rootProblem(p) {
  if (unsafeInput(p) || !path.isAbsolute(p)) return "chemin";
  const r = path.resolve(p);
  if (r === path.parse(r).root) return "racine";
  // the home folder itself, or a folder above it (C:\Users, /home)
  if (inside(os.homedir(), r) || (real(r) && real(os.homedir()) && inside(real(os.homedir()), real(r)))) return "accueil";
  if (segs(r).some((s) => s.startsWith(".") || BLOCKED_NAME.test(s))) return "cache";
  if (isSystem(r)) return "systeme";
  if (inData(r) || (DATA_DIR && (inside(DATA_DIR, r) || inside(real(DATA_DIR) || DATA_DIR, real(r) || r)))) return "jarvis";
  return "";
}
const ROOT_ERR = {
  chemin: "Chemin refusé : donne un dossier complet de cet ordinateur (pas d'adresse réseau).",
  racine: "Un disque entier ne peut pas être autorisé : choisis un dossier.",
  accueil: "Ton dossier personnel entier ne peut pas être autorisé : choisis un dossier dedans (Téléchargements, Documents…).",
  cache: "Les dossiers cachés ne peuvent pas être autorisés.",
  systeme: "Les dossiers du système ne peuvent pas être autorisés.",
  jarvis: "Le dossier de données de Jarvis ne peut pas être autorisé.",
  absent: "Ce dossier n'existe pas.",
};
// Cleans the list saved in actions.json. Returns { roots, error } (error: why the last refused one was refused).
function cleanRoots(list) {
  const roots = [];
  let error = "";
  for (const f of Array.isArray(list) ? list : []) {
    const p = clip(f, 400).replace(/^["']|["']$/g, "");
    if (!p) continue;
    let why = rootProblem(p);
    if (!why) { try { if (!fs.statSync(p).isDirectory()) why = "absent"; } catch (_) { why = "absent"; } }
    if (why) { error = ROOT_ERR[why]; continue; }
    const r = path.resolve(p);
    if (!roots.some((x) => lower(x) === lower(r))) roots.push(r);
  }
  return { roots: roots.slice(0, 20), error };
}
// Roots usable right now: still present and still acceptable.
const liveRoots = (roots) => roots.filter((r) => !rootProblem(r) && real(r));

// ---- path checks ----
const ALIAS = { telechargements: "downloads", downloads: "downloads", bureau: "desktop", desktop: "desktop", images: "pictures", pictures: "pictures", photos: "pictures",
  captures: "screenshots", "captures d ecran": "screenshots", screenshots: "screenshots", documents: "documents", docs: "documents" };
// Turns what the model wrote into a checked path. opts: { base, blocked(p) → message or "" }.
// Returns { path, root } or { error }.
function check(input, roots, opts = {}) {
  roots = liveRoots(roots);
  if (!roots.length) return { error: "Aucun dossier de fichiers autorisé : coche-en dans Réglages > Contrôle de l'ordinateur." };
  let p = clip(input, 500).replace(/^["']|["']$/g, "");
  if (!p && opts.base) p = opts.base;
  if (!p) return { error: "Il manque le fichier ou le dossier." };
  if (unsafeInput(p)) return { error: "Chemin refusé (adresse réseau ou caractères interdits)." };
  if (p === "~" || p.startsWith("~/") || p.startsWith("~\\")) p = path.join(os.homedir(), p.slice(1));
  let abs;
  if (path.isAbsolute(p)) abs = path.resolve(p);
  else {
    const [first, ...rest] = segs(p);
    const known = knownFolders();
    const byName = roots.find((r) => norm(path.basename(r)) === norm(first)) ||
      roots.find((r) => known.some((k) => k.id === ALIAS[norm(first)] && lower(k.path) === lower(r)));
    if (byName) abs = path.resolve(byName, ...rest);
    else if (opts.base) abs = path.resolve(opts.base, p);
    else abs = path.resolve(roots.find((r) => fs.existsSync(path.resolve(r, p))) || roots[0], p);
  }
  const root = roots.filter((r) => inside(abs, r)).sort((a, b) => b.length - a.length)[0];
  if (!root) return { error: "« " + clip(input, 80) + " » n'est pas dans tes dossiers de fichiers autorisés." };
  const parts = segs(path.relative(root, abs));
  if (parts.some((s) => s === ".." || s.startsWith(".") || BLOCKED_NAME.test(s))) return { error: "Fichier caché ou protégé : Jarvis n'y touche pas." };
  // No symbolic link (nor Windows junction) anywhere below the root, then realpath must agree.
  let cur = root;
  for (const s of parts) {
    cur = path.join(cur, s);
    let st;
    try { st = fs.lstatSync(cur); } catch (_) { break; }
    if (st.isSymbolicLink()) return { error: "Lien symbolique refusé : Jarvis ne suit pas les raccourcis de dossiers." };
  }
  let probe = abs;
  while (!fs.existsSync(probe) && probe !== path.dirname(probe)) probe = path.dirname(probe);
  const rp = real(probe), rr = real(root);
  if (!rp || !rr || !inside(rp, rr)) return { error: "« " + clip(input, 80) + " » sort de tes dossiers de fichiers autorisés." };
  if (inData(abs) || isSystem(abs)) return { error: "Dossier protégé : Jarvis n'y touche pas." };
  const why = opts.blocked && opts.blocked(abs);
  if (why) return { error: why };
  return { path: abs, root };
}
const label = (p, root) => { const rel = path.relative(root, p); return path.basename(root) + (rel ? "/" + rel.split(path.sep).join("/") : ""); };

// ---- reading ----
const sizeText = (n) => n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " Mo" : n >= 1024 ? Math.round(n / 1024) + " Ko" : n + " o";
const day = (d) => d.toISOString().slice(0, 16).replace("T", " ");
const typeOf = (name, dir) => dir ? "dossier" : (path.extname(name).slice(1).toLowerCase() || "fichier");
// Entries of a folder that the tools may show: no hidden or protected name, no link.
function entries(dir) {
  let names = [];
  try { names = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return []; }
  const out = [];
  for (const d of names) {
    if (d.name.startsWith(".") || BLOCKED_NAME.test(d.name) || d.isSymbolicLink()) continue;
    const full = path.join(dir, d.name);
    let st;
    try { st = fs.lstatSync(full); } catch (_) { continue; }
    if (st.isSymbolicLink() || !(st.isFile() || st.isDirectory())) continue;
    out.push({ name: d.name, path: full, dir: st.isDirectory(), size: st.isFile() ? st.size : 0, mtime: st.mtime });
  }
  return out;
}
function list(input, roots, opts = {}) {
  const c = check(input, roots, opts);
  if (c.error) return c;
  let st;
  try { st = fs.statSync(c.path); } catch (_) { return { error: "Introuvable : " + label(c.path, c.root) }; }
  if (!st.isDirectory()) return { error: "Ce n'est pas un dossier : " + label(c.path, c.root) };
  const all = entries(c.path).filter((e) => !(opts.blocked && opts.blocked(e.path)));
  all.sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, "fr"));
  const shown = all.slice(0, MAX_LIST);
  const lines = shown.map((e) => e.dir ? `[dossier] ${e.name} — ${day(e.mtime)}` : `${e.name} — ${sizeText(e.size)} — ${day(e.mtime)} — ${typeOf(e.name)}`);
  if (all.length > shown.length) lines.push(`… et ${all.length - shown.length} autres`);
  return { ok: true, title: "Dossier " + c.path, count: all.length, entries: shown.map((e) => ({ name: e.name, dir: e.dir, size: e.size, date: e.mtime.toISOString() })),
    text: `${all.length} élément(s) dans ${c.path} :\n` + (lines.join("\n") || "(vide)") };
}
// "depuis": a number of days or a date (AAAA-MM-JJ, JJ/MM/AAAA).
function since(v) {
  const s = clip(v, 20);
  if (!s) return 0;
  if (/^\d{1,4}$/.test(s)) return Date.now() - Number(s) * 86400000;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]).getTime();
  return NaN;
}
function search(args, roots, opts = {}) {
  const a = args || {};
  const name = norm(a.nom || a.name || a.q || "");
  const exts = String(a.extension || a.ext || "").toLowerCase().split(/[\s,;]+/).map((e) => e.replace(/^\*?\.?/, "")).filter(Boolean).slice(0, 10);
  const from = since(a.depuis || a.since || "");
  if (Number.isNaN(from)) return { error: "Date non comprise : donne un nombre de jours ou une date AAAA-MM-JJ." };
  if (!name && !exts.length && !from) return { error: "Dis ce qu'il faut chercher : un morceau du nom, une extension ou une date." };
  let starts;
  const where = clip(a.dossier || a.folder || "", 500);
  if (where) { const c = check(where, roots, opts); if (c.error) return c; starts = [c]; }
  else starts = liveRoots(roots).map((r) => ({ path: r, root: r }));
  if (!starts.length) return { error: "Aucun dossier de fichiers autorisé : coche-en dans Réglages > Contrôle de l'ordinateur." };
  const re = name.includes("*") ? new RegExp("^" + name.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$") : null;
  const found = [];
  let visits = 0, cut = false;
  const walk = (dir, root, depth) => {
    for (const e of entries(dir)) {
      if (++visits > MAX_VISITS) { cut = true; return; }
      if (opts.blocked && opts.blocked(e.path)) continue;
      const n = norm(e.name);
      const okName = !name || (re ? re.test(n) : n.includes(name));
      const okExt = !exts.length || (!e.dir && exts.includes(path.extname(e.name).slice(1).toLowerCase()));
      const okDate = !from || e.mtime.getTime() >= from;
      if (okName && okExt && okDate) found.push({ ...e, root });
      if (e.dir && depth < MAX_DEPTH && !inData(e.path)) walk(e.path, root, depth + 1);
      if (cut) return;
    }
  };
  for (const s of starts) { let st; try { st = fs.statSync(s.path); } catch (_) { continue; } if (st.isDirectory()) walk(s.path, s.root, 1); }
  found.sort((x, y) => y.mtime - x.mtime);
  const shown = found.slice(0, MAX_RESULTS);
  const lines = shown.map((e) => `${e.path}${e.dir ? " [dossier]" : " — " + sizeText(e.size)} — ${day(e.mtime)}`);
  if (found.length > shown.length) lines.push(`… et ${found.length - shown.length} autres`);
  if (cut) lines.push("(recherche arrêtée après " + MAX_VISITS + " éléments : précise le dossier)");
  return { ok: true, title: "Recherche de fichiers", count: found.length, text: `${found.length} résultat(s) :\n` + (lines.join("\n") || "(aucun)") };
}
function readSmall(input, roots, opts = {}) {
  const c = check(input, roots, opts);
  if (c.error) return c;
  let st;
  try { st = fs.statSync(c.path); } catch (_) { return { error: "Introuvable : " + label(c.path, c.root) }; }
  if (!st.isFile()) return { error: "Ce n'est pas un fichier : " + label(c.path, c.root) };
  if (!TEXT_EXT.includes(path.extname(c.path).toLowerCase())) return { error: "Jarvis ne lit que les petits fichiers texte (txt, md, csv, json…)." };
  const buf = Buffer.alloc(Math.min(st.size, MAX_READ));
  const fd = fs.openSync(c.path, "r");
  try { fs.readSync(fd, buf, 0, buf.length, 0); } finally { fs.closeSync(fd); }
  if (buf.includes(0)) return { error: "Ce fichier n'est pas du texte." };
  const text = buf.toString("utf8").replace(/\uFFFD+$/, "");
  return { ok: true, title: "Fichier " + c.path, text: text + (st.size > MAX_READ ? `\n… (début seulement : ${sizeText(MAX_READ)} sur ${sizeText(st.size)})` : "") };
}

// ---- writing: plan ----
function safeName(name) {
  let n = String(name || "").normalize("NFC").replace(/[\0-\x1f<>:"/\\|?*]+/g, " ").replace(/\s+/g, " ").trim().replace(/^[.\s]+|[.\s]+$/g, "");
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)) n = "_" + n;
  if (n.length > 150) { const e = path.extname(n).slice(0, 12); n = n.slice(0, 150 - e.length) + e; }
  return BLOCKED_NAME.test(n) ? "" : n;
}
const KIND = { renommer: "rename", rename: "rename", deplacer: "move", move: "move", ranger: "move", "creer dossier": "mkdir", creer: "mkdir", mkdir: "mkdir", dossier: "mkdir",
  "a trier": "trash", supprimer: "trash", corbeille: "trash", ecarter: "trash", delete: "trash", trash: "trash" };
function sameFile(a, b) { try { const x = fs.statSync(a), y = fs.statSync(b); return x.ino === y.ino && x.dev === y.dev && x.ino !== 0; } catch (_) { return false; } }
// Validates the whole list against the disk and against itself (earlier steps of the same plan).
// args: { dossier?, operations: [{ action, de, vers, nom, chemin }] } or one operation at the top level.
// Returns { ops: [{ kind: "move"|"mkdir", from, to, root }], summary, root } or { error }.
function planOps(args, roots, opts = {}) {
  const a = args && typeof args === "object" ? args : {};
  let raw = Array.isArray(a.operations) ? a.operations : Array.isArray(a.ops) ? a.ops : a.action ? [a] : [];
  if (!raw.length) return { error: "Aucune opération à faire." };
  if (raw.length > MAX_OPS) return { error: "Trop d'opérations d'un coup (" + MAX_OPS + " au plus) : découpe le rangement." };
  let base = "";
  if (a.dossier) { const c = check(a.dossier, roots, opts); if (c.error) return c; base = c.path; }
  const o = { ...opts, base };
  const k = (p) => lower(path.resolve(p));
  const created = new Set(), moved = new Map(), taken = new Set();
  const exists = (p) => taken.has(k(p)) || created.has(k(p)) || (fs.existsSync(p) && !moved.has(k(p)));
  const isDir = (p) => created.has(k(p)) || (!moved.has(k(p)) && (() => { try { return fs.statSync(p).isDirectory(); } catch (_) { return false; } })());
  const unique = (dir, name) => {
    const ext = path.extname(name), stem = name.slice(0, name.length - ext.length);
    let p = path.join(dir, name), i = 2;
    while (exists(p) && i < 1000) p = path.join(dir, `${stem} (${i++})${ext}`);
    return p;
  };
  const ops = [];
  const mkdirChain = (dir, root) => {
    const chain = [];
    for (let d = dir; !exists(d) && inside(d, root) && lower(d) !== lower(root); d = path.dirname(d)) chain.unshift(d);
    for (const d of chain) { ops.push({ kind: "mkdir", from: "", to: d, root }); created.add(k(d)); }
  };
  const source = (v, i) => {
    const c = check(v, roots, o);
    if (c.error) return { error: "Étape " + i + " : " + c.error };
    if (lower(c.path) === lower(c.root)) return { error: "Étape " + i + " : un dossier autorisé lui-même ne se déplace pas." };
    if (!exists(c.path)) return { error: "Étape " + i + " : introuvable : " + label(c.path, c.root) };
    if (taken.has(k(c.path)) || created.has(k(c.path))) return { error: "Étape " + i + " : ce fichier vient d'être déplacé dans ce même plan." };
    for (const m of moved.keys()) if (inside(k(c.path), m)) return { error: "Étape " + i + " : son dossier a déjà été déplacé dans ce même plan." };
    return c;
  };
  for (const [n, op] of raw.entries()) {
    const i = n + 1;
    if (!op || typeof op !== "object") return { error: "Étape " + i + " invalide." };
    const kind = KIND[norm(op.action || op.op || "").replace(/[^a-z]+/g, " ").trim()];
    if (!kind) return { error: "Étape " + i + " : action inconnue (renommer, deplacer, creer-dossier ou a-trier)." };
    if (kind === "mkdir") {
      const c = check(op.chemin || op.dossier || op.vers || op.nom || "", roots, o);
      if (c.error) return { error: "Étape " + i + " : " + c.error };
      if (exists(c.path)) { if (isDir(c.path)) continue; return { error: "Étape " + i + " : un fichier porte déjà ce nom." }; }
      mkdirChain(c.path, c.root);
      continue;
    }
    const src = source(op.de || op.from || op.fichier || op.source || "", i);
    if (src.error) return src;
    let destDir, name = path.basename(src.path), root = src.root;
    if (kind === "rename" || (kind === "move" && (op.nom || op.name) && !(op.vers || op.to))) {
      const wanted = safeName(op.nom || op.name || op.vers);
      if (!wanted) return { error: "Étape " + i + " : nouveau nom vide ou refusé." };
      name = path.extname(wanted) || !path.extname(name) || isDir(src.path) ? wanted : wanted + path.extname(name);
      destDir = path.dirname(src.path);
    } else if (kind === "move") {
      const d = check(op.vers || op.to || op.dossier || "", roots, o);
      if (d.error) return { error: "Étape " + i + " : " + d.error };
      if (exists(d.path) && !isDir(d.path)) return { error: "Étape " + i + " : la destination n'est pas un dossier." };
      destDir = d.path; root = d.root;
      if (op.nom || op.name) { const w = safeName(op.nom || op.name); if (!w) return { error: "Étape " + i + " : nouveau nom vide ou refusé." }; name = path.extname(w) || isDir(src.path) ? w : w + path.extname(name); }
    } else {
      destDir = path.join(src.root, TRASH);
      if (inside(src.path, destDir)) continue;
    }
    if (isDir(src.path) && inside(destDir, src.path)) return { error: "Étape " + i + " : un dossier ne peut pas aller dans lui-même." };
    let to = path.join(destDir, name);
    if (lower(to) === lower(src.path) && to === src.path) continue;
    const caseOnly = lower(to) === lower(src.path) && sameFile(to, src.path);
    if (!caseOnly && exists(to)) to = unique(destDir, name);
    const dc = check(to, roots, o);
    if (dc.error) return { error: "Étape " + i + " : " + dc.error };
    mkdirChain(destDir, root);
    ops.push({ kind: "move", from: src.path, to, root: src.root });
    moved.set(k(src.path), true);
    taken.add(k(to));
  }
  if (!ops.length) return { error: "Rien à changer : tout est déjà en place." };
  const rootsUsed = [...new Set(ops.map((x) => x.root))];
  return { ops, root: rootsUsed.length === 1 ? rootsUsed[0] : "", summary: summarize(ops, "Ranger") };
}
// One line per step, "before → after", in plain paths so the card needs no translation for them.
function summarize(ops, verb) {
  const roots = [...new Set(ops.map((x) => x.root))];
  const lines = [verb + " dans " + roots.map((r) => path.basename(r)).join(", ") + " (" + ops.length + " opération" + (ops.length > 1 ? "s" : "") + ") :"];
  const shown = ops.slice(0, 40);
  for (const [i, x] of shown.entries()) {
    const r = roots.find((y) => inside(x.to, y)) || x.root;
    lines.push((i + 1) + ". " + (x.kind === "mkdir" ? "Nouveau dossier : " + label(x.to, r) : x.kind === "rmdir" ? "Retirer le dossier vide : " + label(x.from, r) : label(x.from, roots.find((y) => inside(x.from, y)) || r) + " → " + label(x.to, r)));
  }
  if (ops.length > shown.length) lines.push("… et " + (ops.length - shown.length) + " autres");
  return lines.join("\n");
}

// ---- writing: apply and undo ----
function readJournal() { try { const j = JSON.parse(fs.readFileSync(JOURNAL, "utf8")); return j && Array.isArray(j.ops) && j.ops.length ? j : null; } catch (_) { return null; } }
function writeJournal(ops) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!ops.length) fs.rmSync(JOURNAL, { force: true });
    else fs.writeFileSync(JOURNAL, JSON.stringify({ at: new Date().toISOString(), ops }, null, 1), "utf8");
  } catch (_) {}
}
function fsError(e) {
  if (e && e.code === "EXDEV") return "Déplacement impossible entre deux disques différents.";
  if (e && (e.code === "EPERM" || e.code === "EACCES" || e.code === "EBUSY")) return "Fichier protégé ou ouvert dans une autre appli.";
  if (e && e.code === "EEXIST") return "Le nom est déjà pris : rien n'a été écrasé.";
  return "L'opération a échoué.";
}
// Runs a plan built by planOps (rebuilt just before, at confirmation). stopped(): the emergency stop.
// The journal keeps every step done, so a partial run can be undone too.
function apply(planned, { stopped = () => false } = {}) {
  const done = [];
  let error = "";
  for (const [i, x] of planned.ops.entries()) {
    if (stopped()) { error = "Arrêt d'urgence."; break; }
    try {
      if (x.kind === "mkdir") {
        if (fs.existsSync(x.to)) { if (!fs.statSync(x.to).isDirectory()) throw Object.assign(new Error("exists"), { code: "EEXIST" }); continue; }
        fs.mkdirSync(x.to);
      } else {
        const st = fs.lstatSync(x.from);
        if (st.isSymbolicLink()) throw new Error("link");
        // Checked right before the rename: on Linux and macOS rename() would replace an existing file.
        if (fs.existsSync(x.to) && !(lower(x.to) === lower(x.from) && sameFile(x.to, x.from))) throw Object.assign(new Error("exists"), { code: "EEXIST" });
        fs.renameSync(x.from, x.to);
      }
      done.push({ kind: x.kind, from: x.from, to: x.to });
      log(x.kind === "mkdir" ? "creer " + x.to : x.from + " → " + x.to, "ok");
    } catch (e) {
      error = "Étape " + (i + 1) + " : " + fsError(e);
      log(x.kind === "mkdir" ? "creer " + x.to : x.from + " → " + x.to, "échec : " + fsError(e));
      break;
    }
  }
  if (done.length) writeJournal(done);
  const n = done.filter((x) => x.kind === "move").length;
  // a partial run keeps its journal: the card offers to undo it
  if (error) return { error, undo: done.length > 0 };
  return { ok: true, undo: true, message: "Rangement fait : " + n + " fichier(s) renommé(s) ou déplacé(s). Tu peux l'annuler." };
}
// The reverse of the last run, checked like a new plan: still inside the allowed folders, never an overwrite.
function planUndo(roots, opts = {}) {
  const j = readJournal();
  if (!j) return { error: "Aucun rangement à annuler." };
  const ops = [];
  for (const x of [...j.ops].reverse()) {
    if (x.kind === "mkdir") {
      const c = check(x.to, roots, opts);
      if (c.error) return { error: c.error };
      ops.push({ kind: "rmdir", from: x.to, to: "", root: c.root });
    } else {
      const a = check(x.to, roots, opts), b = check(x.from, roots, opts);
      if (a.error || b.error) return { error: a.error || b.error };
      ops.push({ kind: "move", from: x.to, to: x.from, root: b.root });
    }
  }
  return { ops, at: j.at, summary: summarize(ops, "Annuler le rangement") };
}
function undo(planned) {
  let back = 0, other = 0;
  for (const x of planned.ops) {
    try {
      if (x.kind === "rmdir") {
        // only a folder Jarvis created and that is empty again
        if (fs.existsSync(x.from) && fs.readdirSync(x.from).length === 0) fs.rmdirSync(x.from);
        continue;
      }
      if (!fs.existsSync(x.from)) { other++; continue; }
      let to = x.to;
      if (fs.existsSync(to)) {
        const ext = path.extname(to), stem = to.slice(0, to.length - ext.length);
        let i = 2;
        while (fs.existsSync(to) && i < 1000) to = `${stem} (${i++})${ext}`;
        other++;
      }
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.renameSync(x.from, to);
      back++;
      log("annuler " + x.from + " → " + to, "ok");
    } catch (e) { other++; log("annuler " + x.from, "échec : " + fsError(e)); }
  }
  writeJournal([]);
  return { ok: true, message: "Rangement annulé : " + back + " fichier(s) remis en place" + (other ? ", " + other + " laissé(s) tel quel ou renommé(s) (nom déjà pris)" : "") + "." };
}
const lastRun = () => { const j = readJournal(); return j ? { at: j.at, count: j.ops.length } : null; };

module.exports = { init, knownFolders, cleanRoots, rootProblem, check, list, search, readSmall, planOps, apply, planUndo, undo, lastRun, TRASH, _test: { inside, safeName, since, isSystem } };
