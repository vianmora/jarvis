// Clarifying question card (#302), shared by the Dialogue (app.js) and the Assistant (assistant-ui.js):
// the model's question, 2 to 4 answers to click and an "Autre" field. The chosen answer is sent as the next message.
(() => {
  const T = (s) => (window.tr ? window.tr(s) : s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ask: { question, options }; onAnswer(text) is called once, then the card is locked
  function build(ask, onAnswer) {
    const card = el("div", "msg ask-card");
    const q = el("div", "ask-q", ask.question);
    q.dataset.noi18n = "";
    const row = el("div", "ask-options");
    let done = false;
    const answer = (text, btn) => {
      text = String(text || "").trim();
      if (!text || done) return;
      done = true;
      card.classList.add("answered");
      for (const b of card.querySelectorAll("button, input")) b.disabled = true;
      if (btn) btn.classList.add("chosen");
      onAnswer(text);
    };
    for (const o of ask.options || []) {
      const b = el("button", "chip ask-option", o);
      b.type = "button";
      b.dataset.noi18n = "";
      b.addEventListener("click", () => answer(o, b));
      row.append(b);
    }
    const other = el("form", "ask-other");
    const input = el("input");
    input.type = "text";
    input.maxLength = 500;
    input.placeholder = T("Autre réponse…");
    const send = el("button", "btn-ghost small", T("Répondre"));
    send.type = "submit";
    other.append(input, send);
    other.addEventListener("submit", (e) => { e.preventDefault(); answer(input.value, null); });
    card.append(el("div", "ask-head", T("Une question avant de répondre")), q, row, other);
    return card;
  }
  window.AskCard = { build };
})();
