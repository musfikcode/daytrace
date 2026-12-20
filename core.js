// Daytrace core — pure logic shared by service worker, popup, dashboard, tests.
// No AI, no network. Everything is deterministic local computation.

export const CATEGORIES = [
  "Development",
  "Work",
  "Learning",
  "Social",
  "Entertainment",
  "Shopping",
  "News",
  "Other",
];

export const CATEGORY_COLORS = {
  Development: "#5e5ce6", // indigo
  Work: "#0a84ff", // blue
  Learning: "#30d158", // green
  Social: "#ff9f0a", // orange
  Entertainment: "#ff375f", // pink
  Shopping: "#bf5af2", // purple
  News: "#64d2ff", // cyan
  Other: "#98989d", // gray
};

// Domain suffix rules. Matched against hostname (exact or subdomain).
const RULES = {
  Development: [
    "github.com", "gitlab.com", "bitbucket.org", "stackoverflow.com",
    "stackexchange.com", "developer.mozilla.org", "npmjs.com", "pypi.org",
    "vercel.com", "netlify.com", "cloudflare.com", "supabase.com",
    "firebase.google.com", "console.cloud.google.com", "aws.amazon.com",
    "codepen.io", "codesandbox.io", "replit.com", "leetcode.com",
    "hackerearth.com", "devpost.com", "dev.to", "hashnode.com",
    "huggingface.co", "openai.com", "chatgpt.com", "claude.ai",
    "perplexity.ai", "kaggle.com", "docker.com", "kubernetes.io",
    "react.dev", "nextjs.org", "typescriptlang.org", "nodejs.org",
    "python.org", "w3schools.com", "geeksforgeeks.org",
  ],
  Work: [
    "mail.google.com", "outlook.com", "outlook.office.com", "notion.so",
    "notion.com", "slack.com", "discord.com", "zoom.us", "meet.google.com",
    "calendar.google.com", "drive.google.com", "docs.google.com",
    "sheets.google.com", "slides.google.com", "figma.com", "canva.com",
    "trello.com", "asana.com", "monday.com", "clickup.com", "linear.app",
    "atlassian.net", "jira.com", "linkedin.com", "wellfound.com",
    "workatastartup.com", "internshala.com", "cutshort.io", "naukri.com",
    "indeed.com", "indeed.co.in", "himalayas.app", "remoteok.com",
    "weworkremotely.com", "arc.dev", "contra.com", "upwork.com",
    "dropbox.com", "evernote.com", "todoist.com", "miro.com",
  ],
  Learning: [
    "youtube.com", // overridden below only for watch? kept Learning-leaning via title check
    "coursera.org", "udemy.com", "edx.org", "khanacademy.org",
    "freecodecamp.org", "codecademy.com", "udacity.com", "skillshare.com",
    "wikipedia.org", "medium.com", "substack.com", "arxiv.org",
    "duolingo.com", "brilliant.org", "pluralsight.com", "egghead.io",
    "frontendmasters.com", "scrimba.com", "iilm.edu.in",
  ],
  Social: [
    "x.com", "twitter.com", "instagram.com", "facebook.com",
    "threads.net", "reddit.com", "whatsapp.com", "web.whatsapp.com",
    "telegram.org", "web.telegram.org", "snapchat.com", "pinterest.com",
    "quora.com", "mastodon.social", "bsky.app",
  ],
  Entertainment: [
    "netflix.com", "primevideo.com", "hotstar.com", "disneyplus.com",
    "spotify.com", "open.spotify.com", "music.youtube.com", "twitch.tv",
    "hulu.com", "max.com", "sonyliv.com", "zee5.com", "jiocinema.com",
    "apple.com", "music.apple.com", "soundcloud.com", "vimeo.com",
    "dailymotion.com", "crunchyroll.com", "steamcommunity.com",
    "store.steampowered.com", "epicgames.com",
  ],
  Shopping: [
    "amazon.com", "amazon.in", "flipkart.com", "myntra.com", "ajio.com",
    "meesho.com", "ebay.com", "etsy.com", "aliexpress.com", "nike.com",
    "adidas.com", "zara.com", "hm.com", "ikea.com", "croma.com",
    "reliancedigital.in", "tatacliq.com", "nykaa.com", "blinkit.com",
    "zepto.com", "swiggy.com", "zomato.com", "bigbasket.com",
  ],
  News: [
    "bbc.com", "bbc.co.uk", "cnn.com", "nytimes.com", "theguardian.com",
    "reuters.com", "bloomberg.com", "techcrunch.com", "theverge.com",
    "wired.com", "arstechnica.com", "hindustantimes.com", "timesofindia.indiatimes.com",
    "ndtv.com", "thehindu.com", "indianexpress.com", "moneycontrol.com",
    "economictimes.indiatimes.com", "livemint.com", "news.ycombinator.com",
    "producthunt.com",
  ],
};

