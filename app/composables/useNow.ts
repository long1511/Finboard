import { onBeforeUnmount, onMounted, ref } from 'vue'

/** Reactive "current time" that ticks on the client only (avoids SSR hydration mismatches). */
export function useNow(intervalMs = 1000) {
  const now = ref(Date.now())
  let timer: ReturnType<typeof setInterval> | undefined

  onMounted(() => {
    now.value = Date.now()
    timer = setInterval(() => {
      now.value = Date.now()
    }, intervalMs)
  })

  onBeforeUnmount(() => clearInterval(timer))

  return now
}
