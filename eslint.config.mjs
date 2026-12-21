// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    rules: {
      'vue/multi-word-component-names': 'off',
      // Rendering HTML strings is an XSS risk: forbidden everywhere...
      'vue/no-v-html': 'error',
    },
  },
  {
    // ...except the icon component, whose SVG markup is a static constant
    files: ['app/components/ui/AppIcon.vue'],
    rules: { 'vue/no-v-html': 'off' },
  },
)
