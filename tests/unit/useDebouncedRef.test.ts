import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useDebouncedRef } from '~/composables/useDebouncedRef'

describe('useDebouncedRef', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('updates only after the source stops changing', async () => {
    const scope = effectScope()
    const source = ref('a')
    const debounced = scope.run(() => useDebouncedRef(source, 200))!

    source.value = 'ab'
    await nextTick()
    vi.advanceTimersByTime(100)
    source.value = 'abc'
    await nextTick()
    vi.advanceTimersByTime(150)
    expect(debounced.value).toBe('a')

    vi.advanceTimersByTime(60)
    expect(debounced.value).toBe('abc')
    scope.stop()
  })

  it('cancels the pending update when the scope is disposed', async () => {
    const scope = effectScope()
    const source = ref(1)
    const debounced = scope.run(() => useDebouncedRef(source, 100))!
    source.value = 2
    await nextTick()
    scope.stop()
    vi.advanceTimersByTime(200)
    expect(debounced.value).toBe(1)
  })
})
