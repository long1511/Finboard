<script setup lang="ts">
import type { ApiResponse } from '#shared/types/api'
import type { ChartDays, CoinDetail, CoinOption, PricePoint } from '#shared/types/market'
import {
  formatCompactCurrency,
  formatCompactNumber,
  formatDate,
  formatPercent,
  formatPrice,
} from '#shared/utils/format'

const route = useRoute()
const id = computed(() => String(route.params.id))

// SSR: coin details are in the initial HTML (SEO, social previews)
const { data: coin, error } = await useFetch<ApiResponse<CoinDetail>>(() => `/api/coins/${id.value}`)
if (error.value || !coin.value) {
  throw createError({
    statusCode: error.value?.statusCode ?? 404,
    statusMessage: error.value?.statusMessage ?? 'Coin not found',
    fatal: true,
  })
}
const detail = computed(() => coin.value!.data)

// Real-time price in the header (validated against the CoinGecko price)
const { quotes, status: liveStatus } = useLiveQuotes(() => [{ id: detail.value.id, symbol: detail.value.symbol, price: detail.value.price }])
const liveQuote = computed(() => quotes.value[detail.value.id])
const currentPrice = computed(() => liveQuote.value?.price ?? detail.value.price)
const currentChange = computed(() => liveQuote.value?.change24h ?? detail.value.change24h)

// The chart is interactive only, so it loads on the client and does not block SSR
const RANGES: { value: ChartDays, label: string }[] = [
  { value: '1', label: '24H' },
  { value: '7', label: '7D' },
  { value: '30', label: '30D' },
  { value: '90', label: '90D' },
  { value: '365', label: '1Y' },
]
const days = ref<ChartDays>('7')
const { data: chart, status: chartStatus } = useLazyFetch<ApiResponse<PricePoint[]>>(() => `/api/coins/${id.value}/chart`, {
  query: { days },
  server: false,
})
const points = computed(() => chart.value?.data ?? [])
const rangeChange = computed(() => {
  const first = points.value[0]?.p
  const last = points.value[points.value.length - 1]?.p
  return first && last ? ((last - first) / first) * 100 : null
})

const isFallback = computed(() => coin.value?.meta.source === 'fallback' || chart.value?.meta.source === 'fallback')

useSeoMeta({
  title: () => `${detail.value.name} (${detail.value.symbol.toUpperCase()}) price`,
  description: () => `${detail.value.name} price today is ${formatPrice(detail.value.price)}, market cap ${formatCompactCurrency(detail.value.marketCap)}. Live chart and stats.`,
  ogImage: () => detail.value.image,
})

const stats = computed(() => {
  const d = detail.value
  return [
    { label: 'Market cap', value: formatCompactCurrency(d.marketCap) },
    { label: 'Volume (24h)', value: formatCompactCurrency(d.volume24h) },
    { label: 'Fully diluted valuation', value: formatCompactCurrency(d.fullyDilutedValuation) },
    { label: 'Circulating supply', value: `${formatCompactNumber(d.circulatingSupply)} ${d.symbol.toUpperCase()}` },
    { label: 'Max supply', value: d.maxSupply ? `${formatCompactNumber(d.maxSupply)} ${d.symbol.toUpperCase()}` : '∞' },
    { label: '24h range', value: `${formatPrice(d.low24h)} – ${formatPrice(d.high24h)}` },
    { label: 'All-time high', value: formatPrice(d.ath), sub: d.athDate ? `${formatPercent(d.athChangePct)} · ${formatDate(d.athDate)}` : formatPercent(d.athChangePct) },
    { label: 'All-time low', value: formatPrice(d.atl), sub: d.atlDate ? formatDate(d.atlDate) : '' },
  ]
})

const performance = computed(() => [
  { label: '1h', value: detail.value.change1h },
  { label: '24h', value: detail.value.change24h },
  { label: '7d', value: detail.value.change7d },
  { label: '30d', value: detail.value.change30d },
  { label: '1y', value: detail.value.change1y },
])

const showFullDescription = ref(false)
const description = computed(() => detail.value.description)
const isLongDescription = computed(() => description.value.length > 600)

