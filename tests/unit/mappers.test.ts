import { describe, expect, it } from 'vitest'
import markets from '../../server/data/markets.json'
import global from '../../server/data/global.json'
import bitcoin from '../../server/data/coin-bitcoin.json'
import chart from '../../server/data/chart-bitcoin-30d.json'
import {
  CHART_POINTS,
  SPARKLINE_POINTS,
  mapChart,
  mapCoinDetail,
  mapGlobal,
  mapMarket,
  stripHtml,
  type RawChart,
  type RawCoinDetail,
  type RawGlobal,
  type RawMarket,
} from '../../server/utils/mappers'

// Tests run against real CoinGecko snapshots, so a change in their format is caught here
describe('mapMarket', () => {
  const raw = (markets as unknown as RawMarket[])[0]!
  const coin = mapMarket(raw)

  it('maps the snake_case API shape to the domain model', () => {
    expect(coin.id).toBe('bitcoin')
    expect(coin.symbol).toBe('btc')
    expect(coin.price).toBe(raw.current_price)
    expect(coin.marketCap).toBe(raw.market_cap)
    expect(coin.change24h).toBe(raw.price_change_percentage_24h_in_currency)
  })

  it('downsamples the 7-day sparkline', () => {
    expect(raw.sparkline_in_7d!.price.length).toBeGreaterThan(SPARKLINE_POINTS)
    expect(coin.sparkline).toHaveLength(SPARKLINE_POINTS)
  })

  it('turns missing numbers into null instead of NaN/undefined', () => {
    const sparse = mapMarket({ ...raw, max_supply: null, price_change_percentage_1h_in_currency: undefined, sparkline_in_7d: null })
    expect(sparse.maxSupply).toBeNull()
    expect(sparse.change1h).toBeNull()
    expect(sparse.sparkline).toEqual([])
  })
})

describe('mapGlobal', () => {
  it('extracts USD totals and dominance', () => {
    const stats = mapGlobal(global as unknown as RawGlobal)
    expect(stats.totalMarketCap).toBeGreaterThan(0)
    expect(stats.btcDominance).toBeGreaterThan(0)
    expect(stats.btcDominance).toBeLessThan(100)
    expect(stats.activeCoins).toBeGreaterThan(1000)
  })
})

describe('mapCoinDetail', () => {
  const detail = mapCoinDetail(bitcoin as unknown as RawCoinDetail)

  it('maps market data in USD', () => {
    expect(detail.id).toBe('bitcoin')
    expect(detail.price).toBeGreaterThan(0)
    expect(detail.homepage).toMatch(/^https?:\/\//)
    expect(detail.categories.length).toBeLessThanOrEqual(6)
  })

  it('removes all HTML from the description', () => {
    expect(detail.description.length).toBeGreaterThan(100)
    expect(detail.description).not.toMatch(/<[^>]+>/)
  })
})

describe('mapChart', () => {
  it('converts tuples to points and downsamples', () => {
    const points = mapChart(chart as unknown as RawChart)
    expect(points).toHaveLength(CHART_POINTS)
    expect(points[0]).toEqual({ t: expect.any(Number), p: expect.any(Number) })
  })

  it('drops invalid tuples', () => {
    expect(mapChart({ prices: [[1, 2], [Number.NaN, 3], [4, Number.POSITIVE_INFINITY]] })).toEqual([{ t: 1, p: 2 }])
  })
})

describe('stripHtml', () => {
  it('removes tags and decodes common entities', () => {
    expect(stripHtml('<a href="x">Bitcoin</a> &amp; <b>Ether</b><br>next')).toBe('Bitcoin & Ether\nnext')
  })

  it('neutralises script tags', () => {
    expect(stripHtml('<script>alert(1)</script>ok')).toBe('alert(1)ok')
  })
})
