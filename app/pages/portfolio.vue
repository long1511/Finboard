<script setup lang="ts">
import type { ApiResponse } from '#shared/types/api'
import type { CoinPrice } from '#shared/types/market'
import { computeHoldings, summarizePortfolio, type Transaction, type TransactionType } from '#shared/utils/portfolio'
import { formatCurrency, formatSignedCurrency } from '#shared/utils/format'
import type { DonutSegment } from '~/components/charts/DonutChart.vue'
import { downloadTextFile } from '~/utils/storage'

// Client-only route (see routeRules): the data lives in localStorage
useSeoMeta({ title: 'Portfolio', description: 'Track your crypto holdings, average cost and profit/loss.' })

const store = usePortfolioStore()
const config = useRuntimeConfig()

// Current prices for the coins in the portfolio
const ids = computed(() => store.coinIds.join(','))
const { data: priceData, status: priceStatus, refresh: refreshPrices } = useFetch<ApiResponse<Record<string, CoinPrice>>>('/api/prices', {
  query: { ids },
  server: false,
})
const { lastRun, running } = usePolling(() => refreshPrices(), config.public.refreshInterval)

// Reference prices (CoinGecko) + real-time prices (WebSocket) on top
const symbolOf = computed(() => {
  const map: Record<string, string> = {}
  for (const tx of store.transactions) map[tx.coinId] = tx.symbol
  return map
})
const referenceCoins = computed(() =>
  Object.entries(priceData.value?.data ?? {}).map(([id, value]) => ({ id, symbol: symbolOf.value[id] ?? '', price: value.price })),
)
const { quotes, liveCount, status: liveStatus } = useLiveQuotes(referenceCoins)

const priceMap = computed(() => {
  const map: Record<string, number> = {}
  for (const [id, value] of Object.entries(priceData.value?.data ?? {})) map[id] = quotes.value[id]?.price ?? value.price
  return map
})
const changeMap = computed(() => {
  const map: Record<string, number | null> = {}
  for (const [id, value] of Object.entries(priceData.value?.data ?? {})) map[id] = quotes.value[id]?.change24h ?? value.change24h
  return map
})

// Everything below is derived from transactions + prices (single source of truth)
const holdings = computed(() => computeHoldings(store.transactions, priceMap.value))
const openHoldings = computed(() => holdings.value.filter(h => h.quantity > 0))
const summary = computed(() => summarizePortfolio(holdings.value))
const pricesLoading = computed(() => priceStatus.value === 'pending' && !priceData.value)

const PALETTE = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)']
const segments = computed<DonutSegment[]>(() => {
  const list = openHoldings.value.filter(h => (h.marketValue ?? 0) > 0)
  const top = list.slice(0, PALETTE.length - 1)
  const rest = list.slice(PALETTE.length - 1)
  const result = top.map((h, i) => ({ label: h.symbol.toUpperCase(), value: h.marketValue ?? 0, color: PALETTE[i]! }))
  if (rest.length) result.push({ label: 'Other', value: rest.reduce((s, h) => s + (h.marketValue ?? 0), 0), color: 'var(--chart-7)' })
  return result
})

function tone(value: number) {
  if (Math.abs(value) < 0.005) return 'default'
  return value > 0 ? 'up' : 'down'
}

// ---- Modal: add / edit transaction ----
const modalOpen = ref(false)
const editing = ref<Transaction | null>(null)
const initialCoinId = ref<string | null>(null)
const initialType = ref<TransactionType>('buy')

const initialCoin = computed(() => {
  if (!initialCoinId.value) return null
  const h = holdings.value.find(x => x.coinId === initialCoinId.value)
  return h ? { id: h.coinId, symbol: h.symbol, name: h.name, image: h.image, price: h.currentPrice } : null
})

function openAdd(coinId: string | null = null) {
  editing.value = null
  initialCoinId.value = coinId
  initialType.value = 'buy'
  modalOpen.value = true
}

