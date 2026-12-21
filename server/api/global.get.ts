/** GET /api/global — total market cap, volume and dominance. */
export default defineEventHandler(event => withFallback(event, () => fetchGlobal(), fallbackGlobal))
