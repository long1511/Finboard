<script setup lang="ts">
import type { IconName } from './AppIcon.vue'

withDefaults(defineProps<{ title: string, description?: string, icon?: IconName }>(), {
  description: '',
  icon: 'sparkles',
})
</script>

<template>
  <div class="empty">
    <div class="empty__icon">
      <AppIcon
        :name="icon"
        :size="26"
      />
    </div>
    <h2 class="empty__title">
      {{ title }}
    </h2>
    <p v-if="description">
      {{ description }}
    </p>
    <div
      v-if="$slots.default"
      class="empty__actions"
    >
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 48px 16px;
  text-align: center;
}

.empty__icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin-bottom: 8px;
  border-radius: 16px;
  background: var(--accent-soft);
  color: var(--accent);
}

.empty__title {
  font-size: 1.1rem;
}

.empty p {
  max-width: 420px;
  color: var(--text-2);
}

.empty__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 12px;
}
</style>
