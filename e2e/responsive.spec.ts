import { expect, test } from '@playwright/test'

/** Runs on a mobile device profile (see playwright.config.ts). */
for (const path of ['/', '/coins/bitcoin', '/portfolio?demo=1', '/watchlist', '/about']) {
  test(`${path} has no horizontal overflow on mobile`, async ({ page }) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

test('mobile menu opens, navigates and closes', async ({ page }) => {
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav).toBeHidden()

  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(nav).toBeVisible()
  await nav.getByRole('link', { name: 'Portfolio' }).click()

  await expect(page).toHaveURL('/portfolio')
  await expect(nav).toBeHidden()
})

test('hides secondary table columns on small screens', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('columnheader', { name: /^Price/ })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: /^Market cap/ })).toBeHidden()
})
