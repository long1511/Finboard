export type ThemeMode = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'finboard:theme'
const ORDER: ThemeMode[] = ['system', 'light', 'dark']

/**
 * Theme preference stored in localStorage. An inline script in nuxt.config applies
 * it before the first paint, so there is no flash and cached SSR pages stay
 * identical for every visitor.
 */
export function useTheme() {
  const mode = useState<ThemeMode>('theme-mode', () => 'system')

  function apply(value: ThemeMode) {
    if (import.meta.server) return
    const root = document.documentElement
    if (value === 'system') delete root.dataset.theme
    else root.dataset.theme = value
    try {
      localStorage.setItem(STORAGE_KEY, value)
    }
    catch {
      // Storage can be blocked (private mode); the theme still works for this visit
    }
  }

  function init() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved === 'light' || saved === 'dark' || saved === 'system') mode.value = saved
    }
    catch {
      // ignore
    }
  }

  function set(value: ThemeMode) {
    mode.value = value
    apply(value)
  }

  function cycle() {
    set(ORDER[(ORDER.indexOf(mode.value) + 1) % ORDER.length]!)
  }

  return { mode, init, set, cycle }
}
