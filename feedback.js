// "Un problème, une envie ?" form of the side panel (#180): the server posts the message to a public n8n webhook that sends an e-mail.
// The page never calls the webhook itself. Only what the user typed is sent, plus the Jarvis version and the system name.
const os = require("os");

const WEBHOOK_URL = "https://n8n.opinoi.fr/webhook/dc33a743-7926-4678-9b61-42411e174a14";
const MAX_MESSAGE = 4000;
const MAX_FIELD = 200;
const MAX_PER_HOUR = 5;
const HOUR = 3600 * 1000;
const TIMEOUT_MS = 15000;
const KINDS = { probleme: "Problème", envie: "Envie" };

function clean(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
}

function createFeedback({ version, fetchFn = fetch, now = Date.now, webhook = WEBHOOK_URL } = {}) {
  let sent = []; // timestamps of recent sends, in memory only
  const p = os.platform();
  const system = p === "win32" ? "Windows" : p === "darwin" ? "macOS" : p === "linux" ? "Linux" : p;

  // Returns { status, body }; body is { ok: true } or { error } (a French sentence).
  async function send(input) {
    const b = input && typeof input === "object" ? input : {};
    const kind = KINDS[b.type] ? b.type : "";
    const message = clean(b.message, MAX_MESSAGE + 1);
    const nom = clean(b.nom, MAX_FIELD);
    const email = clean(b.email, MAX_FIELD);
    if (!kind) return { status: 400, body: { error: "Choisis « Problème » ou « Envie »." } };
    if (!message) return { status: 400, body: { error: "Écris ton message avant d'envoyer." } };
    if (message.length > MAX_MESSAGE) return { status: 400, body: { error: `Message trop long (${MAX_MESSAGE} caractères au maximum).` } };
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: 400, body: { error: "Cette adresse e-mail ne semble pas valide." } };
    const t = now();
    sent = sent.filter((x) => t - x < HOUR);
    if (sent.length >= MAX_PER_HOUR) return { status: 429, body: { error: "Tu as déjà envoyé plusieurs messages : réessaie dans une heure." } };
    try {
      const r = await fetchFn(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objet: `Jarvis · ${KINDS[kind]} · v${version} · ${system}`, nom, email, message }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!r.ok) return { status: 502, body: { error: "Le service de messages ne répond pas comme prévu (erreur " + r.status + "). Réessaie plus tard." } };
    } catch (_) {
      return { status: 502, body: { error: "Impossible d'envoyer le message : vérifie ta connexion, puis réessaie." } };
    }
    sent.push(t);
    return { status: 200, body: { ok: true } };
  }

  return { send };
}

module.exports = { createFeedback, WEBHOOK_URL, MAX_MESSAGE, MAX_PER_HOUR };
