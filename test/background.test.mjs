// Integration test: run background.js against a mocked chrome.* API and
// verify tracking, idle pause, and recap notification behavior.
import assert from "node:assert/strict";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const listeners = {};
const on = (name) => ({ addListener: (fn) => { listeners[name] = fn; } });
const local = {}, session = {};
const notifications = [];
let activeTab = { id: 1, windowId: 1, url: "https://github.com/musfikcode/daytrace", title: "Daytrace repo", active: true };

globalThis.chrome = {
  storage: {
    local: {
      get: async (keys) => Object.fromEntries(
        (Array.isArray(keys) ? keys : [keys]).filter((k) => k in local).map((k) => [k, structuredClone(local[k])])),
      set: async (obj) => { for (const [k, v] of Object.entries(obj)) local[k] = structuredClone(v); },
    },
    session: {
      get: async (key) => (key in session ? { [key]: structuredClone(session[key]) } : {}),
      set: async (obj) => { for (const [k, v] of Object.entries(obj)) session[k] = structuredClone(v); },
    },
    onChanged: on("storage.onChanged"),
  },
  tabs: {
    query: async () => [activeTab],
    get: async () => activeTab,
    create: async () => ({}),
    onActivated: on("tabs.onActivated"),
    onUpdated: on("tabs.onUpdated"),
  },
  windows: { WINDOW_ID_NONE: -1, onFocusChanged: on("windows.onFocusChanged") },
  idle: { setDetectionInterval: () => {}, onStateChanged: on("idle.onStateChanged") },
  alarms: {
    create: () => {}, clear: async () => true, onAlarm: on("alarms.onAlarm"),
  },
  notifications: {
    create: (id, opts) => notifications.push({ id, opts }),
    clear: () => {}, onClicked: on("notifications.onClicked"),
  },
  runtime: {
    getURL: (p) => "chrome-extension://test/" + p,
    onInstalled: on("runtime.onInstalled"),
    onStartup: on("runtime.onStartup"),
  },
};

await import("../background.js");
await sleep(50); // let startup IIFE settle (sets current = github tab)

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// 1. Active time accrues and flushes via alarm.
await sleep(1100);
await listeners["alarms.onAlarm"]({ name: "daytrace-flush" });
let day = local.days[todayKey()];
assert.ok(day, "day record created");
assert.ok(day.totalSeconds >= 1 && day.totalSeconds < 3, `accrued ~1s, got ${day.totalSeconds}`);
assert.ok(day.categories.Development >= 1, "categorized as Development");
console.log("  ok - active tab time tracked + categorized");

// 2. Idle/locked pauses accrual.
await listeners["idle.onStateChanged"]("locked");
const banked = local.days[todayKey()].totalSeconds;
await sleep(1100);
await listeners["alarms.onAlarm"]({ name: "daytrace-flush" });
assert.equal(local.days[todayKey()].totalSeconds, banked, "no accrual while locked");
console.log("  ok - idle/locked time is not counted");

// 3. Back to active, tab switch to a social site.
await listeners["idle.onStateChanged"]("active");
activeTab = { id: 2, windowId: 1, url: "https://x.com/home", title: "X", active: true };
await listeners["tabs.onActivated"]({ tabId: 2, windowId: 1 });
await sleep(1100);
await listeners["alarms.onAlarm"]({ name: "daytrace-flush" });
day = local.days[todayKey()];
assert.ok(day.categories.Social >= 1, "x.com counted as Social");
assert.ok(day.domains["github.com"] && day.domains["x.com"], "both domains recorded");
console.log("  ok - tab switch tracked with per-domain records");

// 4. Recap alarm fires a notification with a written summary.
await listeners["alarms.onAlarm"]({ name: "daytrace-recap" });
assert.equal(notifications.length, 1);
assert.equal(notifications[0].opts.title, "Your day, traced");
assert.ok(notifications[0].opts.message.length > 10);
console.log("  ok - end-of-day recap notification:", JSON.stringify(notifications[0].opts.message));

console.log("\nAll background integration tests passed.");
