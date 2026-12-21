<script setup lang="ts">
// Prerendered at build time (SSG), see routeRules in nuxt.config.ts
useSeoMeta({
  title: 'About',
  description: 'How FinBoard is built: Nuxt 4, Vue 3, TypeScript, Pinia, SCSS and hybrid rendering.',
})

const rendering = [
  { route: '/', mode: 'SSR + SWR cache (60s)', why: 'Fast first paint and SEO; the HTML is cached and refreshed in the background.' },
  { route: '/coins/:id', mode: 'SSR + SWR cache (5 min)', why: 'Each coin page is indexable and has social preview tags.' },
  { route: '/portfolio', mode: 'Client-side (SPA)', why: 'Data lives in localStorage, so there is nothing to render on the server.' },
  { route: '/watchlist', mode: 'Client-side (SPA)', why: 'Same as the portfolio.' },
  { route: '/about', mode: 'Static (SSG)', why: 'Content never changes, so it is generated once at build time.' },
]

const stack = [
  { name: 'Nuxt 4 / Vue 3', note: 'Composition API, <script setup>, file-based routing, hybrid rendering' },
  { name: 'TypeScript', note: 'Strict mode, shared types between server and client' },
  { name: 'Pinia', note: 'Setup stores with localStorage persistence and cross-tab sync' },
  { name: 'SCSS', note: 'Design tokens as CSS variables, breakpoint mixins, BEM naming, dark mode' },
  { name: 'Nitro server routes', note: 'REST API proxy with validation, caching (SWR) and offline fallback' },
  { name: 'WebSocket', note: 'Binance market-data streams, ref-counted subscriptions, exponential backoff' },
  { name: 'Vitest + Vue Test Utils', note: '122 unit tests: business logic, WebSocket client, server mappers, components' },
  { name: 'Playwright + axe-core', note: '38 E2E tests incl. WebSocket mocking and WCAG AA audits; Lighthouse CI budget' },
  { name: 'Hand-made SVG charts', note: 'Line, sparkline and donut charts with no chart library' },
]
</script>

<template>
  <div class="page about">
    <div class="page-head">
      <div>
        <h1>About FinBoard</h1>
        <p>A crypto market and portfolio dashboard built as a frontend portfolio project.</p>
      </div>
    </div>

    <section class="panel">
      <h2 class="panel__title">
        Features
      </h2>
      <ul class="list">
        <li>Real-time prices over WebSocket that flash on every change, with one shared connection, batched updates and auto-reconnect</li>
        <li>Prices for the top 2,000 coins with search, sort, pagination and 7-day sparklines</li>
        <li>Coin pages with an interactive price chart (24H to 1Y), keyboard accessible</li>
        <li>Portfolio tracker: buys/sells, weighted average cost, realized and unrealized P&amp;L, allocation chart</li>
        <li>Validation that prevents selling more than you hold, at any point in history</li>
        <li>Import/export as JSON, demo data, watchlist, light/dark/system theme</li>
        <li>Auto-refresh that pauses in background tabs; works even when the API is rate limited</li>
      </ul>
    </section>

    <section class="panel">
      <h2 class="panel__title">
        Rendering strategy
      </h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Route</th>
              <th>Mode</th>
              <th>Why</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in rendering"
              :key="row.route"
            >
              <td><code>{{ row.route }}</code></td>
              <td class="mode">
                {{ row.mode }}
              </td>
              <td class="muted">
                {{ row.why }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h2 class="panel__title">
        Tech stack
      </h2>
      <dl class="stack">
        <div
          v-for="item in stack"
          :key="item.name"
        >
          <dt>{{ item.name }}</dt>
          <dd class="muted">
            {{ item.note }}
          </dd>
        </div>
      </dl>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding-left: 20px;
  color: var(--text-2);
}

.table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;

  th,
  td {
    padding: 10px 12px;
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
  }

  th {
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text-3);
  }

  tr:last-child td {
    border-bottom: 0;
  }
}

code {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--surface-2);
  font-family: var(--font-mono);
  font-size: 0.85em;
}

.mode {
  font-weight: 600;
  white-space: nowrap;
}

.stack {
  display: grid;
  gap: 14px;
  margin: 0;

  @include up(md) {
    grid-template-columns: 1fr 1fr;
  }

  dt {
    font-weight: 700;
  }

  dd {
    margin: 2px 0 0;
    font-size: 0.9rem;
  }
}
</style>
