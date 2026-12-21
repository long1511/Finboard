import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyLiveQuotes,
  backoffDelay,
  isPlausiblePrice,
  matchQuotes,
  parseMiniTicker,
  toStreamName,
  type LiveTick,
} from '#shared/utils/live'
import { LivePriceClient, type SocketLike } from '~/utils/live-client'

const ticker = (s: string, c: string, o = c, E = 1) => ({ stream: `${s.toLowerCase()}@miniTicker`, data: { e: '24hrMiniTicker', E, s, c, o } })

describe('toStreamName', () => {
  it('builds USDT mini-ticker streams', () => {
    expect(toStreamName('BTC')).toBe('btcusdt@miniTicker')
  })

  it('skips the quote asset itself and invalid symbols', () => {
    expect(toStreamName('usdt')).toBeNull()
    expect(toStreamName('figr_heloc')).toBeNull()
    expect(toStreamName('x')).toBeNull()
  })
})

describe('parseMiniTicker', () => {
  it('parses the combined-stream envelope and computes the 24h change', () => {
    expect(parseMiniTicker(ticker('BTCUSDT', '110', '100', 42))).toEqual({ symbol: 'btc', price: 110, change24h: 10, time: 42 })
  })

  it('accepts a bare event', () => {
    expect(parseMiniTicker(ticker('ETHUSDT', '1500').data)?.symbol).toBe('eth')
  })

  it.each([
    [{ result: null, id: 1 }],
    [ticker('BTCEUR', '1')],
    [ticker('BTCUSDT', '0')],
    [ticker('BTCUSDT', 'abc')],
    [null],
    ['text'],
  ])('ignores %j', (raw) => {
    expect(parseMiniTicker(raw)).toBeNull()
  })
})

describe('isPlausiblePrice / matchQuotes', () => {
  it('accepts prices within the tolerance of the reference', () => {
    expect(isPlausiblePrice(105, 100)).toBe(true)
    expect(isPlausiblePrice(120, 100)).toBe(false)
    expect(isPlausiblePrice(100, null)).toBe(false)
  })

  it('ignores a ticker that belongs to a different coin with the same symbol', () => {
    const ticks: Record<string, LiveTick> = {
      btc: { symbol: 'btc', price: 46_000, change24h: 1, time: 1 },
      abc: { symbol: 'abc', price: 3.2, change24h: 2, time: 1 },
    }
    const quotes = matchQuotes(
      [
        { id: 'bitcoin', symbol: 'BTC', price: 45_900 },
        { id: 'some-other-abc', symbol: 'abc', price: 0.004 }, // same ticker, very different price
      ],
      ticks,
    )
    expect(Object.keys(quotes)).toEqual(['bitcoin'])
  })

  it('keeps the last good quote when a new tick is implausible', () => {
    const coins = [{ id: 'bitcoin', symbol: 'btc', price: 46_000 }]
    const good = matchQuotes(coins, { btc: { symbol: 'btc', price: 46_100, change24h: 1, time: 1 } })
    const afterGlitch = matchQuotes(coins, { btc: { symbol: 'btc', price: 99_999, change24h: 1, time: 2 } }, good)
    expect(afterGlitch.bitcoin?.price).toBe(46_100)

    // ...but not if the reference price has since moved away from it
    expect(matchQuotes([{ ...coins[0]!, price: 90_000 }], { btc: { symbol: 'btc', price: 10, change24h: 1, time: 3 } }, good)).toEqual({})
  })

  it('applyLiveQuotes overrides price and 24h change only for matched coins', () => {
    const coins = [{ id: 'a', price: 1, change24h: 5 }, { id: 'b', price: 2, change24h: 6 }]
    const result = applyLiveQuotes(coins, { a: { price: 1.1, change24h: null, time: 1 } })
    expect(result[0]).toEqual({ id: 'a', price: 1.1, change24h: 5 })
    expect(result[1]).toBe(coins[1])
  })
})

describe('backoffDelay', () => {
  it('grows exponentially with jitter and is capped', () => {
    expect(backoffDelay(0, { random: () => 0 })).toBe(500)
    expect(backoffDelay(0, { random: () => 1 })).toBe(1000)
    expect(backoffDelay(3, { random: () => 1 })).toBe(8000)
    expect(backoffDelay(20, { random: () => 1 })).toBe(30_000)
  })
})

