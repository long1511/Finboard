/**
 * Offline fallback built from real CoinGecko snapshots (server/data/*.json).
 * Keeps the app usable when the free API is rate limited or unreachable,
 * and makes demos independent of network conditions.
 */
import type { CoinDetail, CoinMarket, CoinPrice, GlobalStats, PricePoint } from '#shared/types/market'
import { downsample } from '#shared/utils/chart'
import marketsSnapshot from '../data/markets.json'
import globalSnapshot from '../data/global.json'
import bitcoinSnapshot from '../data/coin-bitcoin.json'
import bitcoinChartSnapshot from '../data/chart-bitcoin-30d.json'
import type { RawChart, RawCoinDetail, RawGlobal, RawMarket } from './mappers'
import { CHART_POINTS, coinDetailFromMarket, mapChart, mapCoinDetail, mapGlobal, mapMarket } from './mappers'

const DAY_MS = 86_400_000

let marketsCache: CoinMarket[] | undefined
function snapshotMarkets(): CoinMarket[] {
  marketsCache ??= (marketsSnapshot as unknown as RawMarket[]).map(mapMarket)
  return marketsCache
}

export function fallbackMarkets(page: number, perPage: number, ids: string): CoinMarket[] {
  const all = snapshotMarkets()
  if (ids) {
    const wanted = new Set(ids.split(','))
    return all.filter(c => wanted.has(c.id))
  }
  return all.slice((page - 1) * perPage, page * perPage)
}

export function fallbackGlobal(): GlobalStats {
  return mapGlobal(globalSnapshot as unknown as RawGlobal)
}

export function fallbackCoin(id: string): CoinDetail {
  if (id === 'bitcoin') return mapCoinDetail(bitcoinSnapshot as unknown as RawCoinDetail)
  const market = snapshotMarkets().find(c => c.id === id)
  if (!market) throw new Error(`No snapshot for coin "${id}"`)
  return coinDetailFromMarket(market)
}

export function fallbackChart(id: string, days: string, now = Date.now()): PricePoint[] {
  if (id === 'bitcoin') {
    const all = mapChart(bitcoinChartSnapshot as unknown as RawChart, Number.POSITIVE_INFINITY)
    const last = all[all.length - 1]?.t ?? now
    const from = last - Number(days) * DAY_MS
    return downsample(all.filter(p => p.t >= from), CHART_POINTS)
  }
  // Other coins: rebuild a 7-day series from the sparkline in the market snapshot
  const market = snapshotMarkets().find(c => c.id === id)
  if (!market || market.sparkline.length < 2) throw new Error(`No chart snapshot for coin "${id}"`)
  const step = (7 * DAY_MS) / (market.sparkline.length - 1)
  const start = now - 7 * DAY_MS
  return market.sparkline.map((p, i) => ({ t: Math.round(start + i * step), p }))
}

export function fallbackPrices(ids: string): Record<string, CoinPrice> {
  const wanted = new Set(ids.split(','))
  const result: Record<string, CoinPrice> = {}
  for (const coin of snapshotMarkets()) {
    if (wanted.has(coin.id)) result[coin.id] = { price: coin.price, change24h: coin.change24h }
  }
  return result
}
