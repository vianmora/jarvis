// The model only proposes tool calls ([[OUTIL: …]]); nothing is sent until the user confirms.
const fs = require("fs");
const path = require("path");

let FILE = "", readKeys = () => ({}), saveKey = () => {};

function init(opts) {
  FILE = path.join(opts.dataDir, "outils.json");
  readKeys = opts.readKeys;
  saveKey = opts.saveKey;
}

const KINDS = {
  webhook: { label: "Webhook (n8n, Make, Zapier…)" },
  "brevo-email": { label: "Brevo : envoyer un e-mail", fields: "to (adresse e-mail du destinataire), subject (objet), text (le message, en texte simple)" },
  "brevo-contact": { label: "Brevo : ajouter un contact", fields: "email, firstName (prénom), lastName (nom), listId (numéro de liste, facultatif)" },
};

function read() {
  try {
    const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
    return { tools: Array.isArray(d.tools) ? d.tools : [], brevo: d.brevo || {} };
  } catch (_) { return { tools: [], brevo: {} }; }
}
function write(d) { fs.writeFileSync(FILE, JSON.stringify(d, null, 2), "utf8"); }
const keyName = (id) => "OUTIL_" + id.toUpperCase().replace(/[^A-Z0-9]/g, "_") + "_URL";

function list() {
  const d = read(), keys = readKeys();
  return {
    tools: d.tools.map((t) => ({ id: t.id, name: t.name, description: t.description, kind: t.kind, method: t.method || "POST", ready: t.kind === "webhook" ? !!keys[keyName(t.id)] : !!keys.BREVO_API_KEY })),
    brevo: { hasKey: !!keys.BREVO_API_KEY, senderEmail: d.brevo.senderEmail || "", senderName: d.brevo.senderName || "" },
    kinds: Object.entries(KINDS).map(([id, k]) => ({ id, label: k.label })),
  };
}

