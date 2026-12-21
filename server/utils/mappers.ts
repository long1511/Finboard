/**
 * Maps raw CoinGecko payloads to our own domain types (shared/types/market.ts).
 * Pure functions: easy to unit test against the snapshot files in server/data.
 */
import type { CoinDetail, CoinMarket, GlobalStats, PricePoint } from '#shared/types/market'
import { downsample } from '#shared/utils/chart'

type Num = number | null | undefined

export interface RawMarket {
  id: string
  symbol: string
  name: string
  image: string
  current_price: Num
  market_cap: Num
  market_cap_rank: Num
  total_volume: Num
  high_24h: Num
  low_24h: Num
  price_change_percentage_1h_in_currency?: Num
  price_change_percentage_24h_in_currency?: Num
  price_change_percentage_24h?: Num
  price_change_percentage_7d_in_currency?: Num
  circulating_supply: Num
  max_supply: Num
  ath: Num
  ath_change_percentage: Num
  sparkline_in_7d?: { price: number[] } | null
  last_updated: string | null
}

export interface RawGlobal {
  data: {
    active_cryptocurrencies: number
    total_market_cap: Record<string, number>
    total_volume: Record<string, number>
    market_cap_percentage: Record<string, number>
    market_cap_change_percentage_24h_usd: Num
    updated_at: Num
  }
}

type CurrencyMap = Record<string, number | null> | null | undefined

export interface RawCoinDetail {
  id: string
  symbol: string
  name: string
  market_cap_rank: Num
  categories?: (string | null)[]
  genesis_date?: string | null
  description?: { en?: string }
  links?: { homepage?: string[] }
  image?: { large?: string, small?: string, thumb?: string }
  last_updated?: string | null
  market_data: {
    current_price: CurrencyMap
    market_cap: CurrencyMap
    total_volume: CurrencyMap
    high_24h: CurrencyMap
    low_24h: CurrencyMap
    fully_diluted_valuation: CurrencyMap
    ath: CurrencyMap
    ath_change_percentage: CurrencyMap
    ath_date: Record<string, string> | null | undefined
    atl: CurrencyMap
    atl_date: Record<string, string> | null | undefined
    price_change_percentage_1h_in_currency: CurrencyMap
    price_change_percentage_24h: Num
    price_change_percentage_7d: Num
    price_change_percentage_30d: Num
    price_change_percentage_1y: Num
    circulating_supply: Num
    total_supply: Num
    max_supply: Num
  }
}

export interface RawChart {
  prices: [number, number][]
}

export const SPARKLINE_POINTS = 42
export const CHART_POINTS = 240

const num = (value: Num): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null)

/** Chart values only need ~6 significant digits; trimming them shrinks the SSR payload noticeably */
const trim = (value: number) => Number(value.toPrecision(6))
const usd = (map: CurrencyMap): number | null => num(map?.usd)

export function mapMarket(raw: RawMarket): CoinMarket {
  const prices = (raw.sparkline_in_7d?.price ?? []).filter(p => Number.isFinite(p))
  const sparkline = downsample(prices.map((p, i) => ({ t: i, p })), SPARKLINE_POINTS).map(pt => trim(pt.p))

  return {
    id: raw.id,
    symbol: raw.symbol,
    name: raw.name,
    image: raw.image,
    rank: num(raw.market_cap_rank),
    price: num(raw.current_price) ?? 0,
    marketCap: num(raw.market_cap),
    volume24h: num(raw.total_volume),
    high24h: num(raw.high_24h),
    low24h: num(raw.low_24h),
    change1h: num(raw.price_change_percentage_1h_in_currency),
    change24h: num(raw.price_change_percentage_24h_in_currency) ?? num(raw.price_change_percentage_24h),
    change7d: num(raw.price_change_percentage_7d_in_currency),
    circulatingSupply: num(raw.circulating_supply),
    maxSupply: num(raw.max_supply),
    ath: num(raw.ath),
    athChangePct: num(raw.ath_change_percentage),
    sparkline,
    lastUpdated: raw.last_updated,
  }
}

export function mapGlobal(raw: RawGlobal): GlobalStats {
  const d = raw.data
  return {
    totalMarketCap: d.total_market_cap.usd ?? 0,
    totalVolume: d.total_volume.usd ?? 0,
    marketCapChange24h: num(d.market_cap_change_percentage_24h_usd),
    btcDominance: num(d.market_cap_percentage.btc),
    ethDominance: num(d.market_cap_percentage.eth),
    activeCoins: d.active_cryptocurrencies,
    updatedAt: num(d.updated_at),
  }
}

/**
 * CoinGecko descriptions contain HTML links. We render them as plain text
 * (never v-html), which removes any XSS risk from third-party content.
 */
export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, '\'')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function mapCoinDetail(raw: RawCoinDetail): CoinDetail {
  const m = raw.market_data
  return {
    id: raw.id,
    symbol: raw.symbol,
    name: raw.name,
    image: raw.image?.large ?? raw.image?.small ?? '',
    rank: num(raw.market_cap_rank),
    price: usd(m.current_price) ?? 0,
    marketCap: usd(m.market_cap),
    volume24h: usd(m.total_volume),
    high24h: usd(m.high_24h),
    low24h: usd(m.low_24h),
    change1h: usd(m.price_change_percentage_1h_in_currency),
    change24h: num(m.price_change_percentage_24h),
    change7d: num(m.price_change_percentage_7d),
    change30d: num(m.price_change_percentage_30d),
    change1y: num(m.price_change_percentage_1y),
    circulatingSupply: num(m.circulating_supply),
    totalSupply: num(m.total_supply),
    maxSupply: num(m.max_supply),
    fullyDilutedValuation: usd(m.fully_diluted_valuation),
    ath: usd(m.ath),
    athChangePct: usd(m.ath_change_percentage),
    athDate: m.ath_date?.usd ?? null,
    atl: usd(m.atl),
    atlDate: m.atl_date?.usd ?? null,
    sparkline: [],
    lastUpdated: raw.last_updated ?? null,
    description: stripHtml(raw.description?.en ?? ''),
    homepage: raw.links?.homepage?.find(url => !!url) ?? null,
    categories: (raw.categories ?? []).filter((c): c is string => !!c).slice(0, 6),
    genesisDate: raw.genesis_date ?? null,
  }
}

/** Builds a minimal detail object from a market row (used by the offline fallback). */
export function coinDetailFromMarket(m: CoinMarket): CoinDetail {
  return {
    ...m,
    change30d: null,
    change1y: null,
    totalSupply: null,
    fullyDilutedValuation: null,
    athDate: null,
    atl: null,
    atlDate: null,
    description: '',
    homepage: null,
    categories: [],
    genesisDate: null,
  }
}

export function mapChart(raw: RawChart, maxPoints = CHART_POINTS): PricePoint[] {
  const points = (raw.prices ?? [])
    .filter(([t, p]) => Number.isFinite(t) && Number.isFinite(p))
    .map(([t, p]) => ({ t: Math.round(t), p }))
  return downsample(points, maxPoints).map(pt => ({ t: pt.t, p: Number(pt.p.toPrecision(8)) }))
}
