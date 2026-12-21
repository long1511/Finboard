<script setup lang="ts">
import type { GlobalStats } from '#shared/types/market'
import { formatCompactCurrency, formatNumber, formatPercent } from '#shared/utils/format'

defineProps<{ stats: GlobalStats | null | undefined, loading?: boolean }>()
</script>

<template>
  <section
    class="global"
    aria-label="Global market statistics"
  >
    <StatCard
      label="Market cap"
      :value="formatCompactCurrency(stats?.totalMarketCap)"
      :loading="loading && !stats"
    >
      <ChangeBadge
        v-if="stats"
        :value="stats.marketCapChange24h"
      />
      <span v-if="stats"> 24h</span>
    </StatCard>
    <StatCard
      label="24h volume"
      :value="formatCompactCurrency(stats?.totalVolume)"
      :loading="loading && !stats"
    />
    <StatCard
      label="BTC dominance"
      :value="formatPercent(stats?.btcDominance, { signed: false, digits: 1 })"
      :loading="loading && !stats"
    >
      <span v-if="stats">ETH {{ formatPercent(stats.ethDominance, { signed: false, digits: 1 }) }}</span>
    </StatCard>
    <StatCard
      label="Active coins"
      :value="formatNumber(stats?.activeCoins, 0)"
      :loading="loading && !stats"
    />
  </section>
</template>

<style lang="scss" scoped>
.global {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  @include up(lg) {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }
}
</style>
