import { backoffDelay, parseMiniTicker, toStreamName, type LiveStatus, type LiveTick } from '#shared/utils/live'

/** Minimal WebSocket surface we rely on (lets tests inject a fake socket). */
export interface SocketLike {
  readyState: number
  send(data: string): void
  close(): void
  onopen: ((event: unknown) => void) | null
  onmessage: ((event: { data: unknown }) => void) | null
  onclose: ((event: unknown) => void) | null
  onerror: ((event: unknown) => void) | null
}

export type SocketFactory = (url: string) => SocketLike

export interface LivePriceClientOptions {
  url: string
  onTicks: (ticks: Map<string, LiveTick>) => void
  onStatus?: (status: LiveStatus) => void
  /** How often buffered ticks are pushed to the UI (ms). Default 250 = max 4 renders/s. */
  flushInterval?: number
  createSocket?: SocketFactory
}

const OPEN = 1
/** Binance accepts many streams per request; chunking keeps messages small */
const MAX_PARAMS_PER_MESSAGE = 200

/**
 * One shared WebSocket connection for the whole app.
 *
 * - Reference-counted subscriptions: several components can watch the same coin;
 *   the stream is unsubscribed only when the last one is gone.
 * - Incremental SUBSCRIBE / UNSUBSCRIBE messages, no reconnect when the list changes.
 * - Ticks are buffered and flushed in batches, so 50 coins updating every second
 *   cause at most 4 re-renders per second instead of 50+.
 * - Automatic reconnect with exponential backoff + jitter; resubscribes on reopen.
 * - pause()/resume() to close the socket while the tab is hidden.
 */
export class LivePriceClient {
  status: LiveStatus = 'idle'

  private socket: SocketLike | null = null
  private readonly refCounts = new Map<string, number>()
  private pending = new Map<string, LiveTick>()
  private flushTimer: ReturnType<typeof setTimeout> | undefined
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined
  private attempt = 0
  private requestId = 0
  private paused = false
  private readonly flushInterval: number
  private readonly createSocket: SocketFactory

  constructor(private readonly options: LivePriceClientOptions) {
    this.flushInterval = options.flushInterval ?? 250
    this.createSocket = options.createSocket ?? (url => new WebSocket(url) as unknown as SocketLike)
  }

  /** Currently subscribed stream names (for debugging and tests). */
  get streams(): string[] {
    return [...this.refCounts.keys()]
  }

  /** Subscribe to coin symbols. Returns an idempotent unsubscribe function. */
  subscribe(symbols: readonly string[]): () => void {
    const streams = [...new Set(symbols.map(toStreamName).filter((s): s is string => s !== null))]
    const added: string[] = []
    for (const stream of streams) {
      const count = this.refCounts.get(stream) ?? 0
      this.refCounts.set(stream, count + 1)
      if (count === 0) added.push(stream)
    }

    if (added.length) {
      if (this.isOpen()) this.send('SUBSCRIBE', added)
      else this.ensureConnected()
    }

    let active = true
    return () => {
      if (!active) return
      active = false
      const removed: string[] = []
      for (const stream of streams) {
        const count = (this.refCounts.get(stream) ?? 1) - 1
        if (count <= 0) {
          this.refCounts.delete(stream)
          removed.push(stream)
        }
        else {
          this.refCounts.set(stream, count)
        }
      }
      if (this.refCounts.size === 0) this.disconnect()
      else if (removed.length && this.isOpen()) this.send('UNSUBSCRIBE', removed)
    }
  }

  /** Close the socket but remember subscriptions (e.g. tab hidden). */
  pause() {
    this.paused = true
    this.clearReconnect()
    this.closeSocket()
    this.setStatus('idle')
  }

  /** Reconnect if there is anything to listen to. */
  resume() {
    this.paused = false
    if (this.refCounts.size) this.ensureConnected()
  }

  /** Close everything and forget subscriptions. */
  destroy() {
    this.refCounts.clear()
    this.disconnect()
  }

  private disconnect() {
    this.clearReconnect()
    clearTimeout(this.flushTimer)
    this.flushTimer = undefined
    this.pending.clear()
    this.closeSocket()
    this.attempt = 0
    this.setStatus('idle')
  }

  private isOpen() {
    return this.socket?.readyState === OPEN
  }

  private ensureConnected() {
    if (this.paused || this.socket || this.reconnectTimer) return
    this.connect()
  }

  private connect() {
    this.setStatus(this.attempt > 0 ? 'reconnecting' : 'connecting')
    const socket = this.createSocket(this.options.url)
    this.socket = socket

    socket.onopen = () => {
      if (this.socket !== socket) return
      this.attempt = 0
      this.setStatus('live')
      if (this.refCounts.size) this.send('SUBSCRIBE', this.streams)
    }

    socket.onmessage = (event) => {
      let payload: unknown
      try {
        payload = JSON.parse(String(event.data))
      }
      catch {
        return
      }
      const tick = parseMiniTicker(payload)
      if (!tick) return
      this.pending.set(tick.symbol, tick)
      this.scheduleFlush()
    }

    socket.onclose = () => {
      if (this.socket !== socket) return // an old socket we already replaced
      this.socket = null
      if (this.paused || this.refCounts.size === 0) {
        this.setStatus('idle')
        return
      }
      this.scheduleReconnect()
    }

    // An error is always followed by a close event, which handles reconnection
    socket.onerror = () => {}
  }

  private scheduleReconnect() {
    this.setStatus('reconnecting')
    const delay = backoffDelay(this.attempt++)
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined
      if (!this.paused && this.refCounts.size) this.connect()
    }, delay)
  }

  private clearReconnect() {
    clearTimeout(this.reconnectTimer)
    this.reconnectTimer = undefined
  }

  private closeSocket() {
    const socket = this.socket
    this.socket = null
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null
      socket.close()
    }
  }

  private send(method: 'SUBSCRIBE' | 'UNSUBSCRIBE', params: string[]) {
    for (let i = 0; i < params.length; i += MAX_PARAMS_PER_MESSAGE) {
      this.socket?.send(JSON.stringify({ method, params: params.slice(i, i + MAX_PARAMS_PER_MESSAGE), id: ++this.requestId }))
    }
  }

  private scheduleFlush() {
    if (this.flushTimer) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = undefined
      const batch = this.pending
      this.pending = new Map()
      if (batch.size) this.options.onTicks(batch)
    }, this.flushInterval)
  }

  private setStatus(status: LiveStatus) {
    if (this.status === status) return
    this.status = status
    this.options.onStatus?.(status)
  }
}
