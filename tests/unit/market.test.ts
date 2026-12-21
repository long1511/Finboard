import { describe, expect, it } from 'vitest'
import type { CoinMarket } from '#shared/types/market'
import { filterMarkets, nextSort, sortMarkets } from '#shared/utils/market'

function coin(partial: Partial<CoinMarket>): CoinMarket {
  return {
    id: 'x', symbol: 'x', name: 'X', image: '', rank: 1, price: 1, marketCap: 1, volume24h: 1,
    high24h: null, low24h: null, change1h: null, change24h: null, change7d: null,
    circulatingSupply: null, maxSupply: null, ath: null, athChangePct: null, sparkline: [], lastUpdated: null,
    ...partial,
  }
}

const list = [
  coin({ id: 'bitcoin', symbol: 'btc', name: 'Bitcoin', rank: 1, price: 46000, change24h: 2 }),
  coin({ id: 'ethereum', symbol: 'eth', name: 'Ethereum', rank: 2, price: 1500, change24h: -3 }),
  coin({ id: 'solana', symbol: 'sol', name: 'Solana', rank: 7, price: 59, change24h: null }),
]

describe('sortMarkets', () => {
  it('sorts numbers in both directions without mutating the input', () => {
    expect(sortMarkets(list, 'price', 'asc').map(c => c.id)).toEqual(['solana', 'ethereum', 'bitcoin'])
    expect(sortMarkets(list, 'price', 'desc').map(c => c.id)).toEqual(['bitcoin', 'ethereum', 'solana'])
    expect(list[0]!.id).toBe('bitcoin')
  })

  it('always puts null values last', () => {
    expect(sortMarkets(list, 'change24h', 'desc').map(c => c.id)).toEqual(['bitcoin', 'ethereum', 'solana'])
    expect(sortMarkets(list, 'change24h', 'asc').map(c => c.id)).toEqual(['ethereum', 'bitcoin', 'solana'])
  })

  it('sorts names alphabetically', () => {
    expect(sortMarkets(list, 'name', 'desc').map(c => c.name)).toEqual(['Solana', 'Ethereum', 'Bitcoin'])
  })
})

describe('filterMarkets', () => {
  it('matches name or symbol, case-insensitive', () => {
    expect(filterMarkets(list, 'ETH').map(c => c.id)).toEqual(['ethereum'])
    expect(filterMarkets(list, 'sol').map(c => c.id)).toEqual(['solana'])
    expect(filterMarkets(list, '  ')).toHaveLength(3)
    expect(filterMarkets(list, 'doge')).toHaveLength(0)
  })
})

describe('nextSort', () => {
  it('flips direction on the same column', () => {
    expect(nextSort({ key: 'price', dir: 'desc' }, 'price')).toEqual({ key: 'price', dir: 'asc' })
  })

  it('starts numeric columns descending and rank/name ascending', () => {
    expect(nextSort({ key: 'rank', dir: 'asc' }, 'marketCap')).toEqual({ key: 'marketCap', dir: 'desc' })
    expect(nextSort({ key: 'price', dir: 'asc' }, 'name')).toEqual({ key: 'name', dir: 'asc' })
  })
})
