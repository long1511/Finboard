/** GET /api/coins/:id — full details of one coin. */
export default defineEventHandler(async (event) => {
  const id = assertCoinId(getRouterParam(event, 'id'))
  return withFallback(event, () => fetchCoin(id), () => fallbackCoin(id))
})
