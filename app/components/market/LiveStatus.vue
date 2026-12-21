<script setup lang="ts">
import type { LiveStatus } from '#shared/utils/live'
import { formatRelativeTime } from '#shared/utils/format'

/** Connection indicator: "Live" while streaming, otherwise when data was last refreshed. */
const props = defineProps<{ status: LiveStatus, liveCount: number, lastUpdated?: number | null, refreshing?: boolean }>()
const now = useNow(1000)

const isLive = computed(() => props.status === 'live' && props.liveCount > 0)
const label = computed(() => {
  if (isLive.value) return `Live · ${props.liveCount} ${props.liveCount === 1 ? 'price' : 'prices'} streaming`
  if (props.status === 'connecting') return 'Connecting to live prices…'
  if (props.status === 'reconnecting') return 'Reconnecting…'
  if (props.refreshing) return 'Refreshing…'
  if (props.lastUpdated) return `Updated ${formatRelativeTime(props.lastUpdated, now.value)}`
  return ''
})
const tone = computed(() => (isLive.value ? 'live' : props.status === 'reconnecting' ? 'warn' : 'idle'))
</script>

<template>
  <p
    v-if="label"
    class="live-status"
    :class="`live-status--${tone}`"
    role="status"
    :title="isLive ? 'Real-time prices from Binance (USDT pairs)' : undefined"
  >
    <span class="live-status__dot" />
    {{ label }}
  </p>
</template>

<style scoped>
.live-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-2);
  background: var(--surface-2);
}

.live-status__dot {
  position: relative;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-3);
}

.live-status--live {
  color: var(--up);
  background: var(--up-soft);
}

.live-status--live .live-status__dot {
  background: var(--up);
}

/* Radar ping animation while streaming */
.live-status--live .live-status__dot::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: var(--up);
  animation: ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
}

.live-status--warn {
  color: var(--warning);
  background: var(--warning-soft);
}

.live-status--warn .live-status__dot {
  background: var(--warning);
}

@keyframes ping {
  75%,
  100% {
    transform: scale(2.6);
    opacity: 0;
  }
}
</style>
