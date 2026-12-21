import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * Runs `task` every `intervalMs` while the tab is visible.
 * - Pauses in background tabs (saves API quota and battery)
 * - Refreshes immediately when the user comes back to a stale tab
 * - Never runs two refreshes at the same time
 */
export function usePolling(task: () => Promise<unknown> | unknown, intervalMs: number) {
  const lastRun = ref<number | null>(null)
  const running = ref(false)
  let timer: ReturnType<typeof setInterval> | undefined

  async function run() {
    if (running.value) return
    running.value = true
    try {
      await task()
      lastRun.value = Date.now()
    }
    finally {
      running.value = false
    }
  }

  function stop() {
    if (timer) clearInterval(timer)
    timer = undefined
  }

  function start() {
    stop()
    if (intervalMs > 0) {
      timer = setInterval(() => {
        if (!document.hidden) void run()
      }, intervalMs)
    }
  }

  function onVisibilityChange() {
    if (!document.hidden && lastRun.value !== null && Date.now() - lastRun.value >= intervalMs) {
      void run()
    }
  }

  onMounted(() => {
    lastRun.value = Date.now()
    start()
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onBeforeUnmount(() => {
    stop()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return { lastRun, running, run }
}