function add({ name, description, kind, method, url }) {
  name = String(name || "").trim().slice(0, 60);
  description = String(description || "").trim().slice(0, 600);
  if (!KINDS[kind]) return { error: "Type d'outil inconnu." };
  if (!name) return { error: "Donne un nom à l'outil." };
  if (kind === "webhook") {
    url = String(url || "").trim();
    if (!/^https:\/\/[^\s"'<>]{6,800}$/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)[:/][^\s"'<>]{0,800}$/i.test(url)) return { error: "L'adresse du webhook doit commencer par https://" };
    if (!description) return { error: "Explique en une phrase quand Jarvis doit s'en servir (et quelles informations envoyer)." };
  }
  const d = read();
  const base = name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "outil";
  let id = base, i = 2;
  while (d.tools.some((t) => t.id === id)) id = base + "-" + i++;
  d.tools.push({ id, name, description, kind, method: method === "GET" ? "GET" : "POST" });
  if (kind === "webhook") saveKey(url, keyName(id));
  write(d);
  return { ok: true, id };
}

function remove(id) {
  const d = read();
  const t = d.tools.find((x) => x.id === id);
  if (!t) return { error: "Outil introuvable." };
  d.tools = d.tools.filter((x) => x.id !== id);
  if (t.kind === "webhook") saveKey("", keyName(id));
  write(d);
  return { ok: true };
}

function setBrevo({ key, senderEmail, senderName }) {
  const d = read();
  if (key !== undefined && String(key).trim()) {
    const k = String(key).trim();
    if (!/^xkeysib-[A-Za-z0-9-]{20,}$/.test(k)) return { error: "Une clé API Brevo commence par « xkeysib- » (Brevo → SMTP & API → Clés API)." };
    saveKey(k, "BREVO_API_KEY");
  }
  if (senderEmail !== undefined) {
    const e = String(senderEmail).trim();
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { error: "L'adresse d'expéditeur n'est pas valide." };
    d.brevo.senderEmail = e;
  }
  if (senderName !== undefined) d.brevo.senderName = String(senderName).trim().slice(0, 80);
  write(d);
  return { ok: true };
}

function promptSection() {
  const d = read(), keys = readKeys();
  const usable = d.tools.filter((t) => (t.kind === "webhook" ? keys[keyName(t.id)] : keys.BREVO_API_KEY));
  if (!usable.length) return "";
  let p = `\n\nOUTILS : tu peux PROPOSER une action avec les outils ci-dessous. Pour cela, ajoute tout à la fin de ta réponse
une balise [[OUTIL: identifiant | {"champ": "valeur"}]] (un objet JSON valide sur une ligne). L'utilisateur verra la proposition
et devra cliquer sur « Confirmer » : rien n'est fait avant. Dans ta réponse parlée, dis en une phrase ce que tu proposes et demande
de confirmer à l'écran ; ne dis jamais que c'est déjà fait. Ne lis pas la balise à voix haute. Propose un outil seulement si
l'utilisateur le demande ou si c'est clairement utile ; s'il manque une information indispensable (une adresse e-mail…), demande-la d'abord.
N'invente jamais d'adresse e-mail.\nOutils disponibles :`;
  for (const t of usable) {
    const fields = KINDS[t.kind].fields;
    p += `\n- ${t.id} — ${t.name}${t.description ? " : " + t.description : ""}${fields ? " Champs : " + fields + "." : ""}`;
  }
  return p;
}

function extract(raw) {
  const d = read();
  const proposals = [];
  const text = String(raw || "").replace(/\[\[\s*OUTIL\s*:\s*([a-z0-9-]+)\s*\|?\s*([\s\S]*?)\]\]/gi, (_, id, json) => {
    const t = d.tools.find((x) => x.id === id.toLowerCase());
    if (!t) return "";
    let args = {};
    try { args = JSON.parse(json.trim() || "{}"); } catch (_) { try { args = JSON.parse(json.trim().replace(/[“”]/g, '"')); } catch (__) { args = { texte: json.trim() }; } }
    if (!args || typeof args !== "object" || Array.isArray(args)) args = { valeur: args };
    const clean = {};
    for (const [k, v] of Object.entries(args).slice(0, 20)) clean[String(k).slice(0, 40)] = typeof v === "string" ? v.slice(0, 5000) : v;
    proposals.push({ tool: t.id, name: t.name, kind: t.kind, args: clean });
    return "";
  }).trim();
  return { text, proposals };
}

async function run(id, args) {
  const d = read(), keys = readKeys();
  const t = d.tools.find((x) => x.id === id);
  if (!t) return { error: "Cet outil n'existe plus." };
  args = args && typeof args === "object" && !Array.isArray(args) ? args : {};
  try {
    if (t.kind === "webhook") {
      const url = keys[keyName(t.id)];
      if (!url) return { error: "L'adresse de ce webhook manque : rebranche l'outil dans les réglages." };
      let res;
      if (t.method === "GET") {
        const u = new URL(url);
        for (const [k, v] of Object.entries(args)) u.searchParams.set(k, typeof v === "string" ? v : JSON.stringify(v));
        res = await fetch(u, { signal: AbortSignal.timeout(60000) });
      } else {
        res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...args, source: "jarvis" }), signal: AbortSignal.timeout(60000) });
      }
      const body = (await res.text()).slice(0, 2000);
      if (!res.ok) return { error: `Le webhook a répondu une erreur (${res.status}).` };
      let msg = "";
      try { const j = JSON.parse(body); msg = j.message || j.text || j.result || ""; if (typeof msg !== "string") msg = JSON.stringify(msg); } catch (_) { msg = /^\s*</.test(body) ? "" : body; }
      return { ok: true, message: msg ? String(msg).slice(0, 400) : "C'est fait." };
    }
    const key = keys.BREVO_API_KEY;
    if (!key) return { error: "La clé Brevo manque : ajoute-la dans les réglages (Connecteurs et outils)." };
    const H = { "Content-Type": "application/json", accept: "application/json", "api-key": key };
    if (t.kind === "brevo-email") {
      const to = String(args.to || args.email || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: "Adresse du destinataire invalide." };
      if (!d.brevo.senderEmail) return { error: "Indique l'adresse d'expéditeur Brevo dans les réglages." };
      const text = String(args.text || args.message || "");
      const html = "<div style=\"font-family:sans-serif;line-height:1.5\">" + text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>") + "</div>";
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST", headers: H, signal: AbortSignal.timeout(30000),
        body: JSON.stringify({ sender: { email: d.brevo.senderEmail, name: d.brevo.senderName || undefined }, to: [{ email: to }], subject: String(args.subject || "Message").slice(0, 200), htmlContent: html, textContent: text }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) return { error: "Brevo refuse l'envoi : " + (j.message || res.status) };
      return { ok: true, message: "E-mail envoyé à " + to + "." };
    }
    if (t.kind === "brevo-contact") {
      const email = String(args.email || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Adresse e-mail du contact invalide." };
      const body = { email, updateEnabled: true, attributes: {} };
      if (args.firstName) body.attributes.FIRSTNAME = String(args.firstName);
      if (args.lastName) body.attributes.LASTNAME = String(args.lastName);
      if (args.listId && /^\d+$/.test(String(args.listId))) body.listIds = [Number(args.listId)];
      const post = () => fetch("https://api.brevo.com/v3/contacts", { method: "POST", headers: H, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
      let res = await post();
      let j = await res.json().catch(() => ({}));
      // French Brevo accounts name these attributes PRENOM and NOM.
      if (!res.ok && /attribute/i.test(j.message || "") && Object.keys(body.attributes).length) {
        body.attributes = {};
        if (args.firstName) body.attributes.PRENOM = String(args.firstName);
        if (args.lastName) body.attributes.NOM = String(args.lastName);
        res = await post();
        j = await res.json().catch(() => ({}));
      }
      if (!res.ok) return { error: "Brevo refuse le contact : " + (j.message || res.status) };
      return { ok: true, message: "Contact " + email + " ajouté dans Brevo." };
    }
    return { error: "Type d'outil inconnu." };
  } catch (e) {
    return { error: e.name === "TimeoutError" ? "L'outil met trop de temps à répondre." : "Impossible de joindre l'outil (vérifie ta connexion)." };
  }
}

module.exports = { init, list, add, remove, setBrevo, promptSection, extract, run };
