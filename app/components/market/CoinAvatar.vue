<script setup lang="ts">
/** Coin logo with a letter fallback when the image is missing or fails to load. */
const props = withDefaults(defineProps<{ src?: string, name: string, size?: number }>(), { src: '', size: 28 })
const failed = ref(false)
watch(() => props.src, () => {
  failed.value = false
})
</script>

<template>
  <img
    v-if="src && !failed"
    class="avatar"
    :src="src"
    :alt="''"
    :width="size"
    :height="size"
    loading="lazy"
    decoding="async"
    @error="failed = true"
  >
  <span
    v-else
    class="avatar avatar--fallback"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.45}px` }"
    aria-hidden="true"
  >{{ name.charAt(0).toUpperCase() }}</span>
</template>

<style scoped>
.avatar {
  flex: none;
  border-radius: 50%;
  object-fit: cover;
  background: var(--surface-2);
}

.avatar--fallback {
  display: inline-grid;
  place-items: center;
  color: var(--accent);
  background: var(--accent-soft);
  font-weight: 700;
}
</style>
