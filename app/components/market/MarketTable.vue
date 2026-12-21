<script setup lang="ts">
import type { CoinMarket } from '#shared/types/market'
import { nextSort, type SortKey, type SortState } from '#shared/utils/market'
import { formatCompactCurrency } from '#shared/utils/format'

const props = withDefaults(defineProps<{ coins: readonly CoinMarket[], loading?: boolean, skeletonRows?: number, emptyText?: string }>(), {
  loading: false,
  skeletonRows: 10,
  emptyText: 'No coins match your search.',
})
const sort = defineModel<SortState>('sort', { required: true })

interface Column {
  key: SortKey
  label: string
  align: 'left' | 'right'
  hide?: 'sm' | 'md' | 'lg'
}

/** `hide`: column is hidden below that breakpoint to keep the table readable on phones */
const columns: Column[] = [
  { key: 'rank', label: '#', align: 'left', hide: 'sm' },
  { key: 'name', label: 'Coin', align: 'left' },
  { key: 'price', label: 'Price', align: 'right' },
  { key: 'change1h', label: '1h', align: 'right', hide: 'lg' },
  { key: 'change24h', label: '24h', align: 'right' },
  { key: 'change7d', label: '7d', align: 'right', hide: 'md' },
  { key: 'marketCap', label: 'Market cap', align: 'right', hide: 'md' },
  { key: 'volume24h', label: 'Volume (24h)', align: 'right', hide: 'lg' },
]

function ariaSort(key: SortKey) {
  if (sort.value.key !== key) return 'none'
  return sort.value.dir === 'asc' ? 'ascending' : 'descending'
}

function sortIcon(key: SortKey) {
  if (sort.value.key !== key) return 'sort' as const
  return sort.value.dir === 'asc' ? ('sort-up' as const) : ('sort-down' as const)
}

const showSkeleton = computed(() => props.loading && props.coins.length === 0)
</script>

<template>
  <div class="table-wrap">
    <table class="table">
      <thead>
        <tr>
          <th class="col-star">
            <span class="sr-only">Watchlist</span>
          </th>
          <th
            v-for="col in columns"
            :key="col.key"
            scope="col"
            :class="[`align-${col.align}`, col.hide && `hide-${col.hide}`]"
            :aria-sort="ariaSort(col.key)"
          >
            <button
              type="button"
              class="sort-btn"
              :class="{ 'is-active': sort.key === col.key }"
              @click="sort = nextSort(sort, col.key)"
            >
              {{ col.label }}
              <AppIcon
                :name="sortIcon(col.key)"
                size="0.9em"
              />
            </button>
          </th>
          <th
            scope="col"
            class="align-right hide-md col-spark"
          >
            Last 7 days
          </th>
        </tr>
      </thead>

      <tbody v-if="showSkeleton">
        <tr
          v-for="i in skeletonRows"
          :key="i"
          class="row--skeleton"
        >
          <td class="col-star" />
          <td class="hide-sm">
            <BaseSkeleton width="18px" />
          </td>
          <td>
            <span class="coin">
              <BaseSkeleton
                circle
                width="28px"
                height="28px"
              />
              <BaseSkeleton width="110px" />
            </span>
          </td>
          <td class="align-right">
            <BaseSkeleton width="80px" />
          </td>
          <td class="align-right hide-lg">
            <BaseSkeleton width="48px" />
          </td>
          <td class="align-right">
            <BaseSkeleton width="52px" />
          </td>
          <td class="align-right hide-md">
            <BaseSkeleton width="52px" />
          </td>
          <td class="align-right hide-md">
            <BaseSkeleton width="70px" />
          </td>
          <td class="align-right hide-lg">
            <BaseSkeleton width="70px" />
          </td>
          <td class="align-right hide-md">
            <BaseSkeleton
              width="120px"
              height="32px"
            />
          </td>
        </tr>
      </tbody>

      <tbody
        v-else
        :class="{ 'is-refreshing': loading }"
      >
        <tr
          v-for="coin in coins"
          :key="coin.id"
          class="row"
          @click="navigateTo(`/coins/${coin.id}`)"
        >
          <td class="col-star">
            <WatchStar
              :coin-id="coin.id"
              :coin-name="coin.name"
            />
          </td>
          <td class="hide-sm muted num">
            {{ coin.rank ?? '—' }}
          </td>
          <td>
            <NuxtLink
              :to="`/coins/${coin.id}`"
              class="coin"
              @click.stop
            >
              <CoinAvatar
                :src="coin.image"
                :name="coin.name"
              />
              <span class="coin__name">{{ coin.name }}</span>
              <span class="coin__symbol">{{ coin.symbol.toUpperCase() }}</span>
            </NuxtLink>
          </td>
          <td class="align-right strong">
            <LivePrice :value="coin.price" />
          </td>
          <td class="align-right hide-lg">
            <ChangeBadge :value="coin.change1h" />
          </td>
          <td class="align-right">
            <ChangeBadge :value="coin.change24h" />
          </td>
          <td class="align-right hide-md">
            <ChangeBadge :value="coin.change7d" />
          </td>
          <td class="align-right hide-md num">
            {{ formatCompactCurrency(coin.marketCap) }}
          </td>
          <td class="align-right hide-lg num">
            {{ formatCompactCurrency(coin.volume24h) }}
          </td>
          <td class="align-right hide-md col-spark">
            <SparklineChart
              :data="coin.sparkline"
              :trend="(coin.change7d ?? 0) < 0 ? 'down' : 'up'"
              class="spark-cell"
            />
          </td>
        </tr>
        <tr v-if="!loading && coins.length === 0">
          <td
            colspan="10"
            class="empty-row"
          >
            {{ emptyText }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style lang="scss" scoped>
.table-wrap {
  @include card;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;

  th,
  td {
    padding: 12px 10px;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
  }

  th {
    position: sticky;
    top: 0;
    background: var(--surface);
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text-3);
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }
}

.align-left {
  text-align: left;
}

.align-right {
  text-align: right;

  .sort-btn {
    justify-content: flex-end;
    margin-left: auto;
  }
}

.col-star {
  width: 44px;
  padding-left: 8px !important;
  padding-right: 0 !important;
}

.col-spark {
  width: 140px;
}

.sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;

  :deep(.icon) {
    opacity: 0.35;
  }

  &:hover,
  &.is-active {
    color: var(--text);

    :deep(.icon) {
      opacity: 1;
    }
  }
}

.row {
  cursor: pointer;
  transition: background-color 120ms ease;

  &:hover {
    background: var(--surface-hover);
  }
}

.is-refreshing {
  opacity: 0.6;
  transition: opacity 150ms ease;
}

.coin {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: 240px;
}

.coin__name {
  @include truncate;
  font-weight: 600;
}

.coin__symbol {
  color: var(--text-3);
  font-size: 0.82rem;
  font-weight: 600;
}

.strong {
  font-weight: 600;
}

.spark-cell {
  margin-left: auto;
}

.empty-row {
  padding: 40px 16px !important;
  text-align: center;
  color: var(--text-2);
}

// Responsive column hiding (mobile-first)
.hide-sm {
  @include down(sm) {
    display: none;
  }
}

.hide-md {
  @include down(md) {
    display: none;
  }
}

.hide-lg {
  @include down(lg) {
    display: none;
  }
}

@include down(sm) {
  .table {
    font-size: 0.88rem;

    th,
    td {
      padding: 10px 6px;
    }
  }

  .coin__symbol {
    display: none;
  }

  .coin {
    max-width: 150px;
  }
}
</style>
