import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  canRemoveTransaction,
  createId,
  parsePortfolioData,
  validateTransaction,
  type Transaction,
  type TransactionErrors,
  type TransactionInput,
} from '#shared/utils/portfolio'
import { DEMO_TRANSACTIONS } from '#shared/utils/demo'
import { toDateInputValue } from '#shared/utils/format'

export type MutationResult = { ok: true } | { ok: false, errors: TransactionErrors }

export const PORTFOLIO_SCHEMA_VERSION = 1

/**
 * Transactions are the single source of truth; holdings and P&L are derived
 * from them (see computeHoldings), so they can never get out of sync.
 * Persisted to localStorage by plugins/persist.client.ts.
 */
export const usePortfolioStore = defineStore('portfolio', () => {
  const transactions = ref<Transaction[]>([])
  const hydrated = ref(false)

  const coinIds = computed(() => [...new Set(transactions.value.map(tx => tx.coinId))].sort())
  const isEmpty = computed(() => transactions.value.length === 0)

  function hydrate(data: unknown) {
    try {
      transactions.value = data ? parsePortfolioData(data) : []
    }
    catch (error) {
      console.warn('[portfolio] stored data is invalid and was ignored:', error)
      transactions.value = []
    }
    hydrated.value = true
  }

  function add(input: TransactionInput): MutationResult {
    const errors = validateTransaction(input, transactions.value, { today: toDateInputValue() })
    if (Object.keys(errors).length) return { ok: false, errors }
    transactions.value.push({ ...input, id: createId() })
    return { ok: true }
  }

  function update(id: string, input: TransactionInput): MutationResult {
    const index = transactions.value.findIndex(tx => tx.id === id)
    if (index === -1) return { ok: false, errors: { coinId: 'Transaction no longer exists' } }
    const errors = validateTransaction(input, transactions.value, { editingId: id, today: toDateInputValue() })
    if (Object.keys(errors).length) return { ok: false, errors }
    transactions.value.splice(index, 1, { ...input, id })
    return { ok: true }
  }

  /** Returns false when removing would make a later sale invalid. */
  function remove(id: string): boolean {
    if (!canRemoveTransaction(transactions.value, id)) return false
    transactions.value = transactions.value.filter(tx => tx.id !== id)
    return true
  }

  function exportJson(): string {
    return JSON.stringify({ version: PORTFOLIO_SCHEMA_VERSION, exportedAt: new Date().toISOString(), transactions: transactions.value }, null, 2)
  }

  /** Replaces all transactions. Throws a readable error if the file is invalid. */
  function importJson(text: string) {
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    }
    catch {
      throw new Error('The file is not valid JSON')
    }
    transactions.value = parsePortfolioData(parsed)
  }

  function loadDemo() {
    transactions.value = DEMO_TRANSACTIONS.map(tx => ({ ...tx, id: createId() }))
  }

  function clear() {
    transactions.value = []
  }

  return { transactions, hydrated, coinIds, isEmpty, hydrate, add, update, remove, exportJson, importJson, loadDemo, clear }
})
