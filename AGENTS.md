# AGENTS.md

## Project

Chrome Extension (Manifest V3) that measures DNS lookup timing for visited sites using the Performance API (`domainLookupStart`/`domainLookupEnd`).

## Commands

- `npm run dev` — Vite watch build (no dev server; reload extension in `chrome://extensions` after changes)
- `npm run build` — typecheck then build to `dist/`
- `npm run typecheck` — `tsc --noEmit` only
- No test runner or linter configured. Verify with `npm run build`.

## Architecture

Four Vite entry points defined in `vite.config.ts` rollupOptions:

| Entry | Source | Output |
|---|---|---|
| background | `src/background/index.ts` | `dist/background.js` (service worker) |
| content | `src/content/index.ts` | `dist/content.js` (injected on all pages) |
| popup | `src/popup/popup.html` | popup UI |
| options | `src/options/options.html` | options/history UI |

Data flow: **content script** collects `PerformanceNavigationTiming` + `PerformanceResourceTiming` → sends `dns-measurement` message → **background service worker** persists to `chrome.storage.local` via `shared/storage.ts`.

## Conventions

- `@shared/*` path alias → `src/shared/*` (configured in both `tsconfig.json` paths and `vite.config.ts` alias)
- `public/manifest.json` is copied as-is to `dist/` — any path changes in the manifest must match Vite's output layout
- Shared types live in `src/shared/types.ts`; storage helpers in `src/shared/storage.ts`
- Background ignores incognito tabs (`sender.tab?.incognito` check)
- Domain grouping uses last-two-segment extraction (`extractDomain` in `storage.ts`)
- Popup and options UIs each have their own `.html`, `.css`, and `.ts` files co-located in `src/popup/` and `src/options/`
- `dist/` is gitignored; always build before loading the extension
