<script setup lang="ts">
import type { PricePoint } from '#shared/types/market'
import { buildChartGeometry, nearestIndex, niceTicks } from '#shared/utils/chart'
import { formatCompactCurrency, formatDate, formatPrice } from '#shared/utils/format'

/**
 * Interactive price chart in plain SVG:
 * - sizes itself to its container (ResizeObserver), so text stays readable on mobile
 * - crosshair + tooltip on hover/touch
 * - keyboard support: focus the chart, then ←/→, Home/End, Esc
 */
const props = withDefaults(defineProps<{ points: readonly PricePoint[], days: string, loading?: boolean }>(), {
  loading: false,
})

const container = ref<HTMLElement | null>(null)
const width = ref(800)
const height = computed(() => (width.value < 560 ? 240 : 320))
const PAD = { top: 16, right: 68, bottom: 30, left: 4 }
const gradientId = `price-${useId()}`
const active = ref<number | null>(null)

let observer: ResizeObserver | undefined
onMounted(() => {
  if (!container.value) return
  width.value = Math.round(container.value.clientWidth) || 800
  observer = new ResizeObserver(([entry]) => {
    if (entry) width.value = Math.max(280, Math.round(entry.contentRect.width))
  })
  observer.observe(container.value)
})
onBeforeUnmount(() => observer?.disconnect())

const geometry = computed(() => buildChartGeometry(props.points, { width: width.value, height: height.value, padding: PAD }))

const trend = computed(() => {
  const first = props.points[0]?.p
  const last = props.points[props.points.length - 1]?.p
  return first != null && last != null && last < first ? 'down' : 'up'
})

function axisPrice(value: number) {
  return Math.abs(value) >= 10_000 ? formatCompactCurrency(value) : formatPrice(value)
}

const yTicks = computed(() => {
  const { min, max, toY } = geometry.value
  if (!props.points.length) return []
  return niceTicks(min, max, height.value < 300 ? 3 : 4)
    .filter(v => v >= min && v <= max)
    .map(v => ({ value: v, y: toY(v), label: axisPrice(v) }))
})

function timeLabel(t: number) {
  if (props.days === '1') return formatDate(t, { hour: '2-digit', minute: '2-digit' })
  if (props.days === '365') return formatDate(t, { month: 'short', year: '2-digit' })
  return formatDate(t, { month: 'short', day: 'numeric' })
}

const xTicks = computed(() => {
  const pts = props.points
  if (pts.length < 2) return []
  const count = width.value < 560 ? 3 : 5
  const first = pts[0]!.t
  const span = pts[pts.length - 1]!.t - first
  return Array.from({ length: count }, (_, i) => {
    const t = first + (span * i) / (count - 1)
    const anchor = i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle'
    return { t, x: geometry.value.toX(t), label: timeLabel(t), anchor }
  })
})

const activeInfo = computed(() => {
  if (active.value == null) return null
  const point = props.points[active.value]
  const coord = geometry.value.coords[active.value]
  if (!point || !coord) return null
  return {
    point,
    coord,
    leftPct: (coord.x / width.value) * 100,
    flip: coord.x > width.value * 0.65,
    dateLabel: formatDate(point.t, props.days === '1' || props.days === '7'
      ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
      : { year: 'numeric', month: 'short', day: 'numeric' }),
  }
})

function onPointerMove(event: PointerEvent) {
  const el = container.value
  if (!el || !geometry.value.coords.length) return
  const rect = el.getBoundingClientRect()
  active.value = nearestIndex(geometry.value.coords, event.clientX - rect.left)
}

function onKeydown(event: KeyboardEvent) {
  const n = geometry.value.coords.length
  if (!n) return
  const current = active.value ?? n - 1
  const step = event.shiftKey ? 10 : 1
  const map: Record<string, number | null> = {
    ArrowLeft: Math.max(0, current - step),
    ArrowRight: Math.min(n - 1, current + step),
    Home: 0,
    End: n - 1,
    Escape: null,
  }
  if (event.key in map) {
    event.preventDefault()
    active.value = map[event.key] ?? null
  }
}

const summary = computed(() => {
  const pts = props.points
  if (pts.length < 2) return 'No price data'
  return `Price chart from ${formatPrice(pts[0]!.p)} to ${formatPrice(pts[pts.length - 1]!.p)}`
})
</script>

