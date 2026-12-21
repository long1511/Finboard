import { computed, onScopeDispose, readonly, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { matchQuotes, type LiveQuote, type LiveStatus, type LiveTick } from '#shared/utils/live'
import { LivePriceClient } from '~/utils/live-client'

/*
 * Module-level singletons (client only): every page and component shares
 * one WebSocket connection and one tick store.
 */
const ticks = shallowRef<Record<string, LiveTick>>({})
const status = ref<LiveStatus>('idle')
let client: LivePriceClient | null = null

/** Close the socket when the tab has been hidden for a while; reconnect when it is visible again. */
const HIDDEN_GRACE_MS = 30_000

function getClient(url: string): LivePriceClient {
  if (client) return client

  client = new LivePriceClient({
    url,
    onTicks(batch) {
      // One reactive update per batch (not per message)
      const next = { ...ticks.value }
      for (const [symbol, tick] of batch) next[symbol] = tick
      ticks.value = next
    },
    onStatus(value) {
      status.value = value
    },
  })

  let hiddenTimer: ReturnType<typeof setTimeout> | undefined
  document.addEventListener('visibilitychange', () => {
    clearTimeout(hiddenTimer)
    if (document.hidden) hiddenTimer = setTimeout(() => client?.pause(), HIDDEN_GRACE_MS)
    else client?.resume()
  })

  return client
}

/**
 * Realtime prices for a list of coins.
 * `coins` carries the reference (CoinGecko) price used to validate each live match.
 * Safe to call during SSR: it simply returns no quotes on the server.
 */
export function useLiveQuotes(coins: MaybeRefOrGetter<readonly { id: string, symbol: string, price: number | null }[]>) {
  const config = useRuntimeConfig()
  const enabled = import.meta.client && config.public.liveUpdates !== false && !!config.public.liveWsUrl

  if (enabled) {
    let unsubscribe: (() => void) | undefined
    const symbolsKey = computed(() => [...new Set(toValue(coins).map(c => c.symbol.toLowerCase()))].sort().join(','))

    watch(symbolsKey, (key) => {
      // Subscribe to the new set before releasing the old one, so shared streams stay open
      const next = key ? getClient(config.public.liveWsUrl).subscribe(key.split(',')) : undefined
      unsubscribe?.()
      unsubscribe = next
    }, { immediate: true })

    onScopeDispose(() => unsubscribe?.())
  }

  // `previous` lets an implausible tick keep the last good quote (see matchQuotes)
  let previous: Record<string, LiveQuote> = {}
  const quotes = computed<Record<string, LiveQuote>>(() => {
    if (!enabled) return {}
    previous = matchQuotes(toValue(coins), ticks.value, previous)
    return previous
  })
  const liveCount = computed(() => Object.keys(quotes.value).length)

  return { quotes, liveCount, status: readonly(status), enabled }
}
