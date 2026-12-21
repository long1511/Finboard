<script setup lang="ts">
defineProps<{ show: boolean }>()
</script>

<template>
  <Transition name="fade">
    <div
      v-if="show"
      class="alert alert--warning"
      role="status"
    >
      <AppIcon name="alert" />
      <span>
        Live data is temporarily unavailable (API rate limit or network issue). Showing a recent snapshot. It will refresh automatically.
      </span>
    </div>
  </Transition>
</template>