function openEdit(tx: Transaction) {
  editing.value = tx
  initialCoinId.value = null
  modalOpen.value = true
}

// ---- Feedback messages ----
const notice = ref<{ type: 'success' | 'error', text: string } | null>(null)
let noticeTimer: ReturnType<typeof setTimeout> | undefined
function notify(type: 'success' | 'error', text: string) {
  notice.value = { type, text }
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (notice.value = null), 5000)
}
onBeforeUnmount(() => clearTimeout(noticeTimer))

function onSaved() {
  modalOpen.value = false
  notify('success', editing.value ? 'Transaction updated.' : 'Transaction added.')
}

function onRemove(tx: Transaction) {
  if (!confirm(`Delete this ${tx.type} of ${tx.quantity} ${tx.symbol.toUpperCase()}?`)) return
  if (store.remove(tx.id)) notify('success', 'Transaction deleted.')
  else notify('error', `Cannot delete: a later sale of ${tx.symbol.toUpperCase()} depends on this purchase. Delete or edit that sale first.`)
}

// ---- Import / export ----
const fileInput = ref<HTMLInputElement | null>(null)

function exportData() {
  downloadTextFile(`finboard-portfolio-${new Date().toISOString().slice(0, 10)}.json`, store.exportJson())
}

async function importData(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > 1_000_000) return notify('error', 'File is too large (max 1 MB).')
  if (!store.isEmpty && !confirm('Importing replaces all current transactions. Continue?')) return
  try {
    store.importJson(await file.text())
    notify('success', `Imported ${store.transactions.length} transactions.`)
  }
  catch (error) {
    notify('error', (error as Error).message)
  }
}

function loadDemo() {
  store.loadDemo()
  notify('success', 'Demo portfolio loaded. Feel free to edit or delete it.')
}

// Shareable link /portfolio?demo=1 opens the page with sample data (only if the portfolio is empty)
const route = useRoute()
const router = useRouter()
watch(() => store.hydrated, (ready) => {
  if (!ready || route.query.demo !== '1') return
  if (store.isEmpty) loadDemo()
  router.replace({ query: { ...route.query, demo: undefined } })
}, { immediate: true })

