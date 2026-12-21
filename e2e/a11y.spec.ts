import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/** Automated WCAG 2.1 A/AA audit (axe-core) of every page, in light and dark mode. */
const pages = [
  { name: 'markets', path: '/' },
  { name: 'coin', path: '/coins/bitcoin' },
  { name: 'portfolio', path: '/portfolio?demo=1' },
  { name: 'watchlist', path: '/watchlist' },
  { name: 'about', path: '/about' },
]

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme })

    for (const { name, path } of pages) {
      test(`${name} has no WCAG A/AA violations`, async ({ page }) => {
        await page.goto(path)
        await page.waitForLoadState('networkidle')
        // Wait for client-only content (portfolio data, charts) to settle
        await page.waitForTimeout(500)

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()

        const summary = results.violations.map(v => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(' ')}`)
        expect(summary).toEqual([])
      })
    }
  })
}
