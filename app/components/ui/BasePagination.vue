<script setup lang="ts">
defineProps<{ hasNext: boolean, disabled?: boolean }>()
const page = defineModel<number>({ required: true })
</script>

<template>
  <nav
    class="pagination"
    aria-label="Pagination"
  >
    <BaseButton
      size="sm"
      :disabled="disabled || page <= 1"
      @click="page--"
    >
      <AppIcon name="chevron-left" />
      Previous
    </BaseButton>
    <span
      class="pagination__current num"
      aria-current="page"
    >Page {{ page }}</span>
    <BaseButton
      size="sm"
      :disabled="disabled || !hasNext"
      @click="page++"
    >
      Next
      <AppIcon name="chevron-right" />
    </BaseButton>
  </nav>
</template>

<style scoped>
.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.pagination__current {
  min-width: 70px;
  text-align: center;
  font-weight: 600;
  color: var(--text-2);
}
</style>
