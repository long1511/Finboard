import { expect, test } from '@playwright/test'

test('stars a coin, shows it in the watchlist and remembers it', async ({ page }) => {
  await page.goto('/')
  const star = page.getByRole('button', { name: 'Add Bitcoin to watchlist' })
  await star.click()
  await expect(page.getByRole('button', { name: 'Remove Bitcoin from watchlist' })).toHaveAttribute('aria-pressed', 'true')

  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link', { name: /Watchlist/ })).toContainText('1')

  await page.goto('/watchlist')
  await expect(page.locator('tbody tr.row')).toHaveCount(1)
  await expect(page.locator('tbody tr.row').first()).toContainText('Bitcoin')

  await page.reload()
  await expect(page.locator('tbody tr.row')).toHaveCount(1)

  await page.getByRole('button', { name: 'Remove Bitcoin from watchlist' }).click()
  await expect(page.getByRole('heading', { name: 'No coins yet' })).toBeVisible()
})
