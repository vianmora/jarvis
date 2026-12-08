// Notifications outside the page (#217, #222): ntfy on the phone, a system bubble on the computer.
// ntfy: server + topic + optional token, all in MES_CLES.txt (NTFY_SERVER, NTFY_TOPIC, NTFY_TOKEN), sent with one JSON POST.
// Bubble: Jarvis.exe polls takeForLauncher() (installer/Launcher.cs); on macOS and Linux the server runs
// osascript / notify-send itself, never through a shell.
const { execFile } = require("child_process");

const DEFAULT_SERVER = "https://ntfy.sh";
const TOPIC_RE = /^[A-Za-z0-9_-]{1,64}$/;
// on the public ntfy.sh, anyone who knows the topic reads the messages: it must be long and random
const PUBLIC_MIN = 20;

let deps = { readKeys: () => ({}), saveKey: () => {}, removeKey: () => {}, fetch: (...a) => fetch(...a), platform: process.platform, run: execFile };
function init(d) { deps = { ...deps, ...d }; }

function config() {
  const k = deps.readKeys();
  const server = String(k.NTFY_SERVER || DEFAULT_SERVER).replace(/\/+$/, "");
  return { server, topic: k.NTFY_TOPIC || "", token: k.NTFY_TOKEN || "" };
}
const isPublic = (server) => /^https?:\/\/(www\.)?ntfy\.sh$/i.test(server);

// What the page may see: never the token; the topic only in part (it is a secret on ntfy.sh).
function view() {
  const c = config();
  return { configured: !!c.topic, server: c.server, topicHint: c.topic ? c.topic.slice(0, 4) + "…" + c.topic.slice(-3) : "", hasToken: !!c.token, public: isPublic(c.server) };
}

function randomTopic() {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  let s = "jarvis-";
  for (const b of require("crypto").randomBytes(22)) s += abc[b % abc.length];
  return s;
}

// { server?, topic?, token? }: an empty topic or token keeps the saved one; token "-" removes it.
function save(b = {}) {
  const old = config();
  const server = String(b.server || old.server || DEFAULT_SERVER).trim().replace(/\/+$/, "");
  const topic = String(b.topic || "").trim() || old.topic;
  if (!/^https?:\/\/[^\s/?#]+(\/[^\s?#]*)?$/i.test(server) || server.length > 200) return { error: "Adresse du serveur ntfy invalide : elle commence par https://" };
  if (!topic) return { error: "Choisis un topic (ou clique sur « Générer »)." };
  if (!TOPIC_RE.test(topic)) return { error: "Le topic ne peut contenir que des lettres, des chiffres, - et _ (64 au plus)." };
  if (isPublic(server) && topic.length < PUBLIC_MIN) return { error: `Sur ntfy.sh, n'importe qui peut lire un topic qu'il devine : choisis-en un d'au moins ${PUBLIC_MIN} caractères (« Générer » en crée un), ou ton propre serveur.` };
  const token = String(b.token || "").trim();
  if (token && token !== "-" && !/^[\x21-\x7e]{1,200}$/.test(token)) return { error: "Jeton invalide." };
  if (server === DEFAULT_SERVER) deps.removeKey("NTFY_SERVER"); else deps.saveKey(server, "NTFY_SERVER");
  deps.saveKey(topic, "NTFY_TOPIC");
  if (token === "-") deps.removeKey("NTFY_TOKEN");
  else if (token) deps.saveKey(token, "NTFY_TOKEN");
  return { ok: true, ntfy: view() };
}
function clear() {
  for (const k of ["NTFY_SERVER", "NTFY_TOPIC", "NTFY_TOKEN"]) deps.removeKey(k);
  return { ok: true, ntfy: view() };
}

// Sends one message; { ok } or { error } (French). Never throws.
async function send({ title = "Jarvis", message = "", priority = 3, tags = [] } = {}) {
  const c = config();
  if (!c.topic) return { error: "ntfy n'est pas configuré." };
  const headers = { "Content-Type": "application/json" };
  if (c.token) headers.Authorization = "Bearer " + c.token;
  try {
    const res = await deps.fetch(c.server + "/", {
      method: "POST", headers, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({ topic: c.topic, title: String(title).slice(0, 200), message: String(message).slice(0, 3500) || "—", priority, tags }),
    });
    if (res.ok) return { ok: true };
    if (res.status === 401 || res.status === 403) return { error: `Le serveur ntfy refuse l'envoi (${res.status}) : vérifie le jeton.`, status: res.status };
    if (res.status === 429) return { error: "Le serveur ntfy limite les envois (429) : réessaie plus tard.", status: 429 };
    return { error: `Le serveur ntfy répond une erreur ${res.status}.`, status: res.status };
  } catch (e) {
    return { error: e && e.name === "TimeoutError" ? "Le serveur ntfy ne répond pas." : "Impossible de joindre le serveur ntfy." };
  }
}

// ---- system bubble ----
const forLauncher = [];
function bubble(title, text) {
  const t = String(title || "Jarvis").slice(0, 63), m = String(text || "").slice(0, 250);
  if (deps.platform === "win32") {
    forLauncher.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: t, text: m, at: Date.now() });
    while (forLauncher.length > 10) forLauncher.shift();
    return "launcher";
  }
  const cb = () => {};
  try {
    if (deps.platform === "darwin") deps.run("osascript", ["-e", "on run argv", "-e", "display notification (item 2 of argv) with title (item 1 of argv)", "-e", "end run", t, m], { timeout: 5000 }, cb);
    else deps.run("notify-send", ["--app-name=Jarvis", t, m], { timeout: 5000 }, cb);
    return "system";
  } catch (_) { return ""; }
}
// Read once by Jarvis.exe; bubbles older than 10 minutes are dropped.
function takeForLauncher() {
  const out = forLauncher.splice(0).filter((x) => Date.now() - x.at < 10 * 60000);
  return out.map(({ id, title, text }) => ({ id, title, text }));
}

module.exports = { init, config, view, save, clear, send, randomTopic, bubble, takeForLauncher, DEFAULT_SERVER, PUBLIC_MIN };
