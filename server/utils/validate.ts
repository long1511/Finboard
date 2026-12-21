import { createError } from 'h3'
import { CHART_DAYS, type ChartDays } from '#shared/types/market'

const COIN_ID = /^[a-z0-9-]{1,100}$/

/** Parses an integer query param and clamps it to [min, max]. Invalid input -> fallback. */
export function intParam(value: unknown, { min, max, fallback }: { min: number, max: number, fallback: number }): number {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN
  if (!Number.isInteger(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

export function assertCoinId(value: unknown): string {
  if (typeof value !== 'string' || !COIN_ID.test(value)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid coin id' })
  }
  return value
}

/** "bitcoin, ethereum,bitcoin" -> "bitcoin,ethereum" (validated, de-duplicated, sorted for stable cache keys) */
export function parseIds(value: unknown, max = 100): string {
  if (value == null || value === '') return ''
  if (typeof value !== 'string') throw createError({ statusCode: 400, statusMessage: 'ids must be a comma-separated string' })
  const ids = [...new Set(value.split(',').map(s => s.trim()).filter(Boolean))].sort()
  if (ids.length > max) throw createError({ statusCode: 400, statusMessage: `At most ${max} ids are allowed` })
  for (const id of ids) assertCoinId(id)
  return ids.join(',')
}

export function parseChartDays(value: unknown): ChartDays {
  if (value === undefined || value === '') return '7'
  if (typeof value === 'string' && (CHART_DAYS as readonly string[]).includes(value)) return value as ChartDays
  throw createError({ statusCode: 400, statusMessage: `days must be one of ${CHART_DAYS.join(', ')}` })
}
