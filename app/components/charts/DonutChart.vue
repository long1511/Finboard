<script lang="ts">
export interface DonutSegment {
  label: string
  value: number
  color: string
}
</script>

<script setup lang="ts">
/** Allocation donut drawn with stroke-dasharray arcs. */
const props = withDefaults(defineProps<{ segments: readonly DonutSegment[], size?: number, thickness?: number }>(), {
  size: 180,
  thickness: 22,
})

const radius = computed(() => (props.size - props.thickness) / 2)
const circumference = computed(() => 2 * Math.PI * radius.value)
const total = computed(() => props.segments.reduce((sum, s) => sum + Math.max(0, s.value), 0))

const arcs = computed(() => {
  if (total.value <= 0) return []
  const gap = props.segments.length > 1 ? 2 : 0
  let offset = 0
  return props.segments.map((segment) => {
    const length = (Math.max(0, segment.value) / total.value) * circumference.value
    const arc = {
      ...segment,
      pct: (segment.value / total.value) * 100,
      dash: `${Math.max(0, length - gap)} ${circumference.value}`,
      offset: -offset,
    }
    offset += length
    return arc
  })
})

const label = computed(() =>
  arcs.value.map(a => `${a.label} ${a.pct.toFixed(1)}%`).join(', '),
)
</script>

<template>
  <div class="donut">
    <div
      class="donut__chart"
      :style="{ width: `${size}px`, height: `${size}px` }"
    >
      <svg
        :viewBox="`0 0 ${size} ${size}`"
        :width="size"
        :height="size"
        role="img"
        :aria-label="`Allocation: ${label}`"
      >
        <circle
          class="donut__track"
          :cx="size / 2"
          :cy="size / 2"
          :r="radius"
          fill="none"
          :stroke-width="thickness"
        />
        <circle
          v-for="arc in arcs"
          :key="arc.label"
          :cx="size / 2"
          :cy="size / 2"
          :r="radius"
          fill="none"
          :stroke="arc.color"
          :stroke-width="thickness"
          :stroke-dasharray="arc.dash"
          :stroke-dashoffset="arc.offset"
          :transform="`rotate(-90 ${size / 2} ${size / 2})`"
        >
          <title>{{ arc.label }}: {{ arc.pct.toFixed(1) }}%</title>
        </circle>
      </svg>
      <div class="donut__center">
        <slot />
      </div>
    </div>

    <ul class="donut__legend">
      <li
        v-for="arc in arcs"
        :key="arc.label"
      >
        <span
          class="donut__swatch"
          :style="{ background: arc.color }"
        />
        <span class="donut__name">{{ arc.label }}</span>
        <span class="donut__pct num">{{ arc.pct.toFixed(1) }}%</span>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.donut {
  display: grid;
  justify-items: center;
  gap: 20px;

  @include up(sm) {
    grid-template-columns: auto 1fr;
    align-items: center;
    justify-items: start;
  }
}

.donut__chart {
  position: relative;
  flex: none;
}

.donut__track {
  stroke: var(--surface-2);
}

.donut__center {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  text-align: center;
}

.donut__legend {
  display: grid;
  gap: 8px;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: grid;
    grid-template-columns: 10px 1fr auto;
    align-items: center;
    gap: 10px;
    font-size: 0.9rem;
  }
}

.donut__swatch {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.donut__name {
  @include truncate;
}

.donut__pct {
  color: var(--text-2);
  font-weight: 600;
}
</style>