// Add-to-portfolio modal
const tradeOpen = ref(false)
const initialCoin = computed<CoinOption>(() => ({
  id: detail.value.id,
  symbol: detail.value.symbol,
  name: detail.value.name,
  image: detail.value.image,
  price: currentPrice.value,
}))
const justAdded = ref(false)
function onSaved() {
  tradeOpen.value = false
  justAdded.value = true
  setTimeout(() => (justAdded.value = false), 4000)
}
</script>

<template>
  <div class="page">
    <NuxtLink
      to="/"
      class="back"
    >
      <AppIcon name="arrow-left" />
      Markets
    </NuxtLink>

    <DataSourceNotice :show="isFallback" />

    <header class="coin-head">
      <div class="coin-head__id">
        <CoinAvatar
          :src="detail.image"
          :name="detail.name"
          :size="48"
        />
        <div>
          <h1>
            {{ detail.name }}
            <span class="coin-head__symbol">{{ detail.symbol.toUpperCase() }}</span>
          </h1>
          <p class="muted">
            <span v-if="detail.rank">Rank #{{ detail.rank }}</span>
            <template v-if="detail.categories.length">
              · {{ detail.categories.slice(0, 2).join(', ') }}
            </template>
          </p>
        </div>
      </div>

      <div class="coin-head__price">
        <p class="price">
          <LivePrice :value="currentPrice" />
        </p>
        <ChangeBadge
          :value="currentChange"
          pill
        />
        <span class="muted small">24h</span>
        <ClientOnly>
          <LiveStatus
            v-if="liveQuote"
            :status="liveStatus"
            :live-count="1"
          />
        </ClientOnly>
      </div>

      <div class="coin-head__actions">
        <ClientOnly>
          <WatchStar
            :coin-id="detail.id"
            :coin-name="detail.name"
            class="star-btn"
          />
          <template #fallback>
            <span class="star-btn star-placeholder" />
          </template>
        </ClientOnly>
        <BaseButton
          variant="primary"
          @click="tradeOpen = true"
        >
          <AppIcon name="plus" />
          Add to portfolio
        </BaseButton>
      </div>
    </header>

    <Transition name="fade">
      <div
        v-if="justAdded"
        class="alert alert--success"
        role="status"
      >
        Transaction saved.
        <NuxtLink
          to="/portfolio"
          class="alert-link"
        >View portfolio →</NuxtLink>
      </div>
    </Transition>

    <div class="layout-grid">
      <section
        class="panel chart-panel"
        aria-labelledby="chart-title"
      >
        <div class="panel__title">
          <div class="chart-title">
            <h2 id="chart-title">
              Price chart
            </h2>
            <ChangeBadge
              v-if="rangeChange != null"
              :value="rangeChange"
              pill
            />
          </div>
          <SegmentedControl
            v-model="days"
            :options="RANGES"
            label="Chart range"
          />
        </div>
        <PriceChart
          :points="points"
          :days="days"
          :loading="chartStatus === 'pending' || chartStatus === 'idle'"
        />
      </section>

      <aside
        class="panel perf-panel"
        aria-labelledby="perf-title"
      >
        <h2
          id="perf-title"
          class="panel__title"
        >
          Performance
        </h2>
        <ul class="perf">
          <li
            v-for="item in performance"
            :key="item.label"
          >
            <span class="muted">{{ item.label }}</span>
            <ChangeBadge :value="item.value" />
          </li>
        </ul>
      </aside>
    </div>

    <section
      class="panel"
      aria-labelledby="stats-title"
    >
      <h2
        id="stats-title"
        class="panel__title"
      >
        Market stats
      </h2>
      <dl class="stats">
        <div
          v-for="item in stats"
          :key="item.label"
          class="stats__item"
        >
          <dt>{{ item.label }}</dt>
          <dd class="num">
            {{ item.value }}
            <small v-if="item.sub">{{ item.sub }}</small>
          </dd>
        </div>
      </dl>
    </section>

    <section
      v-if="description"
      class="panel"
      aria-labelledby="about-title"
    >
      <div class="panel__title">
        <h2 id="about-title">
          About {{ detail.name }}
        </h2>
        <a
          v-if="detail.homepage"
          :href="detail.homepage"
          target="_blank"
          rel="noopener noreferrer nofollow"
          class="homepage"
        >
          Website
          <AppIcon name="external" />
        </a>
      </div>
      <!-- Plain text (HTML stripped on the server): no v-html, no XSS -->
      <p
        class="description"
        :class="{ 'is-clamped': isLongDescription && !showFullDescription }"
      >
        {{ description }}
      </p>
      <button
        v-if="isLongDescription"
        type="button"
        class="read-more"
        :aria-expanded="showFullDescription"
        @click="showFullDescription = !showFullDescription"
      >
        {{ showFullDescription ? 'Show less' : 'Read more' }}
      </button>
    </section>

    <BaseModal
      v-model="tradeOpen"
      :title="`Add ${detail.name} transaction`"
      description="Record a buy or sell. Data is stored only in this browser."
    >
      <TransactionForm
        v-if="tradeOpen"
        :initial-coin="initialCoin"
        @saved="onSaved"
        @cancel="tradeOpen = false"
      />
    </BaseModal>
  </div>