// YouTube is split by title keywords: tutorials/lectures -> Learning, else Entertainment.
const YOUTUBE_LEARNING = /\b(tutorial|lecture|course|how to|explained|learn|lesson|class|workshop|conference|talk|keynote|documentary|guide|crash course|full course)\b/i;

export function hostnameOf(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return null;
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

export function categorize(url, title = "", overrides = {}) {
  const host = hostnameOf(url);
  if (!host) return "Other";
  if (overrides[host] && CATEGORIES.includes(overrides[host])) return overrides[host];
  // also allow override on parent domain
  for (const [domain, cat] of Object.entries(overrides)) {
    if (host === domain || host.endsWith("." + domain)) {
      if (CATEGORIES.includes(cat)) return cat;
    }
  }
  if (host === "youtube.com" || host.endsWith(".youtube.com")) {
    return YOUTUBE_LEARNING.test(title || "") ? "Learning" : "Entertainment";
  }
  for (const [cat, domains] of Object.entries(RULES)) {
    for (const d of domains) {
      if (host === d || host.endsWith("." + d)) return cat;
    }
  }
  return "Other";
}

export function dayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function emptyDay() {
  return {
    totalSeconds: 0,
    categories: Object.fromEntries(CATEGORIES.map((c) => [c, 0])),
    domains: {}, // host -> {seconds, visits, category, titles:{title:{seconds,visits,url}}}
    hours: Array.from({ length: 24 }, () => 0), // active seconds per local hour
  };
}

/**
 * Add a tracked segment [startMs, endMs) to the days map, splitting at
 * local midnight and hour boundaries. Mutates and returns `days`.
 */
export function addSegment(days, startMs, endMs, { url, title = "", category, countVisit = false } = {}) {
  const host = hostnameOf(url);
  if (!host || !(endMs > startMs)) return days;
  const cat = CATEGORIES.includes(category) ? category : "Other";
  let cursor = startMs;
  let first = true;
  while (cursor < endMs) {
    const d = new Date(cursor);
    const nextHour = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1, 0, 0, 0).getTime();
    const segEnd = Math.min(endMs, nextHour);
    const seconds = (segEnd - cursor) / 1000;
    const key = dayKey(d);
    if (!days[key]) days[key] = emptyDay();
    const day = days[key];
    day.totalSeconds += seconds;
    day.categories[cat] = (day.categories[cat] || 0) + seconds;
    day.hours[d.getHours()] += seconds;
    if (!day.domains[host]) {
      day.domains[host] = { seconds: 0, visits: 0, category: cat, titles: {} };
    }
    const dom = day.domains[host];
    dom.seconds += seconds;
    dom.category = cat;
    const t = (title || host).slice(0, 160);
    if (!dom.titles[t]) dom.titles[t] = { seconds: 0, visits: 0, url };
    dom.titles[t].seconds += seconds;
    dom.titles[t].url = url;
    if (first && countVisit) {
      dom.visits += 1;
      dom.titles[t].visits += 1;
    }
    first = false;
    cursor = segEnd;
  }
  return days;
}

