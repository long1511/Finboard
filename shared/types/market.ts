/**
 * Domain types shared by the server (API routes) and the app (pages/components).
 * The server maps raw CoinGecko responses into these shapes, so the UI never
 * depends on the third-party format directly.
 */

export interface CoinMarket {
  id: string
  symbol: string
  name: string
  image: string
  rank: number | null
  price: number
  marketCap: number | null
  volume24h: number | null
  high24h: number | null
  low24h: number | null
  change1h: number | null
  change24h: number | null
  change7d: number | null
  circulatingSupply: number | null
  maxSupply: number | null
  ath: number | null
  athChangePct: number | null
  /** 7-day price history, downsampled for a lightweight sparkline */
  sparkline: number[]
  lastUpdated: string | null
}

export interface CoinDetail extends CoinMarket {
  change30d: number | null
  change1y: number | null
  totalSupply: number | null
  fullyDilutedValuation: number | null
  athDate: string | null
  atl: number | null
  atlDate: string | null
  description: string
  homepage: string | null
  categories: string[]
  genesisDate: string | null
}

export interface GlobalStats {
  totalMarketCap: number
  totalVolume: number
  marketCapChange24h: number | null
  btcDominance: number | null
  ethDominance: number | null
  activeCoins: number
  updatedAt: number | null
}

export interface PricePoint {
  /** Unix timestamp in ms */
  t: number
  /** Price in USD */
  p: number
}

export interface CoinPrice {
  price: number
  change24h: number | null
}

/** Minimal coin info used by the transaction form's coin picker */
export interface CoinOption {
  id: string
  symbol: string
  name: string
  image?: string
  price: number | null
}

export const CHART_DAYS = ['1', '7', '30', '90', '365'] as const
export type ChartDays = (typeof CHART_DAYS)[number]
