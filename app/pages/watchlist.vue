<script setup lang="ts">
import type { ApiResponse } from '#shared/types/api'
import type { CoinMarket } from '#shared/types/market'
import { sortMarkets, type SortState } from '#shared/utils/market'
import { applyLiveQuotes } from '#shared/utils/live'

// Client-only route (see routeRules): the list is stored in localStorage
useSeoMeta({ title: 'Watchlist', description: 'Coins you are keeping an eye on.' })

const watchlist = useWatchlistStore()
const config = useRuntimeConfig()
const sort = ref<SortState>({ key: 'rank', dir: 'asc' })

const ids = computed(() => [...watchlist.ids].sort().join(','))

// Only call the API when there is something to fetch
const { data, status, execute, refresh } = useFetch<ApiResponse<CoinMarket[]>>('/api/markets', {
  query: { ids, perPage: 100 },
  server: false,
  immediate: false,
  watch: false,
})
watch(ids, (value) => {
  if (value) void execute()
}, { immediate: true })

const { lastRun, running } = usePolling(() => (ids.value ? refresh() : undefined), config.public.refreshInterval)

// Keep rows of coins removed from the list out immediately (no refetch needed)
const watched = computed(() => (data.value?.data ?? []).filter(c => watchlist.has(c.id)))
const { quotes, liveCount, status: liveStatus } = useLiveQuotes(watched)
const coins = computed(() => sortMarkets(applyLiveQuotes(watched.value, quotes.value), sort.value.key, sort.value.dir))
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>Watchlist</h1>
        <p>Star coins on the markets page to follow them here.</p>
      </div>
      <LiveStatus
        v-if="watchlist.count > 0"
        :status="liveStatus"
        :live-count="liveCount"
        :last-updated="lastRun"
        :refreshing="running"
      />
    </div>

    <DataSourceNotice :show="data?.meta.source === 'fallback'" />

    <div
      v-if="!watchlist.hydrated"
      class="panel"
    >
      <BaseSkeleton height="200px" />
    </div>

    <section
      v-else-if="watchlist.count === 0"
      class="panel"
    >
      <EmptyState
        icon="star"
        title="No coins yet"
        description="Tap the star next to any coin to add it to your watchlist."
      >
        <BaseButton
          variant="primary"
          @click="navigateTo('/')"
        >
          Browse markets
        </BaseButton>
      </EmptyState>
    </section>

    <MarketTable
      v-else
      v-model:sort="sort"
      :coins="coins"
      :loading="status === 'pending' || status === 'idle'"
      :skeleton-rows="Math.min(watchlist.count, 10)"
    />
  </div>
</template>
