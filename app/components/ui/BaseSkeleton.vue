<script setup lang="ts">
withDefaults(defineProps<{ width?: string, height?: string, radius?: string, circle?: boolean }>(), {
  width: '100%',
  height: '1em',
  radius: '6px',
  circle: false,
})
</script>

<template>
  <span
    class="skeleton"
    aria-hidden="true"
    :style="{ width, height, borderRadius: circle ? '50%' : radius }"
  />
</template>

<style scoped>
.skeleton {
  display: inline-block;
  vertical-align: middle;
  background: linear-gradient(90deg, var(--skeleton) 25%, var(--skeleton-shine) 37%, var(--skeleton) 63%);
  background-size: 400% 100%;
  animation: shimmer 1.4s ease infinite;
}
</style>
