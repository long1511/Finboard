<script setup lang="ts">
withDefaults(defineProps<{ label: string, value?: string, loading?: boolean, tone?: 'default' | 'up' | 'down' }>(), {
  value: '',
  loading: false,
  tone: 'default',
})
</script>

<template>
  <div class="stat">
    <p class="stat__label">
      {{ label }}
    </p>
    <p
      class="stat__value num"
      :class="`stat__value--${tone}`"
    >
      <BaseSkeleton
        v-if="loading"
        width="60%"
        height="1.4rem"
      />
      <template v-else>
        {{ value }}
      </template>
    </p>
    <div
      v-if="$slots.default"
      class="stat__extra"
    >
      <slot />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.stat {
  @include card;
  display: grid;
  align-content: start;
  gap: 4px;
  padding: 14px 16px;
  min-width: 0;

  @include up(md) {
    padding: 18px 20px;
  }
}

.stat__label {
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-3);
}

.stat__value {
  @include truncate;
  font-size: clamp(1.1rem, 0.95rem + 0.6vw, 1.45rem);
  font-weight: 700;
  letter-spacing: -0.01em;

  &--up {
    color: var(--up);
  }

  &--down {
    color: var(--down);
  }
}

.stat__extra {
  font-size: 0.85rem;
  color: var(--text-2);
}
</style>
