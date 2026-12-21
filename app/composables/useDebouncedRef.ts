import { onScopeDispose, readonly, ref, watch, type Ref } from 'vue'

/**
 * Mirrors `source` but only updates after it has stopped changing for `delay` ms.
 * Used for the search box so filtering does not run on every keystroke.
 */
export function useDebouncedRef<T>(source: Ref<T>, delay = 250): Readonly<Ref<T>> {
  const debounced = ref(source.value) as Ref<T>
  let timer: ReturnType<typeof setTimeout> | undefined

  watch(source, (value) => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      debounced.value = value
    }, delay)
  })

  onScopeDispose(() => clearTimeout(timer))

  return readonly(debounced) as Readonly<Ref<T>>
}