</template>

<style lang="scss" scoped>
.back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  justify-self: start;
  color: var(--text-2);
  font-weight: 600;
  font-size: 0.9rem;

  &:hover {
    color: var(--accent);
  }
}

.coin-head {
  display: grid;
  gap: 16px;

  @include up(md) {
    grid-template-columns: 1fr auto;
    grid-template-areas:
      'id actions'
      'price actions';
    align-items: center;
  }
}

.coin-head__id {
  grid-area: id;
  display: flex;
  align-items: center;
  gap: 14px;
}

.coin-head__symbol {
  margin-left: 6px;
  font-size: 0.55em;
  font-weight: 600;
  color: var(--text-3);
  vertical-align: middle;
}

.coin-head__price {
  grid-area: price;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;

  .price {
    font-size: clamp(1.8rem, 1.4rem + 1.6vw, 2.6rem);
    font-weight: 800;
    letter-spacing: -0.02em;
  }
}

.small {
  font-size: 0.85rem;
}

.coin-head__actions {
  grid-area: actions;
  display: flex;
  align-items: center;
  gap: 8px;
}

.star-btn {
  width: 42px;
  height: 42px;
  border: 1px solid var(--border-strong);
  background: var(--surface);
}

.star-placeholder {
  display: block;
  border-radius: 8px;
}

.alert-link {
  margin-left: auto;
  font-weight: 700;
}

.layout-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;

  @include up(lg) {
    grid-template-columns: minmax(0, 1fr) 260px;
  }
}

.chart-panel .panel__title {
  flex-wrap: wrap;
}

.chart-title {
  display: flex;
  align-items: center;
  gap: 10px;
}

.perf {
  display: grid;
  // Wraps onto a second row on narrow screens instead of forcing 5 columns
  grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;

  @include up(lg) {
    grid-template-columns: 1fr;
  }

  li {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 10px 6px;
    border-radius: var(--radius-md);
    background: var(--surface-2);
    font-size: 0.85rem;

    @include up(lg) {
      display: flex;
      justify-content: space-between;
      padding: 12px 14px;
    }
  }
}

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  margin: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.stats__item {
  padding: 14px 16px;
  // Hairline grid that leaves no coloured gap in a half-empty last row
  box-shadow: 1px 0 0 var(--border), 0 1px 0 var(--border);

  dt {
    font-size: 0.8rem;
    color: var(--text-3);
    margin-bottom: 4px;
  }

  dd {
    margin: 0;
    font-weight: 700;
  }

  small {
    display: block;
    font-weight: 500;
    font-size: 0.78rem;
    color: var(--text-2);
  }
}

.homepage {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--accent);
  font-weight: 600;
  font-size: 0.9rem;
}

.description {
  white-space: pre-line;
  color: var(--text-2);
  line-height: 1.7;

  &.is-clamped {
    display: -webkit-box;
    -webkit-line-clamp: 5;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}

.read-more {
  margin-top: 8px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--accent);
  font-weight: 600;
}
</style>
