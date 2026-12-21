import type { H3Event } from 'h3'
import type { ApiResponse } from '#shared/types/api'

function statusOf(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null) {
    const e = error as { statusCode?: number, status?: number, response?: { status?: number } }
    return e.statusCode ?? e.status ?? e.response?.status
  }
  return undefined
}

/**
 * Runs the live fetcher; if the upstream API fails (timeout, 429, 5xx),
 * serves the bundled snapshot instead and flags it in `meta.source`.
 * A real 404 from upstream is passed through as a 404.
 */
export async function withFallback<T>(
  event: H3Event,
  live: () => Promise<T>,
  fallback: () => T,
): Promise<ApiResponse<T>> {
  try {
    const data = await live()
    return { data, meta: { source: 'live', fetchedAt: new Date().toISOString() } }
  }
  catch (error) {
    if (statusOf(error) === 404) {
      throw createError({ statusCode: 404, statusMessage: 'Not found' })
    }
    console.warn(`[api] ${event.path}: upstream failed (${statusOf(error) ?? (error as Error).message}), serving snapshot`)
    try {
      const data = fallback()
      setResponseHeader(event, 'x-data-source', 'fallback')
      return { data, meta: { source: 'fallback', fetchedAt: new Date().toISOString() } }
    }
    catch {
      throw createError({ statusCode: 503, statusMessage: 'Market data is temporarily unavailable. Please try again shortly.' })
    }
  }
}
