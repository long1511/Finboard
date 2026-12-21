import type { CoinPrice } from '#shared/types/market'

/** GET /api/prices?ids=bitcoin,ethereum — current USD price and 24h change per coin. */
export default defineEventHandler(async (event) => {
  const ids = parseIds(getQuery(event).ids)
  if (!ids) {
    // Nothing to look up: answer without calling the upstream API
    return { data: {} as Record<string, CoinPrice>, meta: { source: 'live' as const, fetchedAt: new Date().toISOString() } }
  }
  return withFallback(event, () => fetchPrices(ids), () => fallbackPrices(ids))
})
