<template>
  <div class="layout">
    <a
      href="#main"
      class="skip-link"
    >Skip to content</a>
    <AppHeader />
    <main
      id="main"
      class="container"
    >
      <slot />
    </main>
    <AppFooter />
  </div>
</template>

<style scoped>
.layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.skip-link {
  position: absolute;
  left: 12px;
  top: -48px;
  z-index: 200;
  padding: 8px 14px;
  border-radius: var(--radius-md);
  background: var(--accent);
  color: var(--accent-contrast);
  font-weight: 600;
}

.skip-link:focus {
  top: 12px;
}
</style>
