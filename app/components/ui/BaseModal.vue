<script setup lang="ts">
/**
 * Accessible modal dialog:
 * - rendered in <body> via Teleport (no z-index / overflow issues)
 * - Escape and backdrop click close it
 * - focus moves into the dialog on open and is trapped with Tab
 * - focus returns to the element that opened it
 * - body scroll is locked while open
 */
defineProps<{ title: string, description?: string }>()
const open = defineModel<boolean>({ required: true })

const titleId = useId()
const dialog = ref<HTMLElement | null>(null)
let previouslyFocused: HTMLElement | null = null

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function close() {
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    close()
    return
  }
  if (event.key !== 'Tab' || !dialog.value) return
  const items = [...dialog.value.querySelectorAll<HTMLElement>(FOCUSABLE)]
  if (items.length === 0) return
  const first = items[0]!
  const last = items[items.length - 1]!
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  }
  else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function lockScroll(locked: boolean) {
  document.body.style.overflow = locked ? 'hidden' : ''
}

watch(open, async (isOpen) => {
  if (import.meta.server) return
  if (isOpen) {
    previouslyFocused = document.activeElement as HTMLElement | null
    lockScroll(true)
    await nextTick()
    const target = dialog.value?.querySelector<HTMLElement>('[autofocus], input, select, textarea') ?? dialog.value
    target?.focus()
  }
  else {
    lockScroll(false)
    previouslyFocused?.focus?.()
  }
})

onBeforeUnmount(() => {
  if (open.value) lockScroll(false)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="open"
        class="modal"
        @mousedown.self="close"
      >
        <div
          ref="dialog"
          class="modal__dialog"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          tabindex="-1"
          @keydown="onKeydown"
        >
          <header class="modal__header">
            <div>
              <h2 :id="titleId">
                {{ title }}
              </h2>
              <p
                v-if="description"
                class="modal__description"
              >
                {{ description }}
              </p>
            </div>
            <button
              type="button"
              class="modal__close"
              aria-label="Close dialog"
              @click="close"
            >
              <AppIcon name="x" />
            </button>
          </header>
          <div class="modal__body">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style lang="scss" scoped>
.modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: end center;
  padding: 0;
  background: var(--overlay);
  backdrop-filter: blur(2px);

  @include up(sm) {
    place-items: center;
    padding: 24px;
  }
}

.modal__dialog {
  width: 100%;
  max-height: 92vh;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  box-shadow: var(--shadow-lg);
  outline: none;

  @include up(sm) {
    max-width: 520px;
    border-radius: var(--radius-lg);
  }
}

.modal__header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px 14px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
}

.modal__description {
  margin-top: 4px;
  font-size: 0.88rem;
  color: var(--text-2);
}

.modal__close {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-2);

  &:hover {
    background: var(--surface-2);
    color: var(--text);
  }
}

.modal__body {
  padding: 20px;
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 180ms ease;

  .modal__dialog {
    transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;

  .modal__dialog {
    transform: translateY(24px);
  }
}
</style>
