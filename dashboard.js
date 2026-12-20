import {
  CATEGORIES, CATEGORY_COLORS, categoryBreakdown, dayKey, focusLabel,
  focusScore, formatDuration, lastNDayKeys, recapSentence, toCSV, topPages,
} from "./core.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

let selectedKey = dayKey(new Date());
let store = { days: {}, settings: { recapTime: "21:00", recapEnabled: true }, overrides: {} };

function totalHTML(seconds) {
  const s = Math.round(seconds || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}<small>h</small> ${m}<small>m</small>`;
  if (m) return `${m}<small>m</small>`;
  return `${s}<small>s</small>`;
}

function donutSVG(cats) {
  const r = 68, c = 2 * Math.PI * r;
  if (!cats.length) {
    return `<circle cx="84" cy="84" r="${r}" fill="none" stroke="var(--track)" stroke-width="22"/>
      <text x="84" y="90" text-anchor="middle" font-size="13" fill="var(--text-2)" font-weight="600">No data</text>`;
  }
  let offset = 0;
  const arcs = cats.map((cat) => {
    const len = (cat.pct / 100) * c;
    const seg = `<circle cx="84" cy="84" r="${r}" fill="none" stroke="${cat.color}" stroke-width="22"
      stroke-dasharray="${Math.max(len - 2, 0.5)} ${c - len + 2}" stroke-dashoffset="${-offset}"
      transform="rotate(-90 84 84)"/>`;
    offset += len;
    return seg;
  }).join("");
  const top = cats[0];
  return `${arcs}
    <text x="84" y="82" text-anchor="middle" font-size="21" font-weight="700" fill="var(--text)" letter-spacing="-0.5">${Math.round(top.pct)}%</text>
    <text x="84" y="102" text-anchor="middle" font-size="11.5" fill="var(--text-2)" font-weight="600">${esc(top.name)}</text>`;
}

function render() {
  const day = store.days[selectedKey];
  const todayKey = dayKey(new Date());
  const d = new Date(selectedKey + "T12:00:00");
  $("dayLabel").textContent =
    (selectedKey === todayKey ? "Today · " : "") +
    d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  $("nextDay").disabled = selectedKey >= todayKey;

  $("recap").textContent = recapSentence(day);
  const score = focusScore(day);
  $("focusScore").textContent = score == null ? "–" : score;
  $("focusLabel").textContent = score == null
    ? "Browse a little and your score appears."
    : `${focusLabel(score)} — productive time counts fully, leisure counts against.`;
  $("totalTime").innerHTML = totalHTML(day?.totalSeconds);
  const domainCount = day ? Object.keys(day.domains || {}).length : 0;
  const visitCount = day
    ? Object.values(day.domains || {}).reduce((n, x) => n + (x.visits || 0), 0)
    : 0;
  $("totalSub").textContent = day
    ? `${domainCount} site${domainCount === 1 ? "" : "s"} · ${visitCount} page visit${visitCount === 1 ? "" : "s"}`
    : "No browsing tracked this day.";

  const cats = categoryBreakdown(day);
  $("donut").innerHTML = donutSVG(cats);
  $("legend").innerHTML = cats.length
    ? cats.map((c) => `
      <div class="cat-row">
        <span class="dot" style="background:${c.color}"></span>
        <span style="font-weight:500">${esc(c.name)}</span>
        <span class="cat-pct">${Math.round(c.pct)}%</span>
        <span class="cat-time">${formatDuration(c.seconds)}</span>
      </div>`).join("")
    : `<p class="empty">Categories appear once Daytrace has tracked some browsing.</p>`;

  const hours = day?.hours || Array(24).fill(0);
  const maxHour = Math.max(...hours, 1);
  $("hours").innerHTML = hours.map((sec, h) => {
    const pct = Math.max((sec / maxHour) * 100, sec > 0 ? 4 : 0);
    const label = h % 3 === 0 ? String(h).padStart(2, "0") : "";
    return `<div class="hour" title="${String(h).padStart(2, "0")}:00 — ${formatDuration(sec)}">
      <div class="hour-bar${sec ? "" : " empty"}" style="height:${pct}%"></div>
      <div class="hour-label">${label}</div>
    </div>`;
  }).join("");

  const pages = topPages(day, 8);
  $("pages").innerHTML = pages.length
    ? pages.map((p) => `
      <div class="page-row">
        <span class="avatar" style="background:${CATEGORY_COLORS[p.category] || "#98989d"}">${esc((p.host[0] || "?").toUpperCase())}</span>
        <span class="page-main">
          <a class="page-title" href="${esc(p.url)}" target="_blank" rel="noreferrer">${esc(p.title)}</a>
          <div class="page-host">${esc(p.host)} · ${esc(p.category)}</div>
        </span>
        <span class="page-time">${formatDuration(p.seconds)}</span>
      </div>`).join("")
    : `<p class="empty">Your most-read pages will appear here.</p>`;

  const weekKeys = lastNDayKeys(7);
  const weekMax = Math.max(...weekKeys.map((k) => store.days[k]?.totalSeconds || 0), 1);
  $("week").innerHTML = weekKeys.map((k) => {
    const sec = store.days[k]?.totalSeconds || 0;
    const wd = new Date(k + "T12:00:00").toLocaleDateString(undefined, { weekday: "narrow" });
    return `<button class="week-day${k === selectedKey ? " selected" : ""}" data-key="${k}"
        aria-label="${k}: ${formatDuration(sec)}">
      <span class="week-time">${sec ? formatDuration(sec) : ""}</span>
      <span class="week-bar" style="height:${Math.max((sec / weekMax) * 100, 2)}%"></span>
      <span class="week-label">${wd}</span>
    </button>`;
  }).join("");
  document.querySelectorAll(".week-day").forEach((el) =>
    el.addEventListener("click", () => { selectedKey = el.dataset.key; render(); }));

  // Settings
  $("recapTime").value = store.settings.recapTime || "21:00";
  $("recapEnabled").checked = store.settings.recapEnabled !== false;
  const overrides = Object.entries(store.overrides || {});
  $("overrideList").innerHTML = overrides.length
    ? overrides.map(([domain, cat]) => `
      <span class="chip"><span class="dot" style="background:${CATEGORY_COLORS[cat]}"></span>
        ${esc(domain)} → ${esc(cat)}
        <button data-domain="${esc(domain)}" aria-label="Remove override for ${esc(domain)}">×</button>
      </span>`).join("")
    : "";
  document.querySelectorAll(".chip button").forEach((btn) =>
    btn.addEventListener("click", async () => {
      delete store.overrides[btn.dataset.domain];
      await chrome.storage.local.set({ overrides: store.overrides });
      render();
    }));
}

function shiftDay(delta) {
  const d = new Date(selectedKey + "T12:00:00");
  d.setDate(d.getDate() + delta);
  const key = dayKey(d);
  if (key > dayKey(new Date())) return;
  selectedKey = key;
  render();
}
$("prevDay").addEventListener("click", () => shiftDay(-1));
$("nextDay").addEventListener("click", () => shiftDay(1));

async function saveSettings() {
  store.settings = {
    recapTime: $("recapTime").value || "21:00",
    recapEnabled: $("recapEnabled").checked,
  };
  await chrome.storage.local.set({ settings: store.settings });
}
$("recapTime").addEventListener("change", saveSettings);
$("recapEnabled").addEventListener("change", saveSettings);

$("overrideCategory").innerHTML = CATEGORIES.map((c) => `<option>${c}</option>`).join("");
$("overrideForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const domain = $("overrideDomain").value.trim().toLowerCase()
    .replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
  if (!domain || !domain.includes(".")) return;
  store.overrides[domain] = $("overrideCategory").value;
  await chrome.storage.local.set({ overrides: store.overrides });
  $("overrideDomain").value = "";
  render();
});

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("exportJson").addEventListener("click", () =>
  download(`daytrace-export-${dayKey(new Date())}.json`,
    JSON.stringify(store.days, null, 2), "application/json"));
$("exportCsv").addEventListener("click", () =>
  download(`daytrace-export-${dayKey(new Date())}.csv`, toCSV(store.days), "text/csv"));

$("clearData").addEventListener("click", async () => {
  if (!confirm("Erase all Daytrace history from this browser? This cannot be undone.")) return;
  store.days = {};
  await chrome.storage.local.set({ days: {} });
  render();
});

(async () => {
  const data = await chrome.storage.local.get(["days", "settings", "overrides"]);
  store = {
    days: data.days || {},
    settings: { recapTime: "21:00", recapEnabled: true, ...(data.settings || {}) },
    overrides: data.overrides || {},
  };
  render();
})();
