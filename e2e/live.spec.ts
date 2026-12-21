import { expect, test, type WebSocketRoute } from '@playwright/test'

/**
 * Real-time prices, with the Binance WebSocket replaced by an in-test mock
 * (Playwright routeWebSocket), so the test is fast and deterministic.
 */
function miniTicker(symbol: string, close: number, open: number) {
  return JSON.stringify({
    stream: `${symbol.toLowerCase()}@miniTicker`,
    data: { e: '24hrMiniTicker', E: Date.now(), s: symbol, c: String(close), o: String(open) },
  })
}

test('streams live prices, flashes changes and ignores implausible ticks', async ({ page }) => {
  const subscribed = new Set<string>()
  let socket: WebSocketRoute | undefined

  await page.routeWebSocket(/\/stream$/, (ws) => {
    socket = ws
    ws.onMessage((message) => {
      const msg = JSON.parse(String(message))
      if (msg.method === 'SUBSCRIBE') {
        for (const stream of msg.params) subscribed.add(stream)
        ws.send(JSON.stringify({ result: null, id: msg.id }))
      }
    })
  })

  await page.goto('/')
  // The client subscribes to the coins visible on the page
  await expect.poll(() => subscribed.has('btcusdt@miniTicker')).toBe(true)
  expect(subscribed.has('ethusdt@miniTicker')).toBe(true)
  expect(subscribed.has('usdtusdt@miniTicker')).toBe(false)

  const btcPrice = page.locator('tbody tr.row').filter({ hasText: 'Bitcoin' }).first().locator('.live-price')

  socket!.send(miniTicker('BTCUSDT', 46_500, 46_000))
  await expect(btcPrice).toHaveText('$46,500.00')
  await expect(btcPrice).toHaveAttribute('data-flash', 'up')
  await expect(page.getByRole('status').filter({ hasText: /Live · \d+ prices? streaming/ })).toBeVisible()

  socket!.send(miniTicker('BTCUSDT', 46_100, 46_000))
  await expect(btcPrice).toHaveText('$46,100.00')
  await expect(btcPrice).toHaveAttribute('data-flash', 'down')

  // A price far from the reference (another coin with the same ticker) is ignored
  socket!.send(miniTicker('BTCUSDT', 99_999, 46_000))
  await page.waitForTimeout(600)
  await expect(btcPrice).toHaveText('$46,100.00')
})

test('reconnects after the connection drops', async ({ page }) => {
  let connections = 0
  let current: WebSocketRoute | undefined

  await page.routeWebSocket(/\/stream$/, (ws) => {
    connections++
    current = ws
    ws.onMessage((message) => {
      const msg = JSON.parse(String(message))
      if (msg.method === 'SUBSCRIBE') ws.send(JSON.stringify({ result: null, id: msg.id }))
    })
  })

  await page.goto('/')
  await expect.poll(() => connections).toBe(1)

  await current!.close()
  await expect(page.getByRole('status').filter({ hasText: 'Reconnecting…' })).toBeVisible()
  await expect.poll(() => connections, { timeout: 5_000 }).toBe(2)
})