/** Focus score 0-100. Productive time counts fully, neutral half, distracting zero. */
export function focusScore(day) {
  if (!day || !day.totalSeconds) return null;
  const c = day.categories || {};
  const productive = (c.Development || 0) + (c.Work || 0) + (c.Learning || 0);
  const neutral = (c.News || 0) + (c.Other || 0) + (c.Shopping || 0);
  const score = Math.round((100 * (productive + 0.5 * neutral)) / day.totalSeconds);
  return Math.max(0, Math.min(100, score));
}

export function focusLabel(score) {
  if (score == null) return "No data yet";
  if (score >= 85) return "Deep focus";
  if (score >= 70) return "Focused";
  if (score >= 50) return "Balanced";
  if (score >= 30) return "Scattered";
  return "Mostly leisure";
}

export function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

export function topDomains(day, limit = 5) {
  if (!day) return [];
  return Object.entries(day.domains || {})
    .map(([host, d]) => ({ host, seconds: d.seconds, visits: d.visits, category: d.category }))
    .sort((a, b) => b.seconds - a.seconds)
    .slice(0, limit);
}

export function topPages(day, limit = 8) {
  if (!day) return [];
  const pages = [];
  for (const [host, d] of Object.entries(day.domains || {})) {
    for (const [title, t] of Object.entries(d.titles || {})) {
      pages.push({ host, title, url: t.url, seconds: t.seconds, visits: t.visits, category: d.category });
    }
  }
  return pages.sort((a, b) => b.seconds - a.seconds).slice(0, limit);
}

export function categoryBreakdown(day) {
  if (!day || !day.totalSeconds) return [];
  return CATEGORIES.map((name) => ({
    name,
    seconds: day.categories?.[name] || 0,
    pct: ((day.categories?.[name] || 0) / day.totalSeconds) * 100,
    color: CATEGORY_COLORS[name],
  }))
    .filter((c) => c.seconds > 0)
    .sort((a, b) => b.seconds - a.seconds);
}

const CATEGORY_PHRASE = {
  Development: "building and coding",
  Work: "work and communication",
  Learning: "learning",
  Social: "social feeds",
  Entertainment: "entertainment",
  Shopping: "shopping",
  News: "reading the news",
  Other: "browsing",
};

/** Template-based written recap. No AI — assembled from the day's real numbers. */
export function recapSentence(day) {
  if (!day || day.totalSeconds < 60) {
    return "Not much tracked yet today. Browse as usual and Daytrace will write your recap here.";
  }
  const cats = categoryBreakdown(day);
  const top = cats[0];
  const second = cats[1];
  const sites = topDomains(day, 1)[0];
  const score = focusScore(day);
  let s = `You spent ${formatDuration(day.totalSeconds)} browsing today, mostly ${CATEGORY_PHRASE[top.name]} (${formatDuration(top.seconds)})`;
  if (second && second.seconds >= 300) {
    s += `, followed by ${CATEGORY_PHRASE[second.name]} (${formatDuration(second.seconds)})`;
  }
  s += ".";
  if (sites && sites.seconds >= 300) {
    s += ` Your most-used site was ${sites.host} at ${formatDuration(sites.seconds)}.`;
  }
  if (score != null) {
    s += ` Focus score ${score} — ${focusLabel(score).toLowerCase()}.`;
  }
  return s;
}

/** Last N day keys ending today (local), oldest first. */
export function lastNDayKeys(n, now = new Date()) {
  const keys = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    keys.push(dayKey(d));
  }
  return keys;
}

export function toCSV(days) {
  const rows = [["date", "domain", "category", "seconds", "visits", "top_page_title", "top_page_url"]];
  for (const date of Object.keys(days).sort()) {
    const day = days[date];
    for (const [host, d] of Object.entries(day.domains || {})) {
      const topTitle = Object.entries(d.titles || {}).sort((a, b) => b[1].seconds - a[1].seconds)[0];
      rows.push([
        date, host, d.category, Math.round(d.seconds), d.visits,
        topTitle ? topTitle[0] : "", topTitle ? topTitle[1].url : "",
      ]);
    }
  }
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return rows.map((r) => r.map(esc).join(",")).join("\n");
}
