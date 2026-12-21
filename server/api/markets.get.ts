/**
 * GET /api/markets?page=1&perPage=50&ids=bitcoin,ethereum
 * Top coins by market cap with price changes and a 7-day sparkline.
 */
export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const page = intParam(query.page, { min: 1, max: 20, fallback: 1 })
  const perPage = intParam(query.perPage, { min: 10, max: 100, fallback: 50 })
  const ids = parseIds(query.ids)

  return withFallback(
    event,
    () => fetchMarkets(page, perPage, ids),
    () => fallbackMarkets(page, perPage, ids),
  )
})
