import { describe, expect, it } from 'vitest'
import { assertCoinId, intParam, parseChartDays, parseIds } from '../../server/utils/validate'

describe('intParam', () => {
  const opts = { min: 1, max: 100, fallback: 50 }
  it.each([
    ['20', 20],
    ['0', 1],
    ['999', 100],
    ['abc', 50],
    ['1.5', 50],
    ['', 50],
    [undefined, 50],
    [['2', '3'], 50],
  ])('%s -> %i', (input, expected) => {
    expect(intParam(input, opts)).toBe(expected)
  })
})

describe('assertCoinId', () => {
  it('accepts CoinGecko-style ids', () => {
    expect(assertCoinId('usd-coin')).toBe('usd-coin')
  })

  it.each(['', 'Bitcoin', '../etc/passwd', 'a b', 'x'.repeat(101), 42])('rejects %s with 400', (value) => {
    expect(() => assertCoinId(value)).toThrow(expect.objectContaining({ statusCode: 400 }))
  })
})

describe('parseIds', () => {
  it('trims, de-duplicates and sorts for a stable cache key', () => {
    expect(parseIds(' solana,bitcoin,, bitcoin ')).toBe('bitcoin,solana')
    expect(parseIds(undefined)).toBe('')
  })

  it('rejects invalid ids and too many ids', () => {
    expect(() => parseIds('bitcoin,<script>')).toThrow()
    expect(() => parseIds(Array.from({ length: 101 }, (_, i) => `c${i}`).join(','))).toThrow(/At most 100/)
  })
})

describe('parseChartDays', () => {
  it('defaults to 7 and only allows known ranges', () => {
    expect(parseChartDays(undefined)).toBe('7')
    expect(parseChartDays('365')).toBe('365')
    expect(() => parseChartDays('2')).toThrow(expect.objectContaining({ statusCode: 400 }))
  })
})
