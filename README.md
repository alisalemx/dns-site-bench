# DNS Site Bench

Chrome Extension (Manifest V3) that measures DNS lookup timing for every site you visit using the Performance API.

## Features

- Measures DNS lookup duration (`domainLookupStart` / `domainLookupEnd`) for page navigations and subresources
- Classifies each lookup as **measured**, **cached** (0ms), or **unavailable** (timing blocked)
- Groups results by domain and tracks per-host stats (avg, min, max, visit count)
- Popup shows current page DNS timings at a glance
- Options page shows full history with per-site breakdowns and connected third-party domains
- Ignores incognito tabs
- Data persisted in `chrome.storage.local`

## Installation

1. Build the extension:

   ```sh
   npm install
   npm run build
   ```

2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode**
4. Click **Load unpacked** and select the `dist/` folder

## Development

```sh
npm run dev        # Vite watch build — reload extension in chrome://extensions after changes
npm run build      # Typecheck + production build to dist/
npm run typecheck  # tsc --noEmit only
```

No test runner or linter is configured. Use `npm run build` to verify.

## Architecture

Four Vite entry points:

| Entry | Source | Output |
|---|---|---|
| background | `src/background/index.ts` | `dist/background.js` (service worker) |
| content | `src/content/index.ts` | `dist/content.js` (injected on all pages) |
| popup | `src/popup/popup.html` | popup UI |
| options | `src/options/options.html` | options/history UI |

**Data flow:** content script collects `PerformanceNavigationTiming` + `PerformanceResourceTiming` entries, classifies DNS timing, and sends a `dns-measurement` message to the background service worker, which persists aggregated stats to `chrome.storage.local`.

## Tech Stack

- TypeScript
- Vite
- Chrome Extensions Manifest V3
- Chrome Performance API
