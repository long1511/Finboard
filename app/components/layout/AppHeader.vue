<script setup lang="ts">
const route = useRoute()
const menuOpen = ref(false)
const watchlist = useWatchlistStore()

const links = [
  { to: '/', label: 'Markets' },
  { to: '/portfolio', label: 'Portfolio' },
  { to: '/watchlist', label: 'Watchlist' },
  { to: '/about', label: 'About' },
]

// Close the mobile menu after navigating
watch(() => route.fullPath, () => {
  menuOpen.value = false
})
</script>

<template>
  <header class="header">
    <div class="container header__inner">
      <NuxtLink
        to="/"
        class="brand"
        aria-label="FinBoard home"
      >
        <svg
          class="brand__logo"
          viewBox="0 0 32 32"
          aria-hidden="true"
        >
          <rect
            width="32"
            height="32"
            rx="9"
            fill="var(--accent)"
          />
          <path
            d="M8 21l5-6 4 3 7-9"
            fill="none"
            stroke="var(--accent-contrast)"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span>Fin<strong>Board</strong></span>
      </NuxtLink>

      <nav
        id="main-nav"
        class="nav"
        :class="{ 'nav--open': menuOpen }"
        aria-label="Main"
      >
        <NuxtLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="nav__link"
          active-class="is-active"
        >
          {{ link.label }}
          <span
            v-if="link.to === '/watchlist' && watchlist.count > 0"
            class="nav__badge num"
          >{{ watchlist.count }}</span>
        </NuxtLink>
      </nav>

      <div class="header__actions">
        <ClientOnly>
          <ThemeToggle />
          <template #fallback>
            <span class="theme-placeholder" />
          </template>
        </ClientOnly>
        <button
          type="button"
          class="burger"
          :aria-expanded="menuOpen"
          aria-controls="main-nav"
          :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
          @click="menuOpen = !menuOpen"
        >
          <AppIcon :name="menuOpen ? 'x' : 'menu'" />
        </button>
      </div>
    </div>
  </header>
</template>

<style lang="scss" scoped>
.header {
  position: sticky;
  top: 0;
  z-index: 50;
  height: var(--header-h);
  background: color-mix(in srgb, var(--surface) 85%, transparent);
  backdrop-filter: saturate(1.5) blur(10px);
  border-bottom: 1px solid var(--border);
}

.header__inner {
  display: flex;
  align-items: center;
  gap: 24px;
  height: 100%;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 1.15rem;
  letter-spacing: -0.02em;

  strong {
    color: var(--accent);
  }
}

.brand__logo {
  width: 30px;
  height: 30px;
}

.nav {
  display: none;
  gap: 4px;

  @include up(md) {
    display: flex;
  }

  &--open {
    @include down(md) {
      position: absolute;
      top: var(--header-h);
      left: 0;
      right: 0;
      display: grid;
      padding: 12px var(--gutter) 16px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      box-shadow: var(--shadow-md);
    }
  }
}

.nav__link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: var(--radius-md);
  color: var(--text-2);
  font-weight: 600;
  font-size: 0.93rem;
  transition: color $transition, background-color $transition;

  &:hover {
    color: var(--text);
    background: var(--surface-2);
  }

  &.is-active {
    color: var(--accent);
    background: var(--accent-soft);
  }
}

.nav__badge {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--accent);
  color: var(--accent-contrast);
  font-size: 0.72rem;
  line-height: 20px;
  text-align: center;
}

.header__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.theme-placeholder {
  display: block;
  width: 38px;
  height: 38px;
}

.burger {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);

  @include up(md) {
    display: none;
  }
}
</style>
