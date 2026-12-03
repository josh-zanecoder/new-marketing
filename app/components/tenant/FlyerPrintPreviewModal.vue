<script setup lang="ts">
import { Download, FileText, Printer, X } from 'lucide-vue-next'
import {
  FLYER_PRINT_PREVIEW_CLOSE,
  FLYER_PRINT_PREVIEW_DOWNLOAD,
  FLYER_PRINT_PREVIEW_IFRAME_TITLE,
  FLYER_PRINT_PREVIEW_PRINT,
  FLYER_PRINT_PREVIEW_TITLE
} from '~~/shared/constants/flyerPrintPreviewCopy'

const props = defineProps<{
  open: boolean
  /** Flyer name + version label ("Edited v2"), shown under the title. */
  flyerLabel: string
  /** Same-origin URL of the PDF copy that prints (stamped when it has AE info). */
  printUrl: string
  fileName: string
}>()

const emit = defineEmits<{ close: [] }>()

const frame = ref<HTMLIFrameElement | null>(null)

/** Print the PDF inside the viewer (same-origin); new-tab fallback if the frame refuses. */
function printInFrame() {
  const win = frame.value?.contentWindow
  try {
    win?.focus()
    win?.print()
  } catch {
    window.open(props.printUrl, '_blank')
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}

watch(
  () => props.open,
  (isOpen) => {
    if (!import.meta.client) return
    if (isOpen) window.addEventListener('keydown', onKeydown)
    else window.removeEventListener('keydown', onKeydown)
  }
)

onUnmounted(() => {
  if (import.meta.client) window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && printUrl"
      class="fixed inset-0 z-[210] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flyer-print-preview-title"
      @click.self="emit('close')"
    >
      <div
        class="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200/60"
      >
        <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div class="flex min-w-0 items-center gap-2.5">
            <span
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 ring-1 ring-primary-100"
            >
              <FileText class="h-5 w-5" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <h3
                id="flyer-print-preview-title"
                class="truncate text-base font-semibold text-slate-900"
                :title="flyerLabel"
              >
                {{ FLYER_PRINT_PREVIEW_TITLE }}
                <span class="font-medium text-slate-500">· {{ flyerLabel }}</span>
              </h3>
              <p class="truncate text-xs text-slate-500">{{ printUrl }}</p>
            </div>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-zinc-700"
              @click="printInFrame"
            >
              <Printer class="h-3.5 w-3.5" aria-hidden="true" />
              {{ FLYER_PRINT_PREVIEW_PRINT }}
            </button>
            <a
              :href="printUrl"
              :download="fileName"
              class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Download class="h-3.5 w-3.5" aria-hidden="true" />
              {{ FLYER_PRINT_PREVIEW_DOWNLOAD }}
            </a>
            <button
              type="button"
              class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              :aria-label="FLYER_PRINT_PREVIEW_CLOSE"
              @click="emit('close')"
            >
              <X class="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div class="min-h-0 flex-1 bg-slate-900">
          <iframe
            ref="frame"
            :src="printUrl"
            :title="FLYER_PRINT_PREVIEW_IFRAME_TITLE"
            class="h-[min(72vh,44rem)] w-full bg-slate-900"
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>
