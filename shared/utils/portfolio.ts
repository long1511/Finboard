/**
 * Portfolio accounting — pure functions, no Vue/Nuxt dependency, fully unit tested.
 *
 * Cost method: weighted average cost.
 *  - buy:  costBasis += qty * price + fee
 *  - sell: realized  += qty * price - fee - qty * avgCost
 *          costBasis -= qty * avgCost
 */

export type TransactionType = 'buy' | 'sell'

export interface Transaction {
  id: string
  coinId: string
  symbol: string
  name: string
  image?: string
  type: TransactionType
  quantity: number
  /** Price per coin in USD */
  price: number
  /** Fee in USD */
  fee: number
  /** YYYY-MM-DD */
  date: string
  note?: string
}

export type TransactionInput = Omit<Transaction, 'id'>

export interface Holding {
  coinId: string
  symbol: string
  name: string
  image?: string
  quantity: number
  avgCost: number
  costBasis: number
  realizedPnl: number
  currentPrice: number | null
  marketValue: number | null
  unrealizedPnl: number | null
  unrealizedPnlPct: number | null
  allocationPct: number
}

export interface PortfolioSummary {
  totalValue: number
  totalCost: number
  unrealizedPnl: number
  unrealizedPnlPct: number | null
  realizedPnl: number
  totalPnl: number
  openPositions: number
}

export type TransactionErrors = Partial<Record<'coinId' | 'quantity' | 'price' | 'fee' | 'date' | 'note', string>>

const EPS = 1e-10
export const NOTE_MAX_LENGTH = 200

/** Chronological order; same-day transactions keep their insertion order (stable sort). */
export function sortTransactions(transactions: readonly Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => a.date.localeCompare(b.date))
}

export function computeHoldings(
  transactions: readonly Transaction[],
  prices: Readonly<Record<string, number | undefined>>,
): Holding[] {
  const byCoin = new Map<string, Holding>()

  for (const tx of sortTransactions(transactions)) {
    let h = byCoin.get(tx.coinId)
    if (!h) {
      h = {
        coinId: tx.coinId,
        symbol: tx.symbol,
        name: tx.name,
        image: tx.image,
        quantity: 0,
        avgCost: 0,
        costBasis: 0,
        realizedPnl: 0,
        currentPrice: null,
        marketValue: null,
        unrealizedPnl: null,
        unrealizedPnlPct: null,
        allocationPct: 0,
      }
      byCoin.set(tx.coinId, h)
    }

    if (tx.type === 'buy') {
      h.costBasis += tx.quantity * tx.price + tx.fee
      h.quantity += tx.quantity
    }
    else {
      // Validation prevents overselling; clamp anyway so bad imported data cannot produce negative holdings
      const qty = Math.min(tx.quantity, h.quantity)
      const avg = h.quantity > EPS ? h.costBasis / h.quantity : 0
      h.realizedPnl += qty * tx.price - tx.fee - qty * avg
      h.costBasis -= qty * avg
      h.quantity -= qty
      if (h.quantity < EPS) {
        h.quantity = 0
        h.costBasis = 0
      }
    }
    h.avgCost = h.quantity > EPS ? h.costBasis / h.quantity : 0
  }

  const holdings = [...byCoin.values()]
  for (const h of holdings) {
    const price = prices[h.coinId]
    if (price != null && Number.isFinite(price)) {
      h.currentPrice = price
      h.marketValue = h.quantity * price
      h.unrealizedPnl = h.marketValue - h.costBasis
      h.unrealizedPnlPct = h.costBasis > EPS ? (h.unrealizedPnl / h.costBasis) * 100 : null
    }
  }

  const total = holdings.reduce((sum, h) => sum + (h.marketValue ?? 0), 0)
  for (const h of holdings) {
    h.allocationPct = total > 0 ? ((h.marketValue ?? 0) / total) * 100 : 0
  }

  return holdings.sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0) || b.costBasis - a.costBasis)
}

export function summarizePortfolio(holdings: readonly Holding[]): PortfolioSummary {
  let totalValue = 0
  let totalCost = 0
  let unrealizedPnl = 0
  let realizedPnl = 0
  let openPositions = 0

  for (const h of holdings) {
    realizedPnl += h.realizedPnl
    if (h.quantity <= 0) continue
    openPositions++
    totalValue += h.marketValue ?? 0
    totalCost += h.costBasis
    unrealizedPnl += h.unrealizedPnl ?? 0
  }

  return {
    totalValue,
    totalCost,
    unrealizedPnl,
    unrealizedPnlPct: totalCost > EPS ? (unrealizedPnl / totalCost) * 100 : null,
    realizedPnl,
    totalPnl: unrealizedPnl + realizedPnl,
    openPositions,
  }
}

