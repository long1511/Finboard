/** Envelope returned by every /api/* endpoint. */
export interface ApiMeta {
  /** `live` = fresh from CoinGecko, `fallback` = bundled snapshot (upstream down or rate limited) */
  source: 'live' | 'fallback'
  fetchedAt: string
}

export interface ApiResponse<T> {
  data: T
  meta: ApiMeta
}