<template>
  <div
    ref="container"
    class="chart"
    :class="[`chart--${trend}`, { 'chart--loading': loading }]"
    :style="{ height: `${height}px` }"
  >
    <svg
      v-if="points.length > 1"
      class="chart__svg"
      :viewBox="`0 0 ${width} ${height}`"
      :width="width"
      :height="height"
      role="img"
      :aria-label="summary"
      tabindex="0"
      @pointermove="onPointerMove"
      @pointerdown="onPointerMove"
      @pointerleave="active = null"
      @keydown="onKeydown"
      @blur="active = null"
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
            stop-opacity="0.28"
          />
          <stop
            offset="100%"
            stop-color="currentColor"
            stop-opacity="0"
          />
        </linearGradient>
      </defs>

      <!-- Horizontal grid + price axis -->
      <g class="chart__grid">
        <g
          v-for="tick in yTicks"
          :key="tick.value"
        >
          <line
            :x1="PAD.left"
            :x2="width - PAD.right"
            :y1="tick.y"
            :y2="tick.y"
          />
          <text
            :x="width - PAD.right + 8"
            :y="tick.y"
            dominant-baseline="middle"
          >{{ tick.label }}</text>
        </g>
      </g>

      <!-- Time axis -->
      <g class="chart__axis">
        <text
          v-for="tick in xTicks"
          :key="tick.t"
          :x="tick.x"
          :y="height - 8"
          :text-anchor="tick.anchor"
        >{{ tick.label }}</text>
      </g>

      <path
        :d="geometry.areaPath"
        :fill="`url(#${gradientId})`"
      />
      <path
        class="chart__line"
        :d="geometry.linePath"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
        stroke-linecap="round"
      />

      <g v-if="activeInfo">
        <line
          class="chart__crosshair"
          :x1="activeInfo.coord.x"
          :x2="activeInfo.coord.x"
          :y1="PAD.top"
          :y2="height - PAD.bottom"
        />
        <circle
          class="chart__dot"
          :cx="activeInfo.coord.x"
          :cy="activeInfo.coord.y"
          r="5"
        />
      </g>
    </svg>

    <div
      v-if="activeInfo"
      class="chart__tooltip"
      :class="{ 'is-flipped': activeInfo.flip }"
      :style="{ left: `${activeInfo.leftPct}%` }"
      aria-live="polite"
    >
      <strong class="num">{{ formatPrice(activeInfo.point.p) }}</strong>
      <span>{{ activeInfo.dateLabel }}</span>
    </div>

    <div
      v-if="loading && points.length < 2"
      class="chart__placeholder"
    >
      <BaseSkeleton
        width="100%"
        height="100%"
        radius="10px"
      />
    </div>
    <div
      v-else-if="!loading && points.length < 2"
      class="chart__placeholder chart__placeholder--empty"
    >
      No price data for this range
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chart {
  position: relative;
  width: 100%;
  user-select: none;
  touch-action: pan-y;

  &--up {
    color: var(--up);
  }

  &--down {
    color: var(--down);
  }

  &--loading .chart__svg {
    opacity: 0.45;
    transition: opacity 150ms ease;
  }
}

.chart__svg {
  display: block;
  overflow: visible;
  cursor: crosshair;

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 4px;
    border-radius: 6px;
  }
}

.chart__grid line {
  stroke: var(--border);
  stroke-dasharray: 3 4;
}

.chart__grid text,
.chart__axis text {
  fill: var(--text-3);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
}

.chart__crosshair {
  stroke: var(--text-3);
  stroke-dasharray: 4 4;
}

.chart__dot {
  fill: var(--surface);
  stroke: currentColor;
  stroke-width: 2.5;
}

.chart__tooltip {
  position: absolute;
  top: 4px;
  display: grid;
  gap: 2px;
  padding: 8px 10px;
  transform: translateX(12px);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
  color: var(--text);
  font-size: 0.8rem;
  white-space: nowrap;
  pointer-events: none;

  &.is-flipped {
    transform: translateX(calc(-100% - 12px));
  }

  span {
    color: var(--text-2);
  }
}

.chart__placeholder {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;

  &--empty {
    color: var(--text-3);
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius-md);
  }
}
</style>
