/**
 * Realtime price helpers (Binance public market-data WebSocket).
 * Pure functions only, so they are unit tested without a network.
 */
import type { CoinMarket } from '../types/market'

export interface LiveTick {
  /** Lower-case coin symbol, e.g. "btc" */
  symbol: string
  price: number
  /** Rolling 24h change in %, computed from the 24h open price */
  change24h: number | null
  /** Event time (ms) */
  time: number
}

export interface LiveQuote {
  price: number
  change24h: number | null
  time: number
}

export type LiveStatus = 'idle' | 'connecting' | 'live' | 'reconnecting'

/** Prices are quoted against USDT, which tracks USD closely */
export const QUOTE_ASSET = 'usdt'

const SYMBOL_PATTERN = /^[a-z0-9]{2,15}$/

/** "BTC" -> "btcusdt@miniTicker". Returns null for symbols that cannot have a USDT pair. */
export function toStreamName(symbol: string): string | null {
  const s = symbol.toLowerCase()
  if (!SYMBOL_PATTERN.test(s) || s === QUOTE_ASSET) return null
  return `${s}${QUOTE_ASSET}@miniTicker`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Parses a 24h mini-ticker event, either bare or wrapped in the combined-stream
 * envelope `{ stream, data }`. Returns null for anything else (subscription acks, errors).
 */
export function parseMiniTicker(raw: unknown): LiveTick | null {
  const data = isRecord(raw) && isRecord(raw.data) ? raw.data : raw
  if (!isRecord(data) || data.e !== '24hrMiniTicker' || typeof data.s !== 'string') return null

  const pair = data.s.toLowerCase()
  if (!pair.endsWith(QUOTE_ASSET) || pair.length <= QUOTE_ASSET.length) return null

  const price = Number(data.c)
  const open = Number(data.o)
  if (!Number.isFinite(price) || price <= 0) return null

  return {
    symbol: pair.slice(0, -QUOTE_ASSET.length),
    price,
    change24h: Number.isFinite(open) && open > 0 ? ((price - open) / open) * 100 : null,
    time: Number(data.E) || Date.now(),
  }
}

/**
 * Different coins can share a ticker symbol (CoinGecko lists thousands of coins,
 * Binance only some). A live price is trusted only if it is close to the reference
 * price we already have for that coin, so a wrong match is never displayed.
 */
export function isPlausiblePrice(live: number, reference: number | null | undefined, tolerance = 0.15): boolean {
  if (reference == null || !(reference > 0) || !(live > 0)) return false
  return Math.abs(live - reference) / reference <= tolerance
}

/**
 * Live quotes for a list of coins, keyed by coin id (only plausible matches).
 * When the latest tick is implausible (a glitch, or a different coin with the same
 * ticker), the previous good quote is kept instead of falling back to the
 * reference price, so the UI never jumps backwards.
 */
export function matchQuotes(
  coins: readonly { id: string, symbol: string, price: number | null }[],
  ticks: Readonly<Record<string, LiveTick>>,
  previous: Readonly<Record<string, LiveQuote>> = {},
): Record<string, LiveQuote> {
  const result: Record<string, LiveQuote> = {}
  for (const coin of coins) {
    const tick = ticks[coin.symbol.toLowerCase()]
    if (tick && isPlausiblePrice(tick.price, coin.price)) {
      result[coin.id] = { price: tick.price, change24h: tick.change24h, time: tick.time }
      continue
    }
    const last = previous[coin.id]
    if (last && isPlausiblePrice(last.price, coin.price)) result[coin.id] = last
  }
  return result
}

/** Returns the list with live price / 24h change applied (new objects only where something changed). */
export function applyLiveQuotes<T extends Pick<CoinMarket, 'id' | 'price' | 'change24h'>>(
  coins: readonly T[],
  quotes: Readonly<Record<string, LiveQuote>>,
): T[] {
  return coins.map((coin) => {
    const quote = quotes[coin.id]
    if (!quote) return coin
    return { ...coin, price: quote.price, change24h: quote.change24h ?? coin.change24h }
  })
}

/**
 * Exponential backoff with "equal jitter": 1s, 2s, 4s... capped at `max`,
 * randomised so that many clients do not reconnect at the same moment.
 */
export function backoffDelay(
  attempt: number,
  { base = 1_000, max = 30_000, random = Math.random }: { base?: number, max?: number, random?: () => number } = {},
): number {
  const exp = Math.min(max, base * 2 ** Math.max(0, attempt))
  return Math.round(exp / 2 + random() * (exp / 2))
}
