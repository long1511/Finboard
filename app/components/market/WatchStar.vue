<script setup lang="ts">
const props = defineProps<{ coinId: string, coinName: string }>()
const watchlist = useWatchlistStore()
const active = computed(() => watchlist.has(props.coinId))
</script>

<template>
  <button
    type="button"
    class="star"
    :class="{ 'is-active': active }"
    :aria-pressed="active"
    :aria-label="active ? `Remove ${coinName} from watchlist` : `Add ${coinName} to watchlist`"
    :title="active ? 'Remove from watchlist' : 'Add to watchlist'"
    @click.stop="watchlist.toggle(coinId)"
  >
    <AppIcon
      name="star"
      :filled="active"
    />
  </button>
</template>

<style scoped>
.star {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--text-3);
  transition: color 160ms ease, background-color 160ms ease, transform 120ms ease;
}

.star:hover {
  color: #f59e0b;
  background: var(--surface-2);
}

.star:active {
  transform: scale(0.9);
}

.star.is-active {
  color: #f59e0b;
}
</style>
