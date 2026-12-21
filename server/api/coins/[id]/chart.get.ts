/** GET /api/coins/:id/chart?days=7 — price history, downsampled to ~240 points. */
export default defineEventHandler(async (event) => {
  const id = assertCoinId(getRouterParam(event, 'id'))
  const days = parseChartDays(getQuery(event).days)
  return withFallback(event, () => fetchChart(id, days), () => fallbackChart(id, days))
})
