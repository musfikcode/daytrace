# Daytrace

A private, local-only Chrome extension that traces your browsing day and
writes you an end-of-day recap. **No AI, no accounts, no analytics — nothing
ever leaves your browser.**

## What it does

- **Tracks active-tab time** — only while you are actually present. Idle,
  locked, and unfocused-window time is never counted.
- **Categorizes automatically** — Development, Work, Learning, Social,
  Entertainment, Shopping, News, Other (domain rules; YouTube splits by
  title, so tutorials count as Learning). Pin any site to a category with
  overrides in Settings.
- **Popup (380px)** — today's total, focus-score ring, a written recap
  sentence, category bars, and your top sites.
- **Dashboard** — day recap, focus score, category donut, hourly timeline,
  top pages, 7-day history (click a day to view it), settings, JSON/CSV
  export, and clear-all-data.
- **End-of-day recap notification** at a time you choose (default 9:00 PM).
  Tap it to open the dashboard.
- **Focus score (0–100)** — Development/Work/Learning time counts fully,
  News/Shopping/Other counts half, Social/Entertainment counts against.
- **Apple-inspired design** — system font, frosted glass, soft shadows,
  20px cards, light + dark mode, smooth micro-animations, inline SVG icons
  (no emoji), reduced-motion support.

## Install (developer mode)

1. Unzip `daytrace-extension.zip` (or use this folder as-is).
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top-right).
4. Click **Load unpacked** and select the `daytrace-extension` folder.
5. Pin Daytrace from the puzzle-piece menu. Browse normally — your day
   starts tracing immediately. Click the icon anytime for today so far.

Works in Chrome, Edge, Brave, and other Chromium browsers (Manifest V3).

## Privacy

All data lives in `chrome.storage.local` on your machine. The extension
makes **zero network requests**. Permissions are the minimum needed:
`tabs` (which site is active), `storage` (your history), `idle` (pause when
away), `alarms` (periodic save + recap time), `notifications` (the recap).

## Files

| File | Purpose |
|---|---|
| `manifest.json` | Manifest V3 declaration |
| `background.js` | Service worker: tracking, idle pause, recap alarm |
| `core.js` | Pure logic: categorization, focus score, recap, CSV |
| `popup.html/js` | Today-at-a-glance popup |
| `dashboard.html/js` | Full day view, history, settings |
| `design.css` | Shared Apple-style design system |
| `test/` | Node tests (`node test/core.test.mjs`, `node test/background.test.mjs`) |

## Tests

```sh
node test/core.test.mjs        # 19 unit tests: categories, midnight split, focus, recap, CSV
node test/background.test.mjs  # integration: mocked chrome.* — tracking, idle pause, recap
```
