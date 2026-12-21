import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

const MAX_ITEMS = 100

export const useWatchlistStore = defineStore('watchlist', () => {
  const ids = ref<string[]>([])
  const hydrated = ref(false)

  const idSet = computed(() => new Set(ids.value))
  const count = computed(() => ids.value.length)

  function has(id: string) {
    return idSet.value.has(id)
  }

  function toggle(id: string) {
    if (has(id)) ids.value = ids.value.filter(x => x !== id)
    else if (ids.value.length < MAX_ITEMS) ids.value = [...ids.value, id]
  }

  function hydrate(data: unknown) {
    const stored = Array.isArray(data) ? data.filter((x): x is string => typeof x === 'string') : []
    // First load: keep stars the user clicked before storage was read (merge, don't overwrite).
    // Later loads (another tab changed the list): storage is the source of truth.
    const merged = hydrated.value ? stored : [...new Set([...stored, ...ids.value])]
    ids.value = merged.slice(0, MAX_ITEMS)
    hydrated.value = true
  }

  return { ids, hydrated, count, has, toggle, hydrate }
})
