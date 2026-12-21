import type { CoinMarket } from '../types/market'

export type SortKey = 'rank' | 'name' | 'price' | 'change1h' | 'change24h' | 'change7d' | 'marketCap' | 'volume24h'
export type SortDir = 'asc' | 'desc'

export interface SortState {
  key: SortKey
  dir: SortDir
}

/** Returns a new sorted array. Missing values (null) always go last, whatever the direction. */
export function sortMarkets(list: readonly CoinMarket[], key: SortKey, dir: SortDir): CoinMarket[] {
  const factor = dir === 'asc' ? 1 : -1
  return [...list].sort((a, b) => {
    if (key === 'name') return a.name.localeCompare(b.name) * factor
    const av = a[key]
    const bv = b[key]
    if (av == null && bv == null) return 0
    if (av == null) return 1
    if (bv == null) return -1
    return (av - bv) * factor
  })
}

/** Case-insensitive match on name or ticker symbol */
export function filterMarkets(list: readonly CoinMarket[], query: string): CoinMarket[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...list]
  return list.filter(coin => coin.name.toLowerCase().includes(q) || coin.symbol.toLowerCase().includes(q))
}

/**
 * Clicking the same column flips the direction; clicking a new column starts
 * with the most useful direction (rank/name ascending, numbers descending).
 */
export function nextSort(current: SortState, key: SortKey): SortState {
  if (current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  return { key, dir: key === 'rank' || key === 'name' ? 'asc' : 'desc' }
}
