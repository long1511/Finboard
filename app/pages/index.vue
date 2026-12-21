<script setup lang="ts">
import type { ApiResponse } from '#shared/types/api'
import type { CoinMarket, GlobalStats } from '#shared/types/market'
import { filterMarkets, sortMarkets, type SortState } from '#shared/utils/market'
import { applyLiveQuotes } from '#shared/utils/live'

useSeoMeta({
  title: 'Crypto markets',
  description: 'Live prices, market cap, 24h change and 7-day trends for the top cryptocurrencies.',
  ogTitle: 'FinBoard · Crypto markets',
  ogDescription: 'Live crypto prices and a private portfolio tracker built with Nuxt 4.',
})

const route = useRoute()
const router = useRouter()
const config = useRuntimeConfig()

const PER_PAGE_OPTIONS = [25, 50, 100] as const
const page = ref(Math.max(1, Number(route.query.page) || 1))
const perPage = ref<number>(50)
const search = ref('')
const debouncedSearch = useDebouncedRef(search, 250)
const sort = ref<SortState>({ key: 'rank', dir: 'asc' })

// Rendered on the server (SSR) for fast first paint + SEO; reactive query refetches on page change
const { data: markets, status, error, refresh } = await useFetch<ApiResponse<CoinMarket[]>>('/api/markets', {
  query: { page, perPage },
})
const { data: global, status: globalStatus, refresh: refreshGlobal } = await useFetch<ApiResponse<GlobalStats>>('/api/global')

// Keep the page number in the URL so it can be shared/bookmarked
watch(page, (value) => {
  router.replace({ query: { ...route.query, page: value > 1 ? value : undefined } })
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
})
watch(perPage, () => {
  page.value = 1
})

// Real-time prices over WebSocket for the coins on this page
const pageCoins = computed(() => markets.value?.data ?? [])
const { quotes, liveCount, status: liveStatus } = useLiveQuotes(pageCoins)

// Live prices are merged first, so sorting by price/24h uses the latest values.
// Search + sort run on the client over the current page (no extra API calls).
const coins = computed(() =>
  sortMarkets(filterMarkets(applyLiveQuotes(pageCoins.value, quotes.value), debouncedSearch.value), sort.value.key, sort.value.dir),
)
const hasNext = computed(() => (markets.value?.data.length ?? 0) === perPage.value)
const isFallback = computed(() => markets.value?.meta.source === 'fallback' || global.value?.meta.source === 'fallback')

// Auto-refresh while the tab is visible
const { lastRun, running } = usePolling(() => Promise.all([refresh(), refreshGlobal()]), config.public.refreshInterval)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>Crypto markets</h1>
        <p>Top cryptocurrencies by market capitalization, updated every minute.</p>
      </div>
      <ClientOnly>
        <LiveStatus
          :status="liveStatus"
          :live-count="liveCount"
          :last-updated="lastRun"
          :refreshing="running"
        />
      </ClientOnly>
    </div>

    <DataSourceNotice :show="isFallback" />

    <GlobalStats
      :stats="global?.data"
      :loading="globalStatus === 'pending'"
    />

    <section
      class="markets"
      aria-labelledby="markets-title"
    >
      <div class="toolbar">
        <h2
          id="markets-title"
          class="sr-only"
        >
          Coins
        </h2>
        <label class="search">
          <AppIcon
            name="search"
            class="search__icon"
          />
          <span class="sr-only">Search coins on this page</span>
          <input
            v-model="search"
            class="input search__input"
            type="search"
            placeholder="Search by name or symbol"
            autocomplete="off"
          >
        </label>
        <label class="per-page">
          <span>Rows</span>
          <select
            v-model.number="perPage"
            class="input"
          >
            <option
              v-for="n in PER_PAGE_OPTIONS"
              :key="n"
              :value="n"
            >{{ n }}</option>
          </select>
        </label>
      </div>

      <div
        v-if="error && !markets"
        class="alert alert--error"
        role="alert"
      >
        <AppIcon name="alert" />
        <span>Could not load market data. {{ error.statusMessage }}</span>
        <BaseButton
          size="sm"
          @click="refresh()"
        >
          Retry
        </BaseButton>
      </div>

      <MarketTable
        v-model:sort="sort"
        :coins="coins"
        :loading="status === 'pending'"
        :empty-text="search ? `No coins on this page match “${search}”.` : 'No coins to show.'"
      />

      <BasePagination
        v-model="page"
        :has-next="hasNext"
        :disabled="status === 'pending'"
      />
    </section>
  </div>
</template>

<style lang="scss" scoped>
.markets {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.search {
  position: relative;
  flex: 1 1 260px;
  max-width: 420px;
}

.search__icon {
  position: absolute;
  top: 50%;
  left: 12px;
  transform: translateY(-50%);
  color: var(--text-3);
  pointer-events: none;
}

.search__input {
  padding-left: 38px;
}

.per-page {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  font-size: 0.85rem;
  color: var(--text-2);

  select {
    width: auto;
  }
}
</style>
