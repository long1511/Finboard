/**
 * Starts the production server for Lighthouse CI in a deterministic mode:
 * CoinGecko is unreachable (bundled snapshot is served) and the live WebSocket is off,
 * so scores do not depend on network conditions or third-party rate limits.
 */
process.env.PORT ??= '3220'
process.env.HOST ??= '127.0.0.1'
process.env.NUXT_COINGECKO_BASE_URL ??= 'http://127.0.0.1:9/offline'
process.env.NUXT_PUBLIC_LIVE_UPDATES ??= 'false'
process.env.NUXT_PUBLIC_REFRESH_INTERVAL ??= '0'

console.log(`Audit server starting on http://${process.env.HOST}:${process.env.PORT}`)
await import('../.output/server/index.mjs')
