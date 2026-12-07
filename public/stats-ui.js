// Usage statistics in the side panel. The counters live in statistiques.json on this computer (stats.js) and are never sent anywhere.
{
  const $ = (id) => document.getElementById(id);
  const panel = $("side-panel");
  const num = (n) => Number(n || 0).toLocaleString();

  function show(s) {
    $("stat-words").textContent = num(s.dictation.words);
    $("stat-words-month").textContent = num(s.dictation.wordsMonth);
    $("stat-wpm").textContent = s.dictation.wpm ? num(s.dictation.wpm) : "—";
    $("stat-meetings").textContent = num(s.meetings.count);
    $("stat-meetings-time").textContent = window.fmtMinutes ? window.fmtMinutes(Math.round(s.meetings.seconds / 60)) : Math.round(s.meetings.seconds / 60) + " min";
    $("stat-dialogues").textContent = num(s.dialogues);
    $("stat-since").textContent = num(s.days);
  }

  async function load() {
    try {
      const r = await fetch("/api/stats");
      if (r.ok) show(await r.json());
    } catch (_) {}
  }

  new MutationObserver(() => { if (!panel.hidden) load(); }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
}
