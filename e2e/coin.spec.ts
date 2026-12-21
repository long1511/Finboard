import { expect, test } from '@playwright/test'

test.describe('Coin page', () => {
  test('has SEO metadata and key stats', async ({ page }) => {
    await page.goto('/coins/bitcoin')
    await expect(page).toHaveTitle('Bitcoin (BTC) price · FinBoard')
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Bitcoin price today is \$/)
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /coingecko/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Bitcoin')
    await expect(page.getByRole('region', { name: 'Market stats' })).toContainText('All-time high')
  })

  test('renders the price chart and switches range', async ({ page }) => {
    await page.goto('/coins/bitcoin')
    const chart = page.getByRole('img', { name: /^Price chart from/ })
    await expect(chart).toBeVisible()

    const range30 = page.getByRole('radio', { name: '30D' })
    await range30.click()
    await expect(range30).toHaveAttribute('aria-checked', 'true')
    await expect(chart).toBeVisible()
  })

  test('chart is usable with the keyboard', async ({ page }) => {
    await page.goto('/coins/bitcoin')
    const chart = page.getByRole('img', { name: /^Price chart from/ })
    await chart.focus()
    await page.keyboard.press('Home')
    await expect(page.locator('.chart__tooltip')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.chart__tooltip')).toBeHidden()
  })

  test('rejects an invalid coin id', async ({ page }) => {
    const response = await page.goto('/coins/NOT_VALID!')
    expect(response?.status()).toBe(400)
    await expect(page.getByRole('button', { name: 'Back to markets' })).toBeVisible()
  })

  test('adds a transaction to the portfolio', async ({ page }) => {
    await page.goto('/coins/bitcoin')
    await page.getByRole('button', { name: 'Add to portfolio' }).click()

    const dialog = page.getByRole('dialog', { name: 'Add Bitcoin transaction' })
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('Quantity').fill('0.5')
    await dialog.getByRole('button', { name: 'Add buy' }).click()

    await expect(dialog).toBeHidden()
    await expect(page.getByText('Transaction saved.')).toBeVisible()

    await page.getByRole('link', { name: /View portfolio/ }).click()
    await expect(page.getByRole('region', { name: 'Holdings' })).toContainText('Bitcoin')
  })
})
