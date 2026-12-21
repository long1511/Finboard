// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@pinia/nuxt', '@nuxt/eslint'],

  // Register components by file name only (components/ui/BaseButton.vue -> <BaseButton>)
  components: [{ path: '~/components', pathPrefix: false }],

  devtools: { enabled: true },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#0f172a' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      script: [
        {
          // Apply the saved theme before first paint to avoid a light/dark flash.
          // Runs before hydration, so it must stay tiny and dependency-free.
          innerHTML:
            '(function(){try{var t=localStorage.getItem("finboard:theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}})()',
          tagPosition: 'head',
        },
      ],
    },
  },

  css: ['~/assets/scss/main.scss'],

  runtimeConfig: {
    // Server-only. Override with NUXT_COINGECKO_API_KEY / NUXT_COINGECKO_BASE_URL.
    coingeckoApiKey: '',
    coingeckoBaseUrl: 'https://api.coingecko.com/api/v3',
    public: {
      // Client polling interval in ms. Override with NUXT_PUBLIC_REFRESH_INTERVAL.
      refreshInterval: 60_000,
      // Real-time prices over WebSocket. Override with NUXT_PUBLIC_LIVE_UPDATES / NUXT_PUBLIC_LIVE_WS_URL.
      liveUpdates: true,
      liveWsUrl: 'wss://data-stream.binance.vision/stream',
    },
  },

  // Hybrid rendering: each route uses the strategy that fits its data.
  routeRules: {
    '/': { swr: 60 }, // SSR, cached and revalidated in the background every 60s
    '/coins/**': { swr: 300 }, // SSR for SEO, cached 5 min
    '/portfolio': { ssr: false }, // client-only: data lives in the browser (localStorage)
    '/watchlist': { ssr: false }, // client-only: same reason
    '/about': { prerender: true }, // static page generated at build time (SSG)
  },
  compatibilityDate: '2026-12-01',

  vite: {
    css: {
      preprocessorOptions: {
        scss: {
          // Make breakpoints and mixins available in every <style lang="scss"> block
          additionalData: '@use "~/assets/scss/abstracts" as *;\n',
        },
      },
    },
  },

  typescript: {
    strict: true,
  },

  eslint: {
    config: {
      stylistic: {
        semi: false,
        quotes: 'single',
        commaDangle: 'always-multiline',
      },
    },
  },
})
