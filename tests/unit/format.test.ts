import { describe, expect, it } from 'vitest'
import {
  EMPTY,
  formatCompactCurrency,
  formatPercent,
  formatPrice,
  formatQuantity,
  formatRelativeTime,
  formatSignedCurrency,
  priceDecimals,
  toDateInputValue,
} from '#shared/utils/format'

describe('priceDecimals', () => {
  it.each([
    [46387, 2],
    [1, 2],
    [0.777, 4],
    [0.01, 4],
    [0.0000123, 7],
    [0, 2],
  ])('%f -> %i decimals', (value, expected) => {
    expect(priceDecimals(value)).toBe(expected)
  })
})

describe('formatPrice', () => {
  it('adapts precision to the magnitude', () => {
    expect(formatPrice(46387)).toBe('$46,387.00')
    expect(formatPrice(0.776979)).toBe('$0.7770')
    expect(formatPrice(0.0000123456)).toBe('$0.0000123')
  })

  it('returns a dash for missing values', () => {
    expect(formatPrice(null)).toBe(EMPTY)
    expect(formatPrice(undefined)).toBe(EMPTY)
    expect(formatPrice(Number.NaN)).toBe(EMPTY)
  })
})

describe('formatCompactCurrency', () => {
  it('uses K/M/B/T suffixes', () => {
    expect(formatCompactCurrency(1_234_567_890_000)).toBe('$1.23T')
    expect(formatCompactCurrency(45_600_000)).toBe('$45.6M')
  })
})

describe('formatPercent', () => {
  it('adds a plus sign for gains by default', () => {
    expect(formatPercent(3.456)).toBe('+3.46%')
    expect(formatPercent(-1.2)).toBe('-1.20%')
    expect(formatPercent(3.456, { signed: false, digits: 1 })).toBe('3.5%')
  })

  it('never prints negative zero', () => {
    expect(formatPercent(-0.001)).toBe('0.00%')
  })
})

describe('formatSignedCurrency', () => {
  it('prefixes the sign before the currency symbol', () => {
    expect(formatSignedCurrency(1234.5)).toBe('+$1,234.50')
    expect(formatSignedCurrency(-80)).toBe('-$80.00')
    expect(formatSignedCurrency(0)).toBe('$0.00')
  })
})

describe('formatQuantity', () => {
  it('keeps up to 8 decimals', () => {
    expect(formatQuantity(0.123456789)).toBe('0.12345679')
    expect(formatQuantity(1500)).toBe('1,500')
  })
})

describe('formatRelativeTime', () => {
  const now = 1_000_000_000
  it.each([
    [now - 2_000, 'just now'],
    [now - 42_000, '42s ago'],
    [now - 5 * 60_000, '5m ago'],
    [now - 3 * 3_600_000, '3h ago'],
    [now - 2 * 86_400_000, '2d ago'],
  ])('%i -> %s', (from, expected) => {
    expect(formatRelativeTime(from, now)).toBe(expected)
  })
})

describe('toDateInputValue', () => {
  it('formats as YYYY-MM-DD in local time', () => {
    expect(toDateInputValue(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
