<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
    size?: 'sm' | 'md'
    type?: 'button' | 'submit' | 'reset'
    loading?: boolean
    disabled?: boolean
    block?: boolean
  }>(),
  { variant: 'secondary', size: 'md', type: 'button', loading: false, disabled: false, block: false },
)
</script>

<template>
  <button
    :type="type"
    class="btn"
    :class="[`btn--${variant}`, `btn--${size}`, { 'btn--block': block, 'btn--loading': loading }]"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <span
      v-if="loading"
      class="btn__spinner"
      aria-hidden="true"
    />
    <slot />
  </button>
</template>

<style lang="scss" scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font-weight: 600;
  white-space: nowrap;
  transition: background-color $transition, border-color $transition, color $transition, transform 80ms ease;

  &:active:not(:disabled) {
    transform: translateY(1px);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &--md {
    min-height: 42px;
    padding: 0 16px;
    font-size: 0.92rem;
  }

  &--sm {
    min-height: 34px;
    padding: 0 12px;
    font-size: 0.85rem;
  }

  &--block {
    width: 100%;
  }

  &--primary {
    background: var(--accent);
    color: var(--accent-contrast);

    &:hover:not(:disabled) {
      background: var(--accent-hover);
    }
  }

  &--secondary {
    background: var(--surface);
    border-color: var(--border-strong);

    &:hover:not(:disabled) {
      background: var(--surface-hover);
      border-color: var(--text-3);
    }
  }

  &--ghost {
    background: transparent;
    color: var(--text-2);

    &:hover:not(:disabled) {
      background: var(--surface-2);
      color: var(--text);
    }
  }

  &--danger {
    background: var(--down-soft);
    color: var(--down);

    &:hover:not(:disabled) {
      background: var(--down);
      color: #fff;
    }
  }
}

.btn__spinner {
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
</style>
