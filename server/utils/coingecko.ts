import type { CoinPrice } from '#shared/types/market'
import type { RawChart, RawCoinDetail, RawGlobal, RawMarket } from './mappers'
import { mapChart, mapCoinDetail, mapGlobal, mapMarket } from './mappers'

type Query = Record<string, string | number | boolean | undefined>

/** Thin wrapper around $fetch with base URL, optional API key, timeout and one retry. */
export async function coingecko<T>(path: string, query: Query = {}): Promise<T> {
  const config = useRuntimeConfig()
  const headers: Record<string, string> = { accept: 'application/json' }
  if (config.coingeckoApiKey) headers['x-cg-demo-api-key'] = config.coingeckoApiKey

  return await $fetch<T>(path, {
    baseURL: config.coingeckoBaseUrl,
    query,
    headers,
    timeout: 8_000,
    retry: 1,
    retryDelay: 500,
  })
}

/*
 * Cached fetchers (Nitro storage). The free CoinGecko plan allows ~30 calls/min,
 * so every upstream call is cached and shared by all visitors.
 * swr: true -> serve the cached value instantly and refresh it in the background.
 * Errors are never cached, so the route-level fallback can take over.
 */

export const fetchMarkets = defineCachedFunction(
  async (page: number, perPage: number, ids: string) => {
    const raw = await coingecko<RawMarket[]>('/coins/markets', {
      vs_currency: 'usd',
      order: 'market_cap_desc',
      per_page: perPage,
      page,
      ids: ids || undefined,
      sparkline: true,
      price_change_percentage: '1h,24h,7d',
    })
    return raw.map(mapMarket)
  },
  { name: 'markets', maxAge: 60, swr: true, getKey: (page: number, perPage: number, ids: string) => `${page}:${perPage}:${ids}` },
)

export const fetchGlobal = defineCachedFunction(
  async () => mapGlobal(await coingecko<RawGlobal>('/global')),
  { name: 'global', maxAge: 120, swr: true, getKey: () => 'global' },
)

export const fetchCoin = defineCachedFunction(
  async (id: string) => {
    const raw = await coingecko<RawCoinDetail>(`/coins/${encodeURIComponent(id)}`, {
      localization: false,
      tickers: false,
      community_data: false,
      developer_data: false,
      sparkline: false,
    })
    return mapCoinDetail(raw)
  },
  { name: 'coin', maxAge: 120, swr: true, getKey: (id: string) => id },
)

export const fetchChart = defineCachedFunction(
  async (id: string, days: string) => {
    const raw = await coingecko<RawChart>(`/coins/${encodeURIComponent(id)}/market_chart`, { vs_currency: 'usd', days })
    return mapChart(raw)
  },
  // Longer ranges change slowly, so they can be cached longer
  { name: 'chart', maxAge: 300, swr: true, getKey: (id: string, days: string) => `${id}:${days}` },
)

export const fetchPrices = defineCachedFunction(
  async (ids: string) => {
    const raw = await coingecko<Record<string, { usd?: number, usd_24h_change?: number }>>('/simple/price', {
      ids,
      vs_currencies: 'usd',
      include_24hr_change: true,
    })
    const result: Record<string, CoinPrice> = {}
    for (const [id, value] of Object.entries(raw)) {
      if (typeof value.usd === 'number') result[id] = { price: value.usd, change24h: value.usd_24h_change ?? null }
    }
    return result
  },
  { name: 'prices', maxAge: 30, swr: true, getKey: (ids: string) => ids },
)
