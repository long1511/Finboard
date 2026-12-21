import { STORAGE_KEYS, readJson, writeJson } from '~/utils/storage'
import { PORTFOLIO_SCHEMA_VERSION, usePortfolioStore } from '~/stores/portfolio'
import { useWatchlistStore } from '~/stores/watchlist'

/**
 * Loads portfolio + watchlist from localStorage and saves every change back.
 *
 * - Server-rendered pages: storage is read in onNuxtReady (after Vue has hydrated the
 *   SSR HTML), so the server markup and the first client render match exactly.
 * - Client-only pages (/portfolio, /watchlist): there is no server HTML to match, so
 *   storage is read immediately. Content shows on the first render (better LCP).
 * The `storage` listener keeps several open tabs in sync.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const portfolio = usePortfolioStore()
  const watchlist = useWatchlistStore()

  function init() {
    portfolio.hydrate(readJson(STORAGE_KEYS.portfolio))
    watchlist.hydrate(readJson(STORAGE_KEYS.watchlist))

    portfolio.$subscribe((_mutation, state) => {
      writeJson(STORAGE_KEYS.portfolio, { version: PORTFOLIO_SCHEMA_VERSION, transactions: state.transactions })
    })
    watchlist.$subscribe((_mutation, state) => {
      writeJson(STORAGE_KEYS.watchlist, state.ids)
    })

    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEYS.portfolio) portfolio.hydrate(readJson(STORAGE_KEYS.portfolio))
      if (event.key === STORAGE_KEYS.watchlist) watchlist.hydrate(readJson(STORAGE_KEYS.watchlist))
    })
  }

  if (nuxtApp.payload.serverRendered) onNuxtReady(init)
  else init()
})
