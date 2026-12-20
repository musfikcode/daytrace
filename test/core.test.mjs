import assert from "node:assert/strict";
import {
  addSegment, categorize, categoryBreakdown, dayKey, emptyDay, focusScore,
  formatDuration, hostnameOf, lastNDayKeys, recapSentence, toCSV,
  topDomains, topPages,
} from "../core.js";

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log("  ok -", name); };

// Categorization
check("github -> Development", () =>
  assert.equal(categorize("https://github.com/musfikcode/x", "repo"), "Development"));
check("subdomain matches parent rule", () =>
  assert.equal(categorize("https://gist.github.com/abc", ""), "Development"));
check("linkedin -> Work", () =>
  assert.equal(categorize("https://www.linkedin.com/jobs/", ""), "Work"));
check("x.com -> Social", () =>
  assert.equal(categorize("https://x.com/home", ""), "Social"));
check("amazon.in -> Shopping", () =>
  assert.equal(categorize("https://www.amazon.in/dp/B1", ""), "Shopping"));
check("youtube tutorial -> Learning", () =>
  assert.equal(categorize("https://youtube.com/watch?v=1", "Next.js Full Course Tutorial"), "Learning"));
check("youtube music video -> Entertainment", () =>
  assert.equal(categorize("https://youtube.com/watch?v=1", "Official Music Video"), "Entertainment"));
check("unknown -> Other", () =>
  assert.equal(categorize("https://some-random-site.example/page", ""), "Other"));
check("override wins", () =>
  assert.equal(categorize("https://youtube.com/watch?v=1", "song", { "youtube.com": "Learning" }), "Learning"));
check("non-http -> Other, hostname null", () => {
  assert.equal(categorize("chrome://extensions", ""), "Other");
  assert.equal(hostnameOf("about:blank"), null);
  assert.equal(hostnameOf("https://www.Example.COM/a"), "example.com");
});

// Duration formatting
check("formatDuration", () => {
  assert.equal(formatDuration(45), "45s");
  assert.equal(formatDuration(90), "1m");
  assert.equal(formatDuration(3600), "1h");
  assert.equal(formatDuration(5400), "1h 30m");
  assert.equal(formatDuration(0), "0s");
});

// Segment accounting + hour split
check("addSegment basic accounting", () => {
  const days = {};
  const start = new Date(2026, 11, 21, 10, 0, 0).getTime();
  addSegment(days, start, start + 30 * 60 * 1000,
    { url: "https://github.com/a", title: "Repo", category: "Development", countVisit: true });
  const day = days["2026-12-21"];
  assert.equal(day.totalSeconds, 1800);
  assert.equal(day.categories.Development, 1800);
  assert.equal(day.hours[10], 1800);
  assert.equal(day.domains["github.com"].visits, 1);
  assert.equal(topDomains(day)[0].host, "github.com");
  assert.equal(topPages(day)[0].title, "Repo");
});

check("addSegment splits across midnight", () => {
  const days = {};
  const start = new Date(2026, 11, 21, 23, 50, 0).getTime();
  addSegment(days, start, start + 20 * 60 * 1000,
    { url: "https://x.com/home", title: "X", category: "Social", countVisit: true });
  assert.equal(days["2026-12-21"].totalSeconds, 600);
  assert.equal(days["2026-12-22"].totalSeconds, 600);
  assert.equal(days["2026-12-21"].hours[23], 600);
  assert.equal(days["2026-12-22"].hours[0], 600);
  // visit counted once, on the first day only
  assert.equal(days["2026-12-21"].domains["x.com"].visits, 1);
  assert.equal(days["2026-12-22"].domains["x.com"].visits, 0);
});

check("addSegment ignores invalid input", () => {
  const days = {};
  addSegment(days, 1000, 500, { url: "https://github.com", category: "Development" });
  addSegment(days, 0, 60000, { url: "chrome://newtab", category: "Other" });
  assert.deepEqual(days, {});
});

// Focus score
check("focusScore productive day high, leisure day low", () => {
  const prod = emptyDay();
  prod.totalSeconds = 3600; prod.categories.Development = 3600;
  assert.equal(focusScore(prod), 100);
  const leisure = emptyDay();
  leisure.totalSeconds = 3600; leisure.categories.Entertainment = 3600;
  assert.equal(focusScore(leisure), 0);
  const mixed = emptyDay();
  mixed.totalSeconds = 3600;
  mixed.categories.Development = 1800; mixed.categories.Social = 1800;
  assert.equal(focusScore(mixed), 50);
  assert.equal(focusScore(emptyDay()), null);
  assert.equal(focusScore(null), null);
});

// Breakdown + recap
check("categoryBreakdown sorted with pct", () => {
  const days = {};
  const t = new Date(2026, 11, 21, 9, 0, 0).getTime();
  addSegment(days, t, t + 3600e3, { url: "https://github.com", title: "GH", category: "Development" });
  addSegment(days, t + 3600e3, t + 5400e3, { url: "https://x.com", title: "X", category: "Social" });
  const cats = categoryBreakdown(days["2026-12-21"]);
  assert.equal(cats[0].name, "Development");
  assert.ok(Math.abs(cats[0].pct - 66.67) < 0.1);
  const recap = recapSentence(days["2026-12-21"]);
  assert.match(recap, /1h 30m/);
  assert.match(recap, /building and coding/);
  assert.match(recap, /github\.com/);
  assert.match(recap, /Focus score 67/);
});
check("recap empty day is graceful", () =>
  assert.match(recapSentence(emptyDay()), /Not much tracked yet/));

// Day keys + CSV
check("lastNDayKeys ends today, 7 entries", () => {
  const keys = lastNDayKeys(7, new Date(2026, 11, 21));
  assert.equal(keys.length, 7);
  assert.equal(keys[6], "2026-12-21");
  assert.equal(keys[0], "2026-12-15");
  assert.equal(dayKey(new Date(2026, 0, 5)), "2026-01-05");
});
check("toCSV escapes quotes", () => {
  const days = {};
  const t = new Date(2026, 11, 21, 9, 0, 0).getTime();
  addSegment(days, t, t + 600e3, { url: "https://example.com", title: 'He said "hi"', category: "Other" });
  const csv = toCSV(days);
  assert.match(csv, /"2026-12-21","example\.com","Other","600"/);
  assert.match(csv, /""hi""/);
});

console.log(`\nAll ${passed} Daytrace core tests passed.`);
