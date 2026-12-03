// Chat and summary providers. Speech-to-text (meetings, dictation) has its own engines in stt.js.

const PROVIDERS = {
  gemini: { name: "Gemini (Google, gratuit)", keyName: "GEMINI_API_KEY" },
  openai: { name: "OpenAI (ChatGPT)", keyName: "OPENAI_API_KEY", base: "https://api.openai.com/v1", kind: "openai", keyHelp: "https://platform.openai.com/api-keys" },
  anthropic: { name: "Claude (Anthropic)", keyName: "ANTHROPIC_API_KEY", base: "https://api.anthropic.com/v1", kind: "anthropic", def: "claude-opus-5-5", keyHelp: "https://platform.claude.com/settings/keys" },
  mistral: { name: "Mistral AI", keyName: "MISTRAL_API_KEY", base: "https://api.mistral.ai/v1", kind: "openai", def: "mistral-large-latest", keyHelp: "https://console.mistral.ai/api-keys" },
  openrouter: { name: "OpenRouter (des centaines de modèles)", keyName: "OPENROUTER_API_KEY", base: "https://openrouter.ai/api/v1", kind: "openai", keyHelp: "https://openrouter.ai/keys" },
  ollama: { name: "Ollama (IA locale, sur ce PC)", keyName: "OLLAMA_API_KEY", base: "http://127.0.0.1:11434/v1", kind: "openai", keyOptional: true },
  custom: { name: "Autre service compatible OpenAI", keyName: "CUSTOM_API_KEY", kind: "openai", needsUrl: true, keyOptional: true },
};

function publicList() {
  return Object.entries(PROVIDERS).map(([id, p]) => ({
    id, name: p.name, needsUrl: !!p.needsUrl, keyOptional: !!p.keyOptional, keyHelp: p.keyHelp || "", defaultUrl: p.base || "",
  }));
}

function baseOf(id, settings) {
  const p = PROVIDERS[id];
  if (!p) return "";
  if (p.needsUrl || (id === "ollama" && settings.baseUrl)) return String(settings.baseUrl || p.base || "").replace(/\/+$/, "");
  return p.base;
}

function headersFor(id, key) {
  const p = PROVIDERS[id];
  if (p.kind === "anthropic") return { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2026-10-21" };
  const h = { "Content-Type": "application/json" };
  if (key) h.Authorization = "Bearer " + key;
  if (id === "openrouter") { h["HTTP-Referer"] = "http://localhost"; h["X-Title"] = "Jarvis"; }
  return h;
}

function friendly(status, msg, name) {
  if (status === 401 || status === 403) return `${name} refuse la clé. Vérifie-la dans les réglages (Intelligence artificielle).`;
  if (status === 429) return `${name} : limite atteinte ou crédit épuisé. Réessaie plus tard.`;
  if (status === 404) return `${name} ne connaît pas ce modèle. Choisis-en un autre sous la barre de texte.`;
  if (status >= 500) return `${name} ne répond pas pour le moment. Réessaie dans un instant.`;
  if (!status) return `Impossible de joindre ${name}. ${msg || ""}`.trim();
  return `${name} : ${msg || "erreur " + status}`;
}

async function listModels(id, settings, key) {
  const p = PROVIDERS[id];
  const base = baseOf(id, settings);
  if (!p || !base) return [];
  const res = await fetch(`${base}/models` + (p.kind === "anthropic" ? "?limit=100" : ""), {
    headers: headersFor(id, key), signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const e = new Error(friendly(res.status, data.error && (data.error.message || data.error), p.name));
    e.status = res.status;
    throw e;
  }
  const data = await res.json();
  let list = (data.data || data.models || []).map((m) => ({ id: m.id || m.name, name: m.display_name || m.name || m.id }));
  if (id === "openai") list = list.filter((m) => /^(gpt|o\d|chatgpt)/.test(m.id) && !/audio|realtime|tts|transcribe|image|search|embedding|instruct/.test(m.id));
  if (id === "mistral") list = list.filter((m) => !/embed|moderation|ocr/.test(m.id));
  return list.filter((m) => m.id).sort((a, b) => (id === "anthropic" ? 0 : a.id.localeCompare(b.id)));
}

async function defaultModel(id, settings, key) {
  const p = PROVIDERS[id];
  if (p.def) return p.def;
  const list = await listModels(id, settings, key).catch(() => []);
  if (id === "openai") {
    const pick = list.find((m) => /^gpt-[\d.]+-mini$/.test(m.id)) || list.find((m) => /^gpt-/.test(m.id));
    if (pick) return pick.id;
  }
  return list.length ? list[0].id : "";
}

async function chat(id, settings, key, model, system, history, { maxTokens = 8192 } = {}) {
  const p = PROVIDERS[id];
  const base = baseOf(id, settings);
  if (!base) return { status: 0, error: "Adresse du service manquante : complète-la dans les réglages." };
  if (!key && !p.keyOptional) return { status: 0, error: `Il me faut ta clé ${p.name} : ajoute-la dans les réglages (Intelligence artificielle).` };
  let res, data;
  try {
    if (p.kind === "anthropic") {
      const body = {
        model,
        max_tokens: Math.min(maxTokens, 16000),
        system,
        messages: history.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.image ? [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: m.image } }, { type: "text", text: m.text }] : m.text,
        })),
      };
      const headers = headersFor(id, key);
      // Recent Claude models may refuse a request on safety grounds; this beta retries it server-side.
      if (/^claude-(opus-5|sonnet-5-5|fable)/.test(model)) {
        headers["anthropic-beta"] = "server-side-fallback-2026-07-01";
        body.fallbacks = "default";
      }
      res = await fetch(`${base}/messages`, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
      data = await res.json().catch(() => ({}));
      if (res.status !== 200) return { status: res.status, error: friendly(res.status, data.error && data.error.message, p.name) };
      if (data.stop_reason === "refusal") return { status: 200, error: "Claude a refusé de répondre à cette demande." };
      const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("").trim();
      return { status: 200, text };
    }
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: headersFor(id, key),
      signal: AbortSignal.timeout(120000),
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, ...history.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.image ? [{ type: "text", text: m.text }, { type: "image_url", image_url: { url: "data:image/jpeg;base64," + m.image } }] : m.text,
        }))],
        max_tokens: maxTokens,
      }),
    });
    data = await res.json().catch(() => ({}));
    if (res.status !== 200) return { status: res.status, error: friendly(res.status, data.error && (data.error.message || data.error), p.name) };
    const c = data.choices && data.choices[0] && data.choices[0].message;
    const text = String((c && c.content) || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    return { status: 200, text };
  } catch (e) {
    return { status: 0, error: friendly(0, e.name === "TimeoutError" ? "(délai dépassé)" : e.message, p.name) };
  }
}

module.exports = { PROVIDERS, publicList, listModels, defaultModel, chat, baseOf };
