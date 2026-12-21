<script setup lang="ts">
import type { Transaction } from '#shared/utils/portfolio'
import { formatCurrency, formatDate, formatPrice, formatQuantity } from '#shared/utils/format'

const props = defineProps<{ transactions: readonly Transaction[] }>()
const emit = defineEmits<{ edit: [tx: Transaction], remove: [tx: Transaction] }>()

const PAGE_SIZE = 10
const visible = ref(PAGE_SIZE)

// Newest first
const sorted = computed(() => [...props.transactions].sort((a, b) => b.date.localeCompare(a.date)))
const shown = computed(() => sorted.value.slice(0, visible.value))

function total(tx: Transaction) {
  const gross = tx.quantity * tx.price
  return tx.type === 'buy' ? gross + tx.fee : gross - tx.fee
}
</script>

<template>
  <div>
    <ul class="tx-list">
      <li
        v-for="tx in shown"
        :key="tx.id"
        class="tx"
      >
        <span
          class="tx__type"
          :class="`tx__type--${tx.type}`"
        >{{ tx.type }}</span>

        <div class="tx__coin">
          <CoinAvatar
            :src="tx.image"
            :name="tx.name"
            :size="26"
          />
          <div>
            <strong>{{ tx.name }}</strong>
            <small>{{ formatDate(tx.date) }}<template v-if="tx.note"> · {{ tx.note }}</template></small>
          </div>
        </div>

        <div class="tx__amount num">
          <strong>{{ tx.type === 'buy' ? '+' : '-' }}{{ formatQuantity(tx.quantity) }} {{ tx.symbol.toUpperCase() }}</strong>
          <small>@ {{ formatPrice(tx.price) }} · {{ formatCurrency(total(tx)) }}</small>
        </div>

        <div class="tx__actions">
          <BaseButton
            size="sm"
            variant="ghost"
            :aria-label="`Edit ${tx.type} of ${tx.name} on ${tx.date}`"
            @click="emit('edit', tx)"
          >
            <AppIcon name="edit" />
          </BaseButton>
          <BaseButton
            size="sm"
            variant="ghost"
            :aria-label="`Delete ${tx.type} of ${tx.name} on ${tx.date}`"
            @click="emit('remove', tx)"
          >
            <AppIcon name="trash" />
          </BaseButton>
        </div>
      </li>
    </ul>

    <div
      v-if="sorted.length > visible"
      class="tx-more"
    >
      <BaseButton
        size="sm"
        @click="visible += PAGE_SIZE"
      >
        Show more ({{ sorted.length - visible }} left)
      </BaseButton>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.tx-list {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tx {
  display: grid;
  grid-template-columns: auto 1fr auto;
  grid-template-areas:
    'type coin actions'
    'type amount actions';
  align-items: center;
  gap: 4px 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border);

  &:last-child {
    border-bottom: 0;
  }

  @include up(md) {
    grid-template-columns: 56px 1fr auto auto;
    grid-template-areas: 'type coin amount actions';
    gap: 16px;
  }

  small {
    display: block;
    color: var(--text-3);
    font-size: 0.8rem;
  }
}

.tx__type {
  grid-area: type;
  align-self: start;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.04em;

  @include up(md) {
    align-self: center;
  }

  &--buy {
    background: var(--up-soft);
    color: var(--up);
  }

  &--sell {
    background: var(--down-soft);
    color: var(--down);
  }
}

.tx__coin {
  grid-area: coin;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;

  div {
    min-width: 0;
  }

  small {
    @include truncate;
  }
}

.tx__amount {
  grid-area: amount;

  @include up(md) {
    text-align: right;
  }
}

.tx__actions {
  grid-area: actions;
  display: flex;
  gap: 2px;
}

.tx-more {
  display: flex;
  justify-content: center;
  padding-top: 12px;
}
</style>