function clearAll() {
  if (confirm('Delete all transactions? This cannot be undone (export a backup first).')) {
    store.clear()
    notify('success', 'Portfolio cleared.')
  }
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>Portfolio</h1>
        <p>Your holdings, average cost and profit/loss. Stored privately in this browser.</p>
        <LiveStatus
          v-if="store.hydrated && !store.isEmpty"
          class="portfolio-live"
          :status="liveStatus"
          :live-count="liveCount"
          :last-updated="lastRun"
          :refreshing="running"
        />
      </div>
      <div
        v-if="store.hydrated && !store.isEmpty"
        class="head-actions"
      >
        <BaseButton
          size="sm"
          @click="exportData"
        >
          <AppIcon name="download" />
          Export
        </BaseButton>
        <BaseButton
          size="sm"
          @click="fileInput?.click()"
        >
          <AppIcon name="upload" />
          Import
        </BaseButton>
        <BaseButton
          variant="primary"
          @click="openAdd()"
        >
          <AppIcon name="plus" />
          Add transaction
        </BaseButton>
      </div>
    </div>

    <input
      ref="fileInput"
      type="file"
      accept="application/json,.json"
      hidden
      @change="importData"
    >

    <Transition name="fade">
      <div
        v-if="notice"
        class="alert"
        :class="`alert--${notice.type}`"
        role="status"
      >
        {{ notice.text }}
      </div>
    </Transition>

    <DataSourceNotice :show="priceData?.meta.source === 'fallback'" />

    <!-- Waiting for localStorage -->
    <div
      v-if="!store.hydrated"
      class="summary"
    >
      <StatCard
        v-for="i in 4"
        :key="i"
        label="Loading"
        loading
      />
    </div>

    <section
      v-else-if="store.isEmpty"
      class="panel"
    >
      <EmptyState
        icon="wallet"
        title="Your portfolio is empty"
        description="Add your first buy to start tracking value and profit/loss, or load a demo portfolio to explore the features."
      >
        <BaseButton
          variant="primary"
          @click="openAdd()"
        >
          <AppIcon name="plus" />
          Add transaction
        </BaseButton>
        <BaseButton @click="loadDemo">
          <AppIcon name="sparkles" />
          Load demo portfolio
        </BaseButton>
        <BaseButton
          variant="ghost"
          @click="fileInput?.click()"
        >
          <AppIcon name="upload" />
          Import JSON
        </BaseButton>
      </EmptyState>
    </section>

    <template v-else>
      <section
        class="summary"
        aria-label="Portfolio summary"
      >
        <StatCard
          label="Total balance"
          :value="formatCurrency(summary.totalValue)"
          :loading="pricesLoading"
        >
          {{ summary.openPositions }} open position{{ summary.openPositions === 1 ? '' : 's' }}
        </StatCard>
        <StatCard
          label="Unrealized P&L"
          :value="formatSignedCurrency(summary.unrealizedPnl)"
          :tone="tone(summary.unrealizedPnl)"
          :loading="pricesLoading"
        >
          <ChangeBadge :value="summary.unrealizedPnlPct" />
        </StatCard>
        <StatCard
          label="Realized P&L"
          :value="formatSignedCurrency(summary.realizedPnl)"
          :tone="tone(summary.realizedPnl)"
        >
          From closed sales
        </StatCard>
        <StatCard
          label="Cost basis"
          :value="formatCurrency(summary.totalCost)"
        >
          Total invested in open positions
        </StatCard>
      </section>

      <div class="grid">
        <section
          class="panel"
          aria-labelledby="holdings-title"
        >
          <div class="panel__title">
            <h2 id="holdings-title">
              Holdings
            </h2>
          </div>
          <HoldingsTable
            v-if="openHoldings.length"
            :holdings="openHoldings"
            :changes="changeMap"
            :loading="pricesLoading"
            @trade="openAdd"
          />
          <p
            v-else
            class="muted"
          >
            All positions are closed. Realized P&amp;L is shown above.
          </p>
        </section>

        <section
          class="panel"
          aria-labelledby="alloc-title"
        >
          <h2
            id="alloc-title"
            class="panel__title"
          >
            Allocation
          </h2>
          <DonutChart
            v-if="segments.length"
            :segments="segments"
          >
            <span class="donut-label">Total</span>
            <strong class="donut-value num">{{ formatCurrency(summary.totalValue) }}</strong>
          </DonutChart>
          <p
            v-else
            class="muted"
          >
            Waiting for prices…
          </p>
        </section>
      </div>

      <section
        class="panel"
        aria-labelledby="tx-title"
      >
        <div class="panel__title">
          <h2 id="tx-title">
            Transactions <span class="muted count">({{ store.transactions.length }})</span>
          </h2>
          <BaseButton
            size="sm"
            variant="danger"
            @click="clearAll"
          >
            <AppIcon name="trash" />
            Clear all
          </BaseButton>
        </div>
        <TransactionList
          :transactions="store.transactions"
          @edit="openEdit"
          @remove="onRemove"
        />
      </section>
    </template>

    <BaseModal
      v-model="modalOpen"
      :title="editing ? 'Edit transaction' : 'Add transaction'"
    >
      <TransactionForm
        v-if="modalOpen"
        :editing="editing"
        :initial-coin="initialCoin"
        :initial-type="initialType"
        @saved="onSaved"
        @cancel="modalOpen = false"
      />
    </BaseModal>
  </div>
</template>

<style lang="scss" scoped>
.portfolio-live {
  margin-top: 10px;
}

.head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  @include up(lg) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }
}

.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;

  @include up(xl) {
    grid-template-columns: minmax(0, 1fr) 380px;
    align-items: start;
  }
}

.donut-label {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-3);
}

.donut-value {
  font-size: 1.05rem;
}

.count {
  font-weight: 500;
}
</style>
