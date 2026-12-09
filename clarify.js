// Clarifying questions (#302): instead of guessing, the model may ask ONE question with a few answers to click,
// [[QUESTION: la question | choix 1 | choix 2 | choix 3]]. The page shows a card; the answer goes back as the next message.
const OPTIONS_MAX = 4, QUESTION_MAX = 300, OPTION_MAX = 80;
const TAG_RE = /\[\[\s*QUESTION\s*:\s*([\s\S]*?)\]\]/i;

const oneLine = (s, max) => String(s || "").replace(/\s+/g, " ").trim().slice(0, max);

const PROMPT = `\n\nQUESTION DE CLARIFICATION (seulement quand l'utilisateur est devant l'écran) : si la demande est ambiguë ou qu'il te manque une information, et qu'une mauvaise supposition
gâcherait ta réponse (destinataire, ton, longueur, cible, choix entre plusieurs pistes…), ne devine pas : pose UNE question courte et
mets à la fin de ta réponse [[QUESTION: ta question | réponse possible 1 | réponse possible 2 | réponse possible 3]] (2 à 4 réponses
courtes, la plus probable en premier ; l'utilisateur peut aussi écrire autre chose). Écris aussi la question dans ta réponse, en une phrase.
Une seule question à la fois, et seulement quand c'est vraiment utile : si tu peux répondre avec une hypothèse raisonnable, réponds et dis-la.`;

// -> { text, ask: { question, options } | null }; text keeps what the model wrote, or the question when it wrote only the tag.
function parse(raw) {
  const s = String(raw || "");
  const m = s.match(TAG_RE);
  if (!m) return { text: s, ask: null };
  const parts = m[1].split("|").map((p) => oneLine(p, OPTION_MAX * 4));
  const question = oneLine(parts.shift(), QUESTION_MAX);
  const seen = new Set();
  const options = parts.map((p) => oneLine(p, OPTION_MAX)).filter((p) => p && !seen.has(p.toLowerCase()) && seen.add(p.toLowerCase())).slice(0, OPTIONS_MAX);
  const text = s.replace(TAG_RE, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!question) return { text, ask: null };
  return { text: text || question, ask: { question, options } };
}

module.exports = { PROMPT, parse, OPTIONS_MAX };
