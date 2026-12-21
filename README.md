# FinBoard: Crypto Market & Portfolio Dashboard

![Lighthouse performance](https://img.shields.io/badge/Lighthouse_performance-91--96-brightgreen)
![Accessibility](https://img.shields.io/badge/Accessibility-100-brightgreen)
![SEO](https://img.shields.io/badge/SEO-100-brightgreen)
![CI](https://github.com/long1511/Finboard/actions/workflows/ci.yml/badge.svg)
![Tests](https://img.shields.io/badge/tests-122_unit_%2B_38_e2e-blue)
![WCAG](https://img.shields.io/badge/axe-0_WCAG_AA_violations-blue)

A crypto market tracker and private portfolio manager built with **Nuxt 4, Vue 3, TypeScript, Pinia and SCSS**.
Prices **stream in real time over WebSocket** and flash like a trading terminal. The app uses hybrid rendering
(SSR, SWR caching, SPA, SSG), a REST API layer with caching and an offline fallback, hand-made SVG charts and a
unit-tested portfolio accounting engine. Every page is verified by Playwright E2E tests, automated accessibility
audits and a Lighthouse performance budget in CI.

![Markets page](docs/screenshots/markets-light.png)

| Coin detail | Portfolio | Mobile |
| --- | --- | --- |
| ![Coin page](docs/screenshots/coin.png) | ![Portfolio](docs/screenshots/portfolio.png) | ![Mobile](docs/screenshots/mobile.png) |

> **Live demo:** https://finboard-five-chi.vercel.app · [Sample portfolio](https://finboard-five-chi.vercel.app/portfolio?demo=1)

---

## Features

**Real-time prices** ⚡
- Prices stream over the Binance public WebSocket and **flash green/red** on every change
- One shared connection for the whole app, with **reference-counted subscriptions** (incremental SUBSCRIBE/UNSUBSCRIBE)
- Updates are **batched** (max 4 renders/s even with 50 coins ticking)
- **Auto-reconnect** with exponential backoff + jitter; the socket closes while the tab is hidden
- **Wrong-ticker protection**: a live price is only shown if it is within 15% of the CoinGecko reference
  (thousands of coins share ticker symbols), and the last good quote is kept on glitches
- Live P&L on the portfolio page

**Markets**
- Top 2,000 coins by market cap: price, 1h / 24h / 7d change, market cap, volume, 7-day sparkline
- Client-side search (debounced) and sortable columns with `aria-sort`
- Pagination synced with the URL (`/?page=3`), so pages can be shared
- Global stats: total market cap, volume, BTC/ETH dominance
- Auto-refresh every 60s that **pauses in background tabs** and catches up when you return

**Coin page** (`/coins/:id`)
- Server-rendered with SEO and Open Graph tags
- Interactive price chart (24H / 7D / 30D / 90D / 1Y) with crosshair tooltip, **keyboard navigation** (←/→, Home/End) and responsive sizing
- Market stats, performance over 1h to 1y, description (sanitized to plain text)
- "Add to portfolio" modal pre-filled with the current price

**Portfolio** (`/portfolio`)
- Record buys and sells with fees, date and notes
- **Weighted average cost** accounting: cost basis, unrealized and realized P&L, allocation
- Validation that blocks selling more than you held **at that date**, including edits and deletions that would break a later sale
- Allocation donut chart, holdings table, transaction history
- Import / export as JSON, one-click demo data, persisted in `localStorage` and synced across tabs

**General**
- Light / dark / system theme with no flash on load
- Fully responsive (mobile-first SCSS, columns collapse on small screens)
- Accessible: semantic HTML, focus-trapped modal, skip link, ARIA labels, `prefers-reduced-motion`
- Works when the API is rate limited: serves a bundled snapshot and tells the user

---

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | Nuxt 4 (Vue 3.5, Composition API, `<script setup>`) |
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) |
| State | Pinia setup stores |
| Styling | SCSS: design tokens as CSS variables, breakpoint mixins, BEM-style classes |
| Server | Nitro server routes (REST), `defineCachedFunction` with stale-while-revalidate |
| Charts | Custom SVG (line, area, sparkline, donut), no chart library |
| Real-time | Native WebSocket (Binance market-data streams), custom client with batching and backoff |
| Unit tests | Vitest + Vue Test Utils + happy-dom (122 tests) |
| E2E tests | Playwright (desktop + mobile), WebSocket mocking, axe-core accessibility audits (38 tests) |
| Performance | Lighthouse CI with a performance budget (fails CI below 90) |
| Quality | ESLint (`@nuxt/eslint`), `vue-tsc` type checking, GitHub Actions (3 jobs) |
| Delivery | Multi-stage Dockerfile, health check endpoint |
| Data | [CoinGecko API](https://www.coingecko.com/en/api) |

---

## Architecture

```
finboard/
├── app/                      # Vue application (Nuxt 4 srcDir)
│   ├── assets/scss/          # tokens, mixins, base styles
│   ├── components/
│   │   ├── charts/           # PriceChart, SparklineChart, DonutChart (SVG)
│   │   ├── layout/           # header, footer, theme toggle, notices
│   │   ├── market/           # MarketTable, GlobalStats, WatchStar, CoinAvatar
│   │   ├── portfolio/        # TransactionForm, HoldingsTable, TransactionList
│   │   └── ui/               # BaseButton, BaseModal, SegmentedControl, ...
│   ├── composables/          # usePolling, useDebouncedRef, useTheme, useNow
│   ├── pages/                # file-based routes
│   ├── plugins/              # localStorage persistence (client only)
│   └── stores/               # Pinia: portfolio, watchlist
├── server/
│   ├── api/                  # REST endpoints
│   ├── data/                 # CoinGecko snapshots (fallback + test fixtures)
│   └── utils/                # API client, mappers, validation, fallback
├── shared/                   # code used by BOTH server and client
│   ├── types/                # domain types (CoinMarket, CoinDetail, ...)
│   └── utils/                # portfolio math, formatting, chart geometry
└── tests/                    # Vitest unit + component tests
```

### Data flow

```
Browser ──► Nuxt page (useFetch) ──► /api/* (Nitro) ──► cached fetcher ──► CoinGecko
                                          │                  (SWR cache)
                                          └── on 429 / timeout / 5xx ──► bundled snapshot
```

- **The server owns the third-party format.** CoinGecko's snake_case payloads are mapped to typed
  domain objects in `server/utils/mappers.ts`, so a change in their API only touches one file.
- **Shared code** in `shared/` (types, portfolio math, formatting) is imported by both the API and the UI.
- **Every response has the same envelope**: `{ data, meta: { source: 'live' | 'fallback', fetchedAt } }`.

### Real-time pipeline

```
Binance WS ──► LivePriceClient (one socket, ref-counted streams, backoff)
                   │  buffer ticks, flush every 250 ms
                   ▼
            ticks store (shallowRef) ──► useLiveQuotes(coins)
                                            │  match by symbol + plausibility check vs reference price
                                            ▼
                          applyLiveQuotes ──► table / coin header / portfolio P&L ──► <LivePrice> flash
```

`app/utils/live-client.ts` has no Vue dependency, so it is unit tested with a fake WebSocket
(subscriptions, batching, reconnection, pause/resume).

### Rendering strategy (route rules)

| Route | Mode | Why |
| --- | --- | --- |
| `/` | SSR + SWR (60s) | Fast first paint and SEO; HTML is cached and revalidated in the background |
| `/coins/:id` | SSR + SWR (5 min) | Indexable coin pages with social previews; chart loads client-side |
| `/portfolio`, `/watchlist` | SPA (`ssr: false`) | Data lives in `localStorage`; nothing to render on the server |
| `/about` | SSG (prerendered) | Static content, generated once at build time |

### Performance decisions

- **Downsampling (LTTB algorithm)**: a 1-year chart has ~8,700 points; the server sends 240 that keep the same visual shape. Sparklines are reduced from 168 to 42 points.
- **Server cache shared by all users**: one upstream call per minute per resource, whatever the traffic. This also keeps us under the free API rate limit.
- **Non-blocking chart**: the chart fetch is `lazy` and client-only, so coin pages render without waiting for it.
- **Polling pauses in hidden tabs** (Page Visibility API) and never overlaps; the WebSocket closes after 30s hidden.
- **Batched real-time updates**: ticks are buffered and applied in one reactive update every 250 ms.
- **Client-only pages read storage immediately** (no hydration to wait for), which took `/portfolio` from 86 to 94 in Lighthouse.
- **No chart or icon library**: charts and icons are inline SVG, so no extra JavaScript is shipped for them.
- Cached `Intl.NumberFormat` instances and debounced search input.

### Security

- CoinGecko descriptions contain HTML: they are stripped to plain text on the server and rendered with text
  interpolation. `v-html` is forbidden by ESLint (except for the static icon set).
- All API inputs are validated (`server/utils/validate.ts`): coin ids against a strict pattern, numeric
  params clamped, chart ranges whitelisted. Invalid input returns `400`.
- The optional API key stays server-side (`runtimeConfig`, never exposed to the client).
- External links use `rel="noopener noreferrer"`.

---

## REST API

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/markets?page=1&perPage=50&ids=` | Coins by market cap (`perPage` 10–100, optional comma-separated `ids`) |
| GET | `/api/global` | Global market statistics |
| GET | `/api/coins/:id` | Coin details |
| GET | `/api/coins/:id/chart?days=7` | Price history; `days` ∈ `1, 7, 30, 90, 365` |
| GET | `/api/prices?ids=bitcoin,ethereum` | Current price and 24h change for specific coins |
| GET | `/api/health` | Health check |

Errors use standard status codes: `400` invalid input, `404` unknown coin, `503` upstream down and no snapshot available.

---

## Getting started

Requirements: Node.js 20.19+ (tested on Node 24).

```bash
npm install
cp .env.example .env     # optional: add a free CoinGecko demo API key
npm run dev              # http://localhost:3000
```

| Script | Description |
| --- | --- |
| `npm run dev` | Development server with HMR |
| `npm run build` | Production build (`.output/`) |
| `npm run preview` | Preview the production build |
| `npm test` | Run unit and component tests |
| `npm run test:e2e` | Run Playwright E2E tests (after `npm run build`) |
| `npm run lighthouse` | Run Lighthouse CI against the production build |
| `npm run test:coverage` | Tests with coverage report |
| `npm run typecheck` | `vue-tsc` type checking |
| `npm run lint` / `lint:fix` | ESLint |

### Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `NUXT_COINGECKO_API_KEY` | _(empty)_ | Optional [CoinGecko demo key](https://www.coingecko.com/en/api/pricing) for higher rate limits |
| `NUXT_COINGECKO_BASE_URL` | `https://api.coingecko.com/api/v3` | API base URL |
| `NUXT_PUBLIC_REFRESH_INTERVAL` | `60000` | Auto-refresh interval in ms (`0` disables it) |
| `NUXT_PUBLIC_LIVE_UPDATES` | `true` | Enable real-time prices over WebSocket |
| `NUXT_PUBLIC_LIVE_WS_URL` | `wss://data-stream.binance.vision/stream` | WebSocket endpoint (Binance market-data streams) |

---

## Testing

### Unit and component tests (Vitest, 122 tests)

```bash
npm test
```

- `shared/utils/portfolio.ts`: average cost, fees, realized/unrealized P&L, oversell validation across time, import parsing
- `app/utils/live-client.ts`: WebSocket client tested with a fake socket (ref-counting, batching, reconnect with backoff, pause/resume)
- `shared/utils/live.ts`: ticker parsing, wrong-ticker protection, backoff
- `server/utils/mappers.ts`: tested against **real CoinGecko snapshots** so API format changes are caught
- `server/utils/validate.ts`: input validation and error codes
- Chart geometry, LTTB downsampling, tick generation, formatting, sorting/filtering
- Components (`ChangeBadge`, `SparklineChart`, `SegmentedControl`, `LivePrice`) and composables

### End-to-end tests (Playwright, 38 tests)

```bash
npm run build
npm run test:e2e
```

The server runs in a **deterministic offline mode** for E2E: CoinGecko points to a closed port, so every route
serves the bundled snapshot (no flaky network, no rate limits). The Binance WebSocket is **mocked with
`page.routeWebSocket()`** to push prices and test flashing, the plausibility filter and reconnection.

| Spec | Covers |
| --- | --- |
| `markets.spec.ts` | SSR without JavaScript, search, sorting, pagination + URL, navigation, fallback notice |
| `coin.spec.ts` | SEO/Open Graph tags, chart ranges, keyboard chart navigation, 400 on invalid id, add-to-portfolio flow |
| `portfolio.spec.ts` | Demo data, add buy, oversell blocked, "Max", persistence, dependent-delete guard, JSON export/import |
| `watchlist.spec.ts` | Star, header badge, persistence, empty state |
| `live.spec.ts` | Real-time updates and flash, implausible ticks ignored, auto-reconnect |
| `a11y.spec.ts` | axe-core WCAG 2.1 A/AA audit of every page in **light and dark mode** |
| `responsive.spec.ts` | Mobile device: no horizontal overflow on any page, mobile menu, column hiding |

### Lighthouse CI (performance budget)

```bash
npm run build
npm run lighthouse
```

CI fails if performance drops below 90 or accessibility below 95. Median of 3 runs, mobile emulation:

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| `/` | 96 | 100 | 100 | 100 |
| `/coins/bitcoin` | 91 | 100 | 100 | 100 |
| `/portfolio` | 94 | 100 | 100 | 100 |
| `/about` | 95 | 100 | 100 | 100 |

---

## Deployment

**Docker / any Linux server**

```bash
docker build -t finboard .
docker run -p 3000:3000 -e NUXT_COINGECKO_API_KEY=your_key finboard
# or: docker compose up -d
```

Without Docker: `npm ci && npm run build && node .output/server/index.mjs` (put it behind Nginx or a process manager such as PM2).

**Vercel / Netlify / Render**: import the repository; Nuxt is detected automatically (zero config).

---

## Roadmap

- [ ] Price alerts with browser notifications
- [ ] Portfolio value history chart
- [ ] Multiple portfolios and fiat currencies (VND, EUR)
- [ ] i18n (English / Vietnamese) with `@nuxtjs/i18n`
- [ ] Optional sync to a backend (Supabase) with authentication

---

## License

[MIT](LICENSE). Market data provided by [CoinGecko](https://www.coingecko.com). Not financial advice.
