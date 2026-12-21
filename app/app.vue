<script setup lang="ts">
useHead({
  titleTemplate: title => (title ? `${title} · FinBoard` : 'FinBoard · Crypto market & portfolio dashboard'),
})
</script>

<template>
  <NuxtLoadingIndicator
    color="var(--accent)"
    :height="2"
  />
  <NuxtLayout>
    <NuxtPage :transition="{ name: 'page', mode: 'out-in' }" />
  </NuxtLayout>
</template>
