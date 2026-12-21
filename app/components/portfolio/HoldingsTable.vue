<script setup lang="ts">
import type { Holding } from '#shared/utils/portfolio'
import { formatCurrency, formatPrice, formatQuantity, formatSignedCurrency } from '#shared/utils/format'

defineProps<{ holdings: readonly Holding[], changes: Readonly<Record<string, number | null>>, loading?: boolean }>()
const emit = defineEmits<{ trade: [coinId: string] }>()

function tone(value: number | null) {
  if (value == null || Math.abs(value) < 0.005) return ''
  return value > 0 ? 'up' : 'down'
}
</script>

<template>
  <div class="table-wrap">
    <table class="table">
      <thead>
        <tr>
          <th scope="col">
            Asset
          </th>
          <th
            scope="col"
            class="r hide-md"
          >
            Price
          </th>
          <th
            scope="col"
            class="r"
          >
            Holdings
          </th>
          <th
            scope="col"
            class="r hide-lg"
          >
            Avg. cost
          </th>
          <th
            scope="col"
            class="r"
          >
            P&amp;L
          </th>
          <th
            scope="col"
            class="hide-md alloc-col"
          >
            Allocation
          </th>
          <th scope="col">
            <span class="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="h in holdings"
          :key="h.coinId"
        >
          <td>
            <NuxtLink
              :to="`/coins/${h.coinId}`"
              class="asset"
            >
              <CoinAvatar
                :src="h.image"
                :name="h.name"
              />
              <span>
                <strong>{{ h.name }}</strong>
                <small>{{ h.symbol.toUpperCase() }}</small>
              </span>
            </NuxtLink>
          </td>
          <td class="r hide-md num">
            <div><LivePrice :value="h.currentPrice" /></div>
            <ChangeBadge :value="changes[h.coinId]" />
          </td>
          <td class="r num">
            <div class="strong">
              <BaseSkeleton
                v-if="loading && h.marketValue == null"
                width="70px"
              />
              <template v-else>
                {{ formatCurrency(h.marketValue) }}
              </template>
            </div>
            <small class="muted">{{ formatQuantity(h.quantity) }} {{ h.symbol.toUpperCase() }}</small>
          </td>
          <td class="r hide-lg num">
            {{ formatPrice(h.avgCost) }}
          </td>
          <td
            class="r num"
            :class="tone(h.unrealizedPnl)"
          >
            <div class="strong">
              {{ formatSignedCurrency(h.unrealizedPnl) }}
            </div>
            <ChangeBadge :value="h.unrealizedPnlPct" />
          </td>
          <td class="hide-md alloc-col">
            <div class="alloc">
              <div
                class="alloc__bar"
                role="presentation"
              >
                <span :style="{ width: `${Math.min(100, h.allocationPct)}%` }" />
              </div>
              <span class="num">{{ h.allocationPct.toFixed(1) }}%</span>
            </div>
          </td>
          <td class="r">
            <BaseButton
              size="sm"
              variant="ghost"
              :aria-label="`Add transaction for ${h.name}`"
              @click="emit('trade', h.coinId)"
            >
              <AppIcon name="plus" />
            </BaseButton>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style lang="scss" scoped>
.table-wrap {
  overflow-x: auto;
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
    text-align: left;
  }

  th {
    font-size: 0.78rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text-3);
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }

  .r {
    text-align: right;
  }
}

.asset {
  display: inline-flex;
  align-items: center;
  gap: 10px;

  span {
    display: grid;
  }

  small {
    color: var(--text-3);
    font-weight: 600;
  }

  &:hover strong {
    color: var(--accent);
  }
}

.strong {
  font-weight: 600;
}

.up .strong {
  color: var(--up);
}

.down .strong {
  color: var(--down);
}

.alloc-col {
  width: 160px;
}

.alloc {
  display: grid;
  grid-template-columns: 1fr 48px;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--text-2);
}

.alloc__bar {
  height: 6px;
  border-radius: 999px;
  background: var(--surface-2);
  overflow: hidden;

  span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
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
    th,
    td {
      padding: 10px 6px;
    }
  }
}
</style>
