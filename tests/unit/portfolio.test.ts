import { describe, expect, it } from 'vitest'
import {
  canRemoveTransaction,
  computeHoldings,
  findOversell,
  parsePortfolioData,
  quantityHeld,
  summarizePortfolio,
  validateTransaction,
  type Transaction,
  type TransactionInput,
} from '#shared/utils/portfolio'

let seq = 0
function tx(partial: Partial<Transaction>): Transaction {
  return {
    id: `t${++seq}`,
    coinId: 'bitcoin',
    symbol: 'btc',
    name: 'Bitcoin',
    type: 'buy',
    quantity: 1,
    price: 100,
    fee: 0,
    date: '2026-01-01',
    ...partial,
  }
}

function input(partial: Partial<TransactionInput>): TransactionInput {
  const { id: _id, ...rest } = tx(partial)
  return rest
}

describe('computeHoldings', () => {
  it('uses the weighted average cost for multiple buys', () => {
    const [btc] = computeHoldings(
      [tx({ quantity: 1, price: 100 }), tx({ quantity: 3, price: 200, date: '2026-01-02' })],
      { bitcoin: 250 },
    )
    expect(btc!.quantity).toBe(4)
    expect(btc!.costBasis).toBe(700)
    expect(btc!.avgCost).toBeCloseTo(175)
    expect(btc!.marketValue).toBe(1000)
    expect(btc!.unrealizedPnl).toBe(300)
    expect(btc!.unrealizedPnlPct).toBeCloseTo(42.857, 2)
  })

  it('includes buy fees in the cost basis', () => {
    const [btc] = computeHoldings([tx({ quantity: 2, price: 100, fee: 10 })], { bitcoin: 100 })
    expect(btc!.costBasis).toBe(210)
    expect(btc!.avgCost).toBe(105)
    expect(btc!.unrealizedPnl).toBe(-10)
  })

  it('realizes profit on a sale and keeps the average cost of the rest', () => {
    const [btc] = computeHoldings(
      [
        tx({ quantity: 2, price: 100 }),
        tx({ type: 'sell', quantity: 1, price: 150, fee: 5, date: '2026-02-01' }),
      ],
      { bitcoin: 120 },
    )
    expect(btc!.realizedPnl).toBe(45) // 150 - 5 fee - 100 cost
    expect(btc!.quantity).toBe(1)
    expect(btc!.avgCost).toBe(100)
    expect(btc!.unrealizedPnl).toBe(20)
  })

  it('processes transactions in date order, not insertion order', () => {
    const [btc] = computeHoldings(
      [
        tx({ type: 'sell', quantity: 1, price: 300, date: '2026-03-01' }),
        tx({ quantity: 1, price: 100, date: '2026-01-01' }),
      ],
      {},
    )
    expect(btc!.quantity).toBe(0)
    expect(btc!.realizedPnl).toBe(200)
  })

  it('keeps fully closed positions with zero quantity and cost', () => {
    const [btc] = computeHoldings(
      [tx({ quantity: 0.1, price: 100 }), tx({ type: 'sell', quantity: 0.1, price: 90, date: '2026-01-05' })],
      { bitcoin: 500 },
    )
    expect(btc!.quantity).toBe(0)
    expect(btc!.costBasis).toBe(0)
    expect(btc!.realizedPnl).toBeCloseTo(-1)
    expect(btc!.marketValue).toBe(0)
  })

  it('leaves market values null when the price is unknown', () => {
    const [btc] = computeHoldings([tx({})], {})
    expect(btc!.currentPrice).toBeNull()
    expect(btc!.marketValue).toBeNull()
    expect(btc!.unrealizedPnl).toBeNull()
    expect(btc!.allocationPct).toBe(0)
  })

  it('computes allocation and sorts by market value', () => {
    const holdings = computeHoldings(
      [
        tx({ coinId: 'bitcoin', quantity: 1, price: 100 }),
        tx({ coinId: 'ethereum', symbol: 'eth', name: 'Ethereum', quantity: 3, price: 100 }),
      ],
      { bitcoin: 100, ethereum: 100 },
    )
    expect(holdings.map(h => h.coinId)).toEqual(['ethereum', 'bitcoin'])
    expect(holdings[0]!.allocationPct).toBe(75)
    expect(holdings[1]!.allocationPct).toBe(25)
  })

  it('never produces negative quantities from inconsistent data', () => {
    const [btc] = computeHoldings([tx({ quantity: 1 }), tx({ type: 'sell', quantity: 5, date: '2026-01-02' })], {})
    expect(btc!.quantity).toBe(0)
  })
})

