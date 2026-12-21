import { expect, test } from '@playwright/test'

const rows = (page: import('@playwright/test').Page) => page.locator('tbody tr.row')

function parsePrice(text: string) {
  return Number(text.replace(/[^0-9.]/g, ''))
}

test.describe('Markets page', () => {
  test('renders coins and global stats', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle('Crypto markets · FinBoard')
    await expect(page.getByRole('heading', { level: 1, name: 'Crypto markets' })).toBeVisible()
    await expect(rows(page)).toHaveCount(50)
    await expect(rows(page).first()).toContainText('Bitcoin')
    await expect(page.getByRole('region', { name: 'Global market statistics' })).toContainText('BTC dominance')
  })

  test('tells the user when it serves snapshot data', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('status').filter({ hasText: 'Showing a recent snapshot' })).toBeVisible()
  })

  test('is server-side rendered (content works without JavaScript)', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/')
    await expect(rows(page).first()).toContainText('Bitcoin')
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /top cryptocurrencies/)
    await context.close()
  })

  test('search filters by name or symbol', async ({ page }) => {
    await page.goto('/')
    const search = page.getByPlaceholder('Search by name or symbol')
    // Typing before Vue has hydrated the SSR input is not picked up by v-model, so retry until it is
    await expect(async () => {
      await search.fill('doge')
      await expect(rows(page)).toHaveCount(1, { timeout: 1_000 })
    }).toPass()
    await expect(rows(page).first()).toContainText('Dogecoin')

    await page.getByPlaceholder('Search by name or symbol').fill('zzzz-no-match')
    await expect(page.getByText(/No coins on this page match/)).toBeVisible()
  })

  test('sorts by price in both directions', async ({ page }) => {
    await page.goto('/')
    const header = page.getByRole('columnheader', { name: /^Price/ })
    await header.getByRole('button').click()
    await expect(header).toHaveAttribute('aria-sort', 'descending')

    const prices = (await page.locator('tbody tr.row .live-price').allInnerTexts()).map(parsePrice)
    expect(prices).toEqual([...prices].sort((a, b) => b - a))

    await header.getByRole('button').click()
    await expect(header).toHaveAttribute('aria-sort', 'ascending')
    const asc = (await page.locator('tbody tr.row .live-price').allInnerTexts()).map(parsePrice)
    expect(asc).toEqual([...asc].sort((a, b) => a - b))
  })

  test('paginates and keeps the page in the URL', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('combobox').selectOption('25')
    await expect(rows(page)).toHaveCount(25)

    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page).toHaveURL(/[?&]page=2/)
    await expect(rows(page).first().locator('td').nth(1)).toHaveText('26')
  })

  test('opens a coin page from the table', async ({ page }) => {
    await page.goto('/')
    await rows(page).filter({ hasText: 'Ethereum' }).first().getByRole('link').click()
    await expect(page).toHaveURL('/coins/ethereum')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ethereum')
  })
})
