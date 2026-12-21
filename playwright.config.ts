import { defineConfig, devices } from '@playwright/test'

const PORT = 3210
const BASE_URL = `http://127.0.0.1:${PORT}`

/**
 * End-to-end tests run against the production build (`npm run build` first).
 *
 * The server is started in a deterministic "offline" mode:
 * - CoinGecko points to a closed port, so every API route serves the bundled snapshot
 *   (no flaky network, no rate limits, stable numbers to assert on)
 * - the live-price WebSocket points to a closed port too; tests that need it mock it
 *   with page.routeWebSocket()
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  timeout: 30_000,
  expect: { timeout: 10_000 },

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'desktop',
      testIgnore: /responsive\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile',
      testMatch: /responsive\.spec\.ts/,
      use: { ...devices['Pixel 7'] },
    },
  ],

  webServer: {
    command: 'node .output/server/index.mjs',
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      PORT: String(PORT),
      HOST: '127.0.0.1',
      NUXT_COINGECKO_BASE_URL: 'http://127.0.0.1:9/offline',
      NUXT_PUBLIC_LIVE_WS_URL: 'ws://127.0.0.1:9/stream',
      NUXT_PUBLIC_REFRESH_INTERVAL: '0',
    },
  },
})
