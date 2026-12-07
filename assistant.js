// Screen captures sent to the AI: by "Lire l'écran" and by the assistant shortcut of Jarvis.exe.
const chain = require("./chain");

const NO_IMAGE_MODEL = "Aucune IA de ta liste « Conversation et synthèses » ne sait lire les images : ajoute un modèle qui les accepte (Gemini, par exemple) dans les réglages (Intelligence artificielle).";
const PRIVATE_WINDOW = "Cette fenêtre semble privée (gestionnaire de mots de passe ou navigation privée) : Jarvis ne l'envoie pas à l'IA.";

// true, false, or null when unknown (the model is then tried; the service says if it refuses the image).
function acceptsImages(provider, model) {
  const m = String(model || (chain.CHAT_DEFAULTS[provider] || [])[0] || "").toLowerCase();
  switch (provider) {
    case "gemini": return !/gemma-3-1b|embedding|tts|audio/.test(m);
    case "anthropic": return true;
    case "openai": return m ? /^(gpt-4o|gpt-4\.1|gpt-4\.5|gpt-5|o1(?!-mini)|o3|o4|chatgpt-4o)/.test(m) : true;
    case "groq": return /llama-4|vision|scout|maverick/.test(m);
    case "mistral": return m ? !/codestral|devstral|magistral|nemo|tiny|voxtral|ministral-(3b|8b)/.test(m) : true;
    case "ollama":
    case "openrouter":
    case "custom":
      if (!m) return null;
      if (/vision|llava|-vl\b|vl-|pixtral|gemma-?3|gemini|claude|gpt-4o|gpt-4\.1|gpt-5|llama-4|llama3\.2-vision|minicpm-v|moondream|qwen2\.5-vl|qwen3-vl/.test(m)) return true;
      return null;
    default: return null;
  }
}

// The chat list without the models known to refuse images.
function imageChain(items) {
  return (items || []).filter((it) => acceptsImages(it.provider, it.model) !== false);
}

const PRIVATE_APPS = /^(keepass(xc)?|bitwarden|1password|lastpass|dashlane|enpass|nordpass|roboform|keeper(password)?|protonpass|proton pass)$/i;
const PRIVATE_TITLES = /inprivate|incognito|navigation privée|private browsing|fenêtre privée|keepass|bitwarden|1password/i;
function privateWindow(title, app) {
  return PRIVATE_APPS.test(String(app || "").trim()) || PRIVATE_TITLES.test(String(title || ""));
}

// The launcher's answer, checked: { image, title, app } or { error }.
function shotFrom(b) {
  b = b || {};
  if (b.error || !b.image) return { error: String(b.error || "La capture d'écran a échoué.") };
  if (!/^[A-Za-z0-9+/=]{100,}$/.test(String(b.image))) return { error: "La capture d'écran est illisible." };
  const shot = { image: String(b.image), title: String(b.title || ""), app: String(b.app || "") };
  if (privateWindow(shot.title, shot.app)) return { error: PRIVATE_WINDOW };
  return shot;
}

// The assistant shortcut captures the window as soon as it is held; the question comes after it, once spoken.
// Only the latest capture is kept, in memory, for a minute at most.
function createShotStore({ maxAge = 60000, now = Date.now } = {}) {
  let held = null;
  let waiting = [];
  return {
    put(shot) {
      held = { shot, at: now() };
      const w = waiting;
      waiting = [];
      for (const fn of w) fn();
    },
    drop() { held = null; },
    // Waits up to `wait` ms when the capture is not there yet.
    async take(wait = 4000) {
      const fresh = () => held && now() - held.at <= maxAge;
      if (!fresh()) {
        await new Promise((ok) => {
          const t = setTimeout(() => { waiting = waiting.filter((f) => f !== done); ok(); }, wait);
          const done = () => { clearTimeout(t); ok(); };
          waiting.push(done);
        });
      }
      if (!fresh()) return null;
      const s = held.shot;
      held = null;
      return s;
    },
  };
}

module.exports = { NO_IMAGE_MODEL, PRIVATE_WINDOW, acceptsImages, imageChain, privateWindow, shotFrom, createShotStore };
