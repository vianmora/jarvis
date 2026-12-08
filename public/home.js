// Home page (#236): the small house button of the top bar opens one card per tab; a click on a card opens that tab.
// Built here, like the Notes tab, so index.html only carries the button. Icons are copied from the tab buttons.
(function () {
  const CARDS = [
    { tab: "view-notes", view: "notes", name: "Réunions", text: "Enregistre tes réunions et retrouve la transcription et des notes claires." },
    { tab: "view-dialog", view: "dialog", name: "Dialogue", text: "Parle à Jarvis ou écris-lui : il répond, rappelle et agit pour toi." },
    { tab: "view-perso", view: "perso", name: "Notes", text: "Écris ou dicte tes notes personnelles, rangées au même endroit." },
    { tab: "focus-btn", name: "Focus", text: "Découpe une tâche en étapes et reste concentré, minuteur compris." },
  ];
  const sec = document.createElement("section");
  sec.id = "home";
  sec.className = "home";
  sec.hidden = document.documentElement.dataset.view !== "home";
  sec.innerHTML = '<h2>Accueil</h2><p class="home-sub">Choisis un onglet pour commencer.</p><div class="home-grid"></div>';
  const grid = sec.querySelector(".home-grid");
  for (const c of CARDS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "home-card";
    const ic = document.createElement("span");
    ic.className = "home-card-ic";
    const svg = $(c.tab).querySelector("svg");
    if (svg) { const k = svg.cloneNode(true); k.setAttribute("width", 24); k.setAttribute("height", 24); ic.appendChild(k); }
    const name = document.createElement("b");
    name.textContent = c.name;
    const txt = document.createElement("span");
    txt.textContent = c.text;
    b.append(ic, name, txt);
    // Focus is a window, not a view: it opens over the home page as it does over any tab
    b.addEventListener("click", () => (c.view ? window.showView(c.view) : window.openFocus && window.openFocus()));
    grid.appendChild(b);
  }
  $("notes").parentNode.insertBefore(sec, $("notes"));
  $("home-btn").addEventListener("click", () => window.showView("home"));
})();
