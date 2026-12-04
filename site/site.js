// Language toggle: French by default, English if the browser prefers another language; the choice is kept in localStorage.
(function () {
  var html = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem("jarvis-site-lang"); } catch (e) {}
  var lang = saved || ((navigator.language || "fr").slice(0, 2) === "fr" ? "fr" : "en");
  function apply(l) {
    html.lang = l;
    document.querySelectorAll(".lang").forEach(function (b) {
      b.textContent = l === "fr" ? "English" : "Français";
      b.setAttribute("lang", l === "fr" ? "en" : "fr");
    });
  }
  apply(lang);
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest(".lang")) return;
    lang = html.lang === "fr" ? "en" : "fr";
    try { localStorage.setItem("jarvis-site-lang", lang); } catch (err) {}
    apply(lang);
  });
})();
