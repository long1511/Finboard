<script setup lang="ts">
const { mode, init, cycle } = useTheme()
onMounted(init)

const META = {
  system: { icon: 'monitor', label: 'System theme' },
  light: { icon: 'sun', label: 'Light theme' },
  dark: { icon: 'moon', label: 'Dark theme' },
} as const
const current = computed(() => META[mode.value])
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="`${current.label}. Click to change theme`"
    :title="current.label"
    @click="cycle"
  >
    <AppIcon :name="current.icon" />
  </button>
</template>

<style scoped>
.theme-toggle {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--text-2);
  transition: color 160ms ease, border-color 160ms ease;
}

.theme-toggle:hover {
  color: var(--text);
  border-color: var(--border-strong);
}
</style>
