<script setup lang="ts">
import { computed, useId } from 'vue'
import { buildChartGeometry } from '#shared/utils/chart'

/** Tiny 7-day trend line for table rows. Pure SVG, no chart library. */
const props = withDefaults(
  defineProps<{ data: readonly number[], width?: number, height?: number, trend?: 'up' | 'down' | 'auto' }>(),
  { width: 120, height: 36, trend: 'auto' },
)

const gradientId = `spark-${useId()}`

const direction = computed(() => {
  if (props.trend !== 'auto') return props.trend
  const first = props.data[0]
  const last = props.data[props.data.length - 1]
  return first != null && last != null && last < first ? 'down' : 'up'
})

const geometry = computed(() =>
  buildChartGeometry(
    props.data.map((p, i) => ({ t: i, p })),
    { width: props.width, height: props.height, padding: { top: 3, bottom: 3, left: 1, right: 1 } },
  ),
)
</script>

<template>
  <svg
    v-if="data.length > 1"
    class="spark"
    :class="`spark--${direction}`"
    :viewBox="`0 0 ${width} ${height}`"
    :width="width"
    :height="height"
    preserveAspectRatio="none"
    role="img"
    :aria-label="`7-day trend: ${direction}`"
  >
    <defs>
      <linearGradient
        :id="gradientId"
        x1="0"
        y1="0"
        x2="0"
        y2="1"
      >
        <stop
          offset="0%"
          stop-color="currentColor"
          stop-opacity="0.22"
        />
        <stop
          offset="100%"
          stop-color="currentColor"
          stop-opacity="0"
        />
      </linearGradient>
    </defs>
    <path
      class="spark__area"
      :d="geometry.areaPath"
      :fill="`url(#${gradientId})`"
    />
    <path
      class="spark__line"
      :d="geometry.linePath"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linejoin="round"
      stroke-linecap="round"
      vector-effect="non-scaling-stroke"
    />
  </svg>
  <span
    v-else
    class="spark-empty"
  >—</span>
</template>

<style scoped>
.spark {
  display: block;
  overflow: visible;
}

.spark--up {
  color: var(--up);
}

.spark--down {
  color: var(--down);
}

.spark-empty {
  color: var(--text-3);
}
</style>