/** In-memory WebSocket used to drive the client deterministically */
class FakeSocket implements SocketLike {
  static instances: FakeSocket[] = []
  readyState = 0
  sent: { method: string, params: string[] }[] = []
  onopen: ((e: unknown) => void) | null = null
  onmessage: ((e: { data: unknown }) => void) | null = null
  onclose: ((e: unknown) => void) | null = null
  onerror: ((e: unknown) => void) | null = null
  closed = false

  constructor(public url: string) {
    FakeSocket.instances.push(this)
  }

  send(data: string) {
    this.sent.push(JSON.parse(data))
  }

  close() {
    this.closed = true
    this.readyState = 3
  }

  // Test helpers
  open() {
    this.readyState = 1
    this.onopen?.({})
  }

  emit(payload: unknown) {
    this.onmessage?.({ data: typeof payload === 'string' ? payload : JSON.stringify(payload) })
  }

  drop() {
    this.readyState = 3
    this.onclose?.({})
  }
}

describe('LivePriceClient', () => {
  let batches: Map<string, LiveTick>[]
  let statuses: string[]
  let client: LivePriceClient
  const last = () => FakeSocket.instances[FakeSocket.instances.length - 1]!

  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(1)
    FakeSocket.instances = []
    batches = []
    statuses = []
    client = new LivePriceClient({
      url: 'wss://example.test/stream',
      flushInterval: 250,
      createSocket: url => new FakeSocket(url),
      onTicks: batch => batches.push(batch),
      onStatus: status => statuses.push(status),
    })
  })

  afterEach(() => {
    client.destroy()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('connects lazily and subscribes to all streams once open', () => {
    expect(FakeSocket.instances).toHaveLength(0)
    client.subscribe(['btc', 'eth', 'usdt'])
    expect(FakeSocket.instances).toHaveLength(1)
    expect(statuses).toEqual(['connecting'])

    last().open()
    expect(statuses).toEqual(['connecting', 'live'])
    expect(last().sent).toEqual([{ method: 'SUBSCRIBE', params: ['btcusdt@miniTicker', 'ethusdt@miniTicker'], id: 1 }])
  })

  it('reference-counts streams and sends incremental (un)subscribe messages', () => {
    const offA = client.subscribe(['btc', 'eth'])
    last().open()
    const offB = client.subscribe(['btc', 'sol'])
    expect(last().sent[1]).toMatchObject({ method: 'SUBSCRIBE', params: ['solusdt@miniTicker'] })

    offA()
    // btc is still used by B, only eth is released
    expect(last().sent[2]).toMatchObject({ method: 'UNSUBSCRIBE', params: ['ethusdt@miniTicker'] })
    expect(client.streams.sort()).toEqual(['btcusdt@miniTicker', 'solusdt@miniTicker'])

    offA() // idempotent
    expect(last().sent).toHaveLength(3)

    offB()
    expect(last().closed).toBe(true)
    expect(client.status).toBe('idle')
  })

  it('batches ticks and keeps only the latest one per symbol', () => {
    client.subscribe(['btc', 'eth'])
    last().open()
    last().emit(ticker('BTCUSDT', '100'))
    last().emit(ticker('BTCUSDT', '101'))
    last().emit(ticker('ETHUSDT', '10'))
    last().emit('not json')
    last().emit({ result: null, id: 1 })
    expect(batches).toHaveLength(0)

    vi.advanceTimersByTime(250)
    expect(batches).toHaveLength(1)
    expect(batches[0]!.get('btc')?.price).toBe(101)
    expect(batches[0]!.get('eth')?.price).toBe(10)
  })

  it('reconnects with backoff and resubscribes everything', () => {
    client.subscribe(['btc'])
    last().open()
    last().drop()
    expect(client.status).toBe('reconnecting')
    expect(FakeSocket.instances).toHaveLength(1)

    vi.advanceTimersByTime(999)
    expect(FakeSocket.instances).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(FakeSocket.instances).toHaveLength(2)

    last().open()
    expect(client.status).toBe('live')
    expect(last().sent[0]).toMatchObject({ method: 'SUBSCRIBE', params: ['btcusdt@miniTicker'] })
  })

  it('pauses (closes the socket) and resumes with the same subscriptions', () => {
    client.subscribe(['btc'])
    last().open()
    client.pause()
    expect(last().closed).toBe(true)
    expect(client.status).toBe('idle')
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.instances).toHaveLength(1) // no reconnect while paused

    client.resume()
    expect(FakeSocket.instances).toHaveLength(2)
    last().open()
    expect(last().sent[0]).toMatchObject({ params: ['btcusdt@miniTicker'] })
  })
})
