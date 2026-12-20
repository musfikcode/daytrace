// Daytrace service worker — tracks active-tab time, pauses on idle/lock,
// fires the end-of-day recap notification. Fully local; no network calls.
import { addSegment, categorize, dayKey, recapSentence } from "./core.js";

const FLUSH_ALARM = "daytrace-flush";
const RECAP_ALARM = "daytrace-recap";
const IDLE_SECONDS = 60;

// In-memory current session; mirrored to storage.session so a service-worker
// restart does not lose the start timestamp.
let current = null; // {tabId, windowId, url, title, since}
let idleState = "active";
let focusedWindowId = null;

async function loadState() {
  const data = await chrome.storage.local.get(["days", "settings", "overrides"]);
  return {
    days: data.days || {},
    settings: { recapTime: "21:00", recapEnabled: true, ...(data.settings || {}) },
    overrides: data.overrides || {},
  };
}

async function flush(now = Date.now()) {
  if (!current || idleState !== "active") return;
  const start = current.since;
  if (now <= start) return;
  const { days, overrides } = await loadState();
  const category = categorize(current.url, current.title, overrides);
  addSegment(days, start, now, {
    url: current.url,
    title: current.title,
    category,
    countVisit: current.countVisit === true,
  });
  current.countVisit = false;
  current.since = now;
  await chrome.storage.local.set({ days });
  await chrome.storage.session.set({ current });
}

async function setCurrent(tab, { countVisit = false } = {}) {
  await flush();
  if (!tab || !tab.url || !/^https?:/.test(tab.url)) {
    current = null;
  } else {
    current = {
      tabId: tab.id,
      windowId: tab.windowId,
      url: tab.url,
      title: tab.title || "",
      since: Date.now(),
      countVisit,
    };
  }
  await chrome.storage.session.set({ current });
}

async function refreshActiveTab(countVisit = false) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (tab) focusedWindowId = tab.windowId;
    await setCurrent(tab || null, { countVisit });
  } catch {
    /* window closed etc. — next event will resync */
  }
}

chrome.tabs.onActivated.addListener(async ({ tabId, windowId }) => {
  focusedWindowId = windowId;
  try {
    const tab = await chrome.tabs.get(tabId);
    await setCurrent(tab);
  } catch { /* tab gone */ }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (!tab.active) return;
  if (changeInfo.url || changeInfo.title) {
    const isNewPage = Boolean(changeInfo.url && current && changeInfo.url !== current.url);
    await setCurrent(tab, { countVisit: isNewPage || !current });
  }
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    await flush();
    current = null;
    await chrome.storage.session.set({ current });
    return;
  }
  focusedWindowId = windowId;
  await refreshActiveTab();
});

chrome.idle.setDetectionInterval(IDLE_SECONDS);
chrome.idle.onStateChanged.addListener(async (state) => {
  if (state !== "active") {
    await flush(); // bank time up to the moment of going idle/locked
    idleState = state;
    if (current) current.since = Date.now();
  } else {
    idleState = "active";
    if (current) current.since = Date.now();
    else await refreshActiveTab();
  }
});

// Periodic flush so long sessions are banked even without tab switches,
// and so the popup numbers stay fresh.
chrome.alarms.create(FLUSH_ALARM, { periodInMinutes: 0.5 });

async function scheduleRecap() {
  const { settings } = await loadState();
  await chrome.alarms.clear(RECAP_ALARM);
  if (!settings.recapEnabled) return;
  const [h, m] = (settings.recapTime || "21:00").split(":").map(Number);
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 21, m || 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  chrome.alarms.create(RECAP_ALARM, { when: next.getTime() });
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === FLUSH_ALARM) {
    await flush();
  } else if (alarm.name === RECAP_ALARM) {
    await flush();
    const { days } = await loadState();
    const today = days[dayKey(new Date())];
    chrome.notifications.create("daytrace-recap", {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "Your day, traced",
      message: recapSentence(today),
      priority: 1,
    });
    await scheduleRecap();
  }
});

chrome.notifications.onClicked.addListener((id) => {
  if (id === "daytrace-recap") {
    chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
    chrome.notifications.clear(id);
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.settings) scheduleRecap();
});

chrome.runtime.onInstalled.addListener(async () => {
  await scheduleRecap();
  await refreshActiveTab(true);
});

chrome.runtime.onStartup.addListener(async () => {
  await scheduleRecap();
  await refreshActiveTab(true);
});

// Restore session after a service-worker restart, then resync to reality.
(async () => {
  const { current: saved } = await chrome.storage.session.get("current");
  if (saved) {
    current = saved;
    await flush(); // bank whatever accrued before the restart
  }
  await scheduleRecap();
  await refreshActiveTab();
})();