/** Quantity of `coinId` held after applying all transactions up to and including `date`. */
export function quantityHeld(transactions: readonly Transaction[], coinId: string, date?: string): number {
  let qty = 0
  for (const tx of sortTransactions(transactions)) {
    if (tx.coinId !== coinId) continue
    if (date && tx.date > date) break
    qty += tx.type === 'buy' ? tx.quantity : -tx.quantity
  }
  return Math.max(0, qty)
}

/**
 * Replays the timeline of one coin and returns the first transaction that would
 * sell more than was held at that moment, or null if the history is consistent.
 */
export function findOversell(transactions: readonly Transaction[], coinId: string): Transaction | null {
  let qty = 0
  for (const tx of sortTransactions(transactions)) {
    if (tx.coinId !== coinId) continue
    qty += tx.type === 'buy' ? tx.quantity : -tx.quantity
    if (qty < -EPS) return tx
  }
  return null
}

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value)
}

/**
 * Validates a new or edited transaction against the existing history.
 * `today` is injectable to keep tests deterministic.
 */
export function validateTransaction(
  input: TransactionInput,
  existing: readonly Transaction[],
  options: { editingId?: string, today?: string } = {},
): TransactionErrors {
  const errors: TransactionErrors = {}

  if (!input.coinId) errors.coinId = 'Choose a coin'
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) errors.quantity = 'Quantity must be greater than 0'
  if (!Number.isFinite(input.price) || input.price <= 0) errors.price = 'Price must be greater than 0'
  if (!Number.isFinite(input.fee) || input.fee < 0) errors.fee = 'Fee cannot be negative'
  if (input.note && input.note.length > NOTE_MAX_LENGTH) errors.note = `Note must be at most ${NOTE_MAX_LENGTH} characters`

  if (!isValidDateString(input.date)) {
    errors.date = 'Enter a valid date'
  }
  else if (options.today && input.date > options.today) {
    errors.date = 'Date cannot be in the future'
  }

  if (Object.keys(errors).length === 0) {
    const timeline = existing
      .filter(tx => tx.id !== options.editingId)
      .concat({ ...input, id: options.editingId ?? '__pending__' })
    const bad = findOversell(timeline, input.coinId)
    if (bad) {
      const held = quantityHeld(timeline.filter(tx => tx !== bad), input.coinId, bad.date)
      const msg = `Not enough ${input.symbol.toUpperCase()}: only ${Number(held.toFixed(8))} held on ${bad.date}`
      if (input.type === 'sell') errors.quantity = msg
      else errors.quantity = `This change breaks a later sale. ${msg}`
    }
  }

  return errors
}

/** Can this transaction be deleted without making a later sale invalid? */
export function canRemoveTransaction(transactions: readonly Transaction[], id: string): boolean {
  const target = transactions.find(tx => tx.id === id)
  if (!target) return false
  return findOversell(transactions.filter(tx => tx.id !== id), target.coinId) === null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Parses data from localStorage or an imported JSON file.
 * Accepts `{ version, transactions }` or a bare array. Throws on invalid input.
 */
export function parsePortfolioData(raw: unknown): Transaction[] {
  const list = Array.isArray(raw) ? raw : isRecord(raw) && Array.isArray(raw.transactions) ? raw.transactions : null
  if (!list) throw new Error('Invalid portfolio file: expected a list of transactions')

  const transactions = list.map((item, index) => {
    if (!isRecord(item)) throw new Error(`Transaction #${index + 1} is not an object`)
    const tx: Transaction = {
      id: typeof item.id === 'string' && item.id ? item.id : createId(),
      coinId: String(item.coinId ?? ''),
      symbol: String(item.symbol ?? ''),
      name: String(item.name ?? item.coinId ?? ''),
      image: typeof item.image === 'string' ? item.image : undefined,
      type: item.type === 'sell' ? 'sell' : 'buy',
      quantity: Number(item.quantity),
      price: Number(item.price),
      fee: Number(item.fee ?? 0),
      date: String(item.date ?? ''),
      note: typeof item.note === 'string' ? item.note : undefined,
    }
    const errors = validateTransaction(tx, [])
    // Oversell is checked across the whole list below, not per item
    delete errors.quantity
    if (!(Number.isFinite(tx.quantity) && tx.quantity > 0)) errors.quantity = 'invalid quantity'
    const first = Object.values(errors)[0]
    if (first) throw new Error(`Transaction #${index + 1} (${tx.coinId || 'unknown coin'}): ${first}`)
    return tx
  })

  for (const coinId of new Set(transactions.map(tx => tx.coinId))) {
    const bad = findOversell(transactions, coinId)
    if (bad) throw new Error(`Invalid history: sale of ${bad.quantity} ${bad.symbol.toUpperCase()} on ${bad.date} exceeds holdings`)
  }
  return transactions
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
