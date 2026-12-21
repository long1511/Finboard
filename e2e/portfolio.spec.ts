import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test.describe('Portfolio', () => {
  test.beforeEach(async ({ page }) => {
    // Native confirm() dialogs are accepted automatically
    page.on('dialog', dialog => dialog.accept())
  })

  test('starts empty and loads the demo portfolio', async ({ page }) => {
    await page.goto('/portfolio')
    await expect(page.getByRole('heading', { name: 'Your portfolio is empty' })).toBeVisible()

    await page.getByRole('button', { name: 'Load demo portfolio' }).click()
    await expect(page.getByRole('heading', { name: /Transactions \(8\)/ })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Portfolio summary' })).toContainText('Total balance')
    await expect(page.getByRole('region', { name: 'Holdings' }).locator('tbody tr')).toHaveCount(5)
  })

  test('adds a buy and blocks overselling', async ({ page }) => {
    await page.goto('/portfolio')
    await page.getByRole('button', { name: 'Add transaction' }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Add transaction' })

    await dialog.getByLabel('Coin', { exact: true }).selectOption({ label: 'Solana (SOL)' })
    await dialog.getByLabel('Quantity').fill('10')
    await dialog.getByLabel('Price per coin (USD)').fill('50')
    await expect(dialog.getByText('$500.00')).toBeVisible() // live total preview
    await dialog.getByRole('button', { name: 'Add buy' }).click()
    await expect(page.getByText('Transaction added.')).toBeVisible()

    // Try to sell more than we hold
    await page.getByRole('button', { name: 'Add transaction' }).first().click()
    await dialog.getByRole('radio', { name: 'Sell' }).click()
    await dialog.getByLabel('Coin', { exact: true }).selectOption({ label: 'Solana (SOL)' })
    await expect(dialog.getByText('Available: 10 SOL')).toBeVisible()
    await dialog.getByLabel('Quantity').fill('15')
    await dialog.getByRole('button', { name: 'Add sell' }).click()
    await expect(dialog.getByText(/Not enough SOL: only 10 held/)).toBeVisible()

    // "Max" fills the available amount and the sale goes through
    await dialog.getByRole('button', { name: 'Max' }).click()
    await dialog.getByRole('button', { name: 'Add sell' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText('All positions are closed.')).toBeVisible()
  })

  test('persists across reloads', async ({ page }) => {
    await page.goto('/portfolio?demo=1')
    await expect(page.getByRole('heading', { name: /Transactions \(8\)/ })).toBeVisible()
    await expect(page).toHaveURL('/portfolio')
    await page.reload()
    await expect(page.getByRole('heading', { name: /Transactions \(8\)/ })).toBeVisible()
  })

  test('prevents deleting a buy that a later sale depends on', async ({ page }) => {
    await page.goto('/portfolio?demo=1')
    await page.getByRole('button', { name: 'Delete buy of Ethereum on 2026-03-11' }).click()
    await expect(page.getByText(/Cannot delete: a later sale of ETH depends on this purchase/)).toBeVisible()

    await page.getByRole('button', { name: 'Delete sell of Ethereum on 2026-08-05' }).click()
    await expect(page.getByText('Transaction deleted.')).toBeVisible()
    await expect(page.getByRole('heading', { name: /Transactions \(7\)/ })).toBeVisible()
  })

  test('exports and re-imports JSON', async ({ page }) => {
    await page.goto('/portfolio?demo=1')
    await expect(page.getByRole('heading', { name: /Transactions \(8\)/ })).toBeVisible()

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export' }).click()])
    expect(download.suggestedFilename()).toMatch(/^finboard-portfolio-\d{4}-\d{2}-\d{2}\.json$/)
    const exported = JSON.parse(await readFile((await download.path())!, 'utf8'))
    expect(exported.version).toBe(1)
    expect(exported.transactions).toHaveLength(8)

    await page.getByRole('button', { name: 'Clear all' }).click()
    await expect(page.getByRole('heading', { name: 'Your portfolio is empty' })).toBeVisible()

    await page.locator('input[type="file"]').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(exported)),
    })
    await expect(page.getByText('Imported 8 transactions.')).toBeVisible()
  })

  test('shows a readable error for an invalid import file', async ({ page }) => {
    await page.goto('/portfolio')
    await page.locator('input[type="file"]').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"transactions":[{"coinId":"bitcoin","type":"sell","quantity":1,"price":1,"date":"2026-01-01"}]}'),
    })
    await expect(page.getByText(/exceeds holdings/)).toBeVisible()
  })
})