describe('summarizePortfolio', () => {
  it('aggregates open positions and realized P&L', () => {
    const holdings = computeHoldings(
      [
        tx({ quantity: 2, price: 100 }),
        tx({ type: 'sell', quantity: 1, price: 150, date: '2026-02-01' }),
        tx({ coinId: 'ethereum', symbol: 'eth', name: 'Ethereum', quantity: 10, price: 10 }),
      ],
      { bitcoin: 200, ethereum: 5 },
    )
    const summary = summarizePortfolio(holdings)
    expect(summary.totalValue).toBe(250)
    expect(summary.totalCost).toBe(200)
    expect(summary.unrealizedPnl).toBe(50)
    expect(summary.unrealizedPnlPct).toBe(25)
    expect(summary.realizedPnl).toBe(50)
    expect(summary.totalPnl).toBe(100)
    expect(summary.openPositions).toBe(2)
  })

  it('returns zeros and a null percentage for an empty portfolio', () => {
    expect(summarizePortfolio([])).toEqual({
      totalValue: 0,
      totalCost: 0,
      unrealizedPnl: 0,
      unrealizedPnlPct: null,
      realizedPnl: 0,
      totalPnl: 0,
      openPositions: 0,
    })
  })
})

describe('quantityHeld / findOversell', () => {
  const history = [
    tx({ quantity: 2, date: '2026-01-01' }),
    tx({ type: 'sell', quantity: 1, date: '2026-02-01' }),
    tx({ quantity: 3, date: '2026-03-01' }),
  ]

  it('returns the quantity held on a given date', () => {
    expect(quantityHeld(history, 'bitcoin', '2026-01-15')).toBe(2)
    expect(quantityHeld(history, 'bitcoin', '2026-02-01')).toBe(1)
    expect(quantityHeld(history, 'bitcoin')).toBe(4)
    expect(quantityHeld(history, 'ethereum')).toBe(0)
  })

  it('detects a sale larger than the holding at that time', () => {
    expect(findOversell(history, 'bitcoin')).toBeNull()
    const bad = tx({ type: 'sell', quantity: 2, date: '2026-02-15' })
    expect(findOversell([...history, bad], 'bitcoin')).toBe(bad)
  })
})

describe('validateTransaction', () => {
  const today = '2026-12-21'

  it('accepts a valid buy', () => {
    expect(validateTransaction(input({}), [], { today })).toEqual({})
  })

  it('rejects invalid numbers, dates and long notes', () => {
    const errors = validateTransaction(
      input({ quantity: 0, price: -1, fee: -2, date: '2026-02-30', note: 'x'.repeat(201) }),
      [],
      { today },
    )
    expect(Object.keys(errors).sort()).toEqual(['date', 'fee', 'note', 'price', 'quantity'])
  })

  it('rejects future dates', () => {
    expect(validateTransaction(input({ date: '2027-01-01' }), [], { today }).date).toMatch(/future/)
  })

  it('rejects selling more than held on that date', () => {
    const existing = [tx({ quantity: 1, date: '2026-05-01' })]
    const errors = validateTransaction(input({ type: 'sell', quantity: 1, date: '2026-04-01' }), existing, { today })
    expect(errors.quantity).toMatch(/Not enough BTC: only 0 held on 2026-04-01/)
  })

  it('rejects editing a buy when a later sale depends on it', () => {
    const buy = tx({ quantity: 2, date: '2026-01-01' })
    const sell = tx({ type: 'sell', quantity: 2, date: '2026-02-01' })
    const errors = validateTransaction(input({ quantity: 1, date: '2026-01-01' }), [buy, sell], { editingId: buy.id, today })
    expect(errors.quantity).toMatch(/breaks a later sale/)
  })

  it('allows editing a sale within the available quantity', () => {
    const buy = tx({ quantity: 2 })
    const sell = tx({ type: 'sell', quantity: 1, date: '2026-02-01' })
    expect(validateTransaction(input({ type: 'sell', quantity: 2, date: '2026-02-01' }), [buy, sell], { editingId: sell.id, today })).toEqual({})
  })
})

describe('canRemoveTransaction', () => {
  it('blocks deleting a buy that a later sale needs', () => {
    const buy = tx({ quantity: 1 })
    const sell = tx({ type: 'sell', quantity: 1, date: '2026-02-01' })
    expect(canRemoveTransaction([buy, sell], buy.id)).toBe(false)
    expect(canRemoveTransaction([buy, sell], sell.id)).toBe(true)
    expect(canRemoveTransaction([buy, sell], 'missing')).toBe(false)
  })
})

describe('parsePortfolioData', () => {
  it('accepts the export format and bare arrays', () => {
    const list = [tx({}), tx({ type: 'sell', quantity: 0.5, date: '2026-02-01' })]
    expect(parsePortfolioData({ version: 1, transactions: list })).toHaveLength(2)
    expect(parsePortfolioData(list)).toHaveLength(2)
  })

  it('coerces numeric strings and generates missing ids', () => {
    const [parsed] = parsePortfolioData([{ coinId: 'bitcoin', symbol: 'btc', name: 'Bitcoin', type: 'buy', quantity: '1.5', price: '100', date: '2026-01-01' }])
    expect(parsed!.quantity).toBe(1.5)
    expect(parsed!.fee).toBe(0)
    expect(parsed!.id).toBeTruthy()
  })

  it('throws readable errors for invalid data', () => {
    expect(() => parsePortfolioData('nope')).toThrow(/expected a list/)
    expect(() => parsePortfolioData([{ coinId: 'bitcoin', quantity: -1, price: 1, date: '2026-01-01' }])).toThrow(/Transaction #1/)
    expect(() => parsePortfolioData([tx({ type: 'sell' })])).toThrow(/exceeds holdings/)
  })
})
