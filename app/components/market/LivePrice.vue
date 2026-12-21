<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { formatPrice } from '#shared/utils/format'

/**
 * Price that briefly flashes green/red when it changes (like a trading terminal).
 * Changing `flashKey` re-creates the span, which restarts the CSS animation
 * even when the price moves in the same direction twice in a row.
 */
const props = defineProps<{ value: number | null | undefined }>()

const flash = ref<'up' | 'down' | null>(null)
const flashKey = ref(0)
let timer: ReturnType<typeof setTimeout> | undefined

watch(() => props.value, (next, prev) => {
  if (next == null || prev == null || next === prev) return
  flash.value = next > prev ? 'up' : 'down'
  flashKey.value++
  clearTimeout(timer)
  timer = setTimeout(() => {
    flash.value = null
  }, 900)
})

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <span
    :key="flashKey"
    class="live-price num"
    :class="flash && `is-${flash}`"
    :data-flash="flash ?? undefined"
  >{{ formatPrice(value) }}</span>
</template>

<style scoped>
.live-price {
  display: inline-block;
  padding: 1px 4px;
  margin: -1px -4px;
  border-radius: 4px;
}

.is-up {
  animation: flash-up 0.9s ease-out;
}

.is-down {
  animation: flash-down 0.9s ease-out;
}

@keyframes flash-up {
  0%,
  35% {
    background: var(--up-soft);
    color: var(--up);
  }
}

@keyframes flash-down {
  0%,
  35% {
    background: var(--down-soft);
    color: var(--down);
  }
}
</style>
