<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const is404 = computed(() => props.error.statusCode === 404)
const title = computed(() => (is404.value ? 'Page not found' : 'Something went wrong'))
const message = computed(() =>
  is404.value
    ? 'The page or coin you are looking for does not exist.'
    : props.error.statusMessage || 'An unexpected error occurred. Please try again.',
)

useHead({ title })
</script>

<template>
  <NuxtLayout>
    <div class="error-page">
      <p class="error-page__code num">
        {{ error.statusCode }}
      </p>
      <h1>{{ title }}</h1>
      <p class="muted">
        {{ message }}
      </p>
      <BaseButton
        variant="primary"
        @click="clearError({ redirect: '/' })"
      >
        Back to markets
      </BaseButton>
    </div>
  </NuxtLayout>
</template>

<style scoped>
.error-page {
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 96px 16px;
  text-align: center;
}

.error-page__code {
  font-size: 4rem;
  font-weight: 800;
  line-height: 1;
  color: var(--accent);
}
</style>
