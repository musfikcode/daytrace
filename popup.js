import {
  CATEGORY_COLORS, categoryBreakdown, dayKey, focusScore,
  formatDuration, recapSentence, topDomains,
} from "./core.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

function totalHTML(seconds) {
  const s = Math.round(seconds || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}<small>h</small> ${m}<small>m</small>`;
  if (m) return `${m}<small>m</small>`;
  return `${s}<small>s</small>`;
}

async function render() {
  const { days = {} } = await chrome.storage.local.get("days");
  const today = days[dayKey(new Date())];
  $("dateLabel").textContent = new Date().toLocaleDateString(undefined, {
    weekday: "short", day: "numeric", month: "short",
  });
  $("totalTime").innerHTML = totalHTML(today?.totalSeconds);
  $("recap").textContent = recapSentence(today);

  const score = focusScore(today);
  $("ringNum").textContent = score == null ? "–" : score;
  const circumference = 201.06;
  requestAnimationFrame(() => {
    $("ringValue").style.strokeDashoffset =
      String(circumference * (1 - (score || 0) / 100));
  });

  const cats = categoryBreakdown(today);
  $("categories").innerHTML = cats.length
    ? cats.map((c, i) => `
      <div class="cat-row">
        <span class="dot" style="background:${c.color}"></span>
        <span class="cat-name">${esc(c.name)}</span>
        <span class="bar"><span class="bar-fill" style="display:block;width:${Math.max(c.pct, 2)}%;background:${c.color};animation-delay:${i * 60}ms"></span></span>
        <span class="cat-time">${formatDuration(c.seconds)}</span>
      </div>`).join("")
    : `<p class="empty">Nothing tracked yet. Open a few tabs and check back — your day will appear here.</p>`;

  const sites = topDomains(today, 5);
  $("sites").innerHTML = sites.length
    ? sites.map((s) => `
      <div class="site-row">
        <span class="avatar" style="background:${CATEGORY_COLORS[s.category] || "#98989d"}">${esc((s.host[0] || "?").toUpperCase())}</span>
        <span style="min-width:0">
          <span class="site-host">${esc(s.host)}</span><br>
          <span class="site-cat">${esc(s.category)} · ${s.visits} visit${s.visits === 1 ? "" : "s"}</span>
        </span>
        <span class="site-time">${formatDuration(s.seconds)}</span>
      </div>`).join("")
    : `<p class="empty">Your most-used sites will show up here.</p>`;
}

$("openDashboard").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
  window.close();
});

render();
