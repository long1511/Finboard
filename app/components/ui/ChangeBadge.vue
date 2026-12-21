<script setup lang="ts">
// Explicit imports (instead of Nuxt auto-imports) keep this component unit-testable in plain Vitest
import { computed } from 'vue'
import { formatPercent } from '#shared/utils/format'

const props = withDefaults(defineProps<{ value: number | null | undefined, pill?: boolean, digits?: number }>(), {
  pill: false,
  digits: 2,
})

const tone = computed<'up' | 'down' | 'flat'>(() => {
  const v = props.value
  if (v == null || !Number.isFinite(v) || Math.abs(v) < 0.5 * 10 ** -props.digits) return 'flat'
  return v > 0 ? 'up' : 'down'
})

const text = computed(() => formatPercent(props.value == null ? props.value : Math.abs(props.value), { signed: false, digits: props.digits }))
</script>

<template>
  <span
    class="change num"
    :class="[`change--${tone}`, { 'change--pill': pill }]"
  >
    <svg
      v-if="tone !== 'flat'"
      class="change__arrow"
      viewBox="0 0 10 10"
      aria-hidden="true"
    >
      <path :d="tone === 'up' ? 'M5 2 9 8H1z' : 'M5 8 1 2h8z'" />
    </svg>
    <span
      v-if="tone !== 'flat'"
      class="sr-only"
    >{{ tone === 'up' ? 'up' : 'down' }}</span>
    {{ text }}
  </span>
</template>

<style scoped>
.change {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 600;
  white-space: nowrap;
}

.change--up {
  color: var(--up);
}

.change--down {
  color: var(--down);
}

.change--flat {
  color: var(--text-3);
}

.change--pill {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 0.85em;
}

.change--pill.change--up {
  background: var(--up-soft);
}

.change--pill.change--down {
  background: var(--down-soft);
}

.change--pill.change--flat {
  background: var(--surface-2);
}

.change__arrow {
  flex: none;
  width: 0.6em;
  height: 0.6em;
  fill: currentColor;
}
</style>
