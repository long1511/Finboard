import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

/**
 * Plain Vitest (no Nuxt runtime) for speed: business logic, server mappers and
 * components that use explicit imports. Aliases mirror the Nuxt ones.
 */
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '~': fileURLToPath(new URL('./app', import.meta.url)),
    },
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['shared/**/*.ts', 'server/utils/**/*.ts', 'app/components/**/*.vue', 'app/composables/**/*.ts'],
      reporter: ['text', 'html'],
    },
  },
})
