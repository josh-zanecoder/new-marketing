<script setup lang="ts">
import { Sparkles, X } from 'lucide-vue-next'
import { isFlyerImageMime, isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'
import { FLYER_PREVIEW_CLOSE_LABEL } from '~~/shared/constants/flyerPreviewCopy'
import { FLYER_PREVIEW_LIGHTBOX_TRANSITION } from '~~/shared/constants/flyerPreviewLightboxMotion'
import { AI_FLYER_REVISE_BUTTON_LABEL } from '~~/shared/constants/aiFlyerReviseCopy'
import { useFlyerPreviewOverlay } from '~/composables/useFlyerPreviewOverlay'

const props = defineProps<{
  open: boolean
  flyer: FlyerGroupItem | null
  /** Show Revise with AI in the chrome (AI image flyers only). */
  canRevise?: boolean
  /** Optional PDF file URL override (admin trash). */
  fileUrl?: string
}>()

const emit = defineEmits<{
  close: []
  revise: []
}>()

/** Keep last flyer through leave so the exit animation still has content. */
const displayFlyer = ref<FlyerGroupItem | null>(null)

watch(
  () => props.flyer,
  (flyer) => {
    if (flyer) displayFlyer.value = flyer
  },
  { immediate: true }
)

const showLightbox = computed(() => props.open && Boolean(displayFlyer.value))
useFlyerPreviewOverlay(showLightbox)

const isImage = computed(() => isFlyerImageMime(displayFlyer.value?.contentType || ''))
const isPdf = computed(() => isFlyerPdfMime(displayFlyer.value?.contentType || ''))
const pdfPreviewActive = computed(
  () => props.open && Boolean(displayFlyer.value?.id) && isPdf.value
)
const showRevise = computed(() => props.canRevise === true && props.open)

function onAfterLeave() {
  if (!props.open) displayFlyer.value = null
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}

watch(
  () => props.open,
  (isOpenNow) => {
    if (!import.meta.client) return
    if (isOpenNow) window.addEventListener('keydown', onKeydown)
    else window.removeEventListener('keydown', onKeydown)
  }
)

onUnmounted(() => {
  if (import.meta.client) window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition :name="FLYER_PREVIEW_LIGHTBOX_TRANSITION" @after-leave="onAfterLeave">
      <div
        v-if="showLightbox && displayFlyer"
        class="fixed inset-0 z-[210] flex items-center justify-center bg-slate-950/90 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        :aria-label="displayFlyer.name"
        @click.self="emit('close')"
      >
        <div class="flyer-preview-lightbox__chrome pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3 sm:p-4">
          <button
            v-if="showRevise"
            type="button"
            class="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-3 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-primary-500/40 hover:bg-primary-700"
            :aria-label="AI_FLYER_REVISE_BUTTON_LABEL"
            @click="emit('revise')"
          >
            <Sparkles class="h-4 w-4" aria-hidden="true" />
            <span>{{ AI_FLYER_REVISE_BUTTON_LABEL }}</span>
          </button>
          <span v-else class="pointer-events-none flex-1" aria-hidden="true" />
          <button
            type="button"
            class="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-slate-800 shadow-lg ring-1 ring-white/40 backdrop-blur hover:bg-white"
            :aria-label="FLYER_PREVIEW_CLOSE_LABEL"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
            <span>{{ FLYER_PREVIEW_CLOSE_LABEL }}</span>
          </button>
        </div>

        <div class="flyer-preview-lightbox__stage flex max-h-[100dvh] max-w-[100vw] items-center justify-center">
          <img
            v-if="isImage"
            :src="displayFlyer.imageUrl"
            :alt="displayFlyer.name"
            class="max-h-[100dvh] max-w-[100vw] object-contain"
          >
          <ClientOnly v-else-if="isPdf && displayFlyer.id">
            <div class="h-[100dvh] w-[100vw] overflow-auto p-2 sm:p-4">
              <TenantFlyerPdfPreviewViewer
                :flyer-id="displayFlyer.id"
                :active="pdfPreviewActive"
                :alt="displayFlyer.name"
                :file-url="fileUrl"
                full-view
              />
            </div>
            <template #fallback>
              <div class="flex h-full w-full items-center justify-center text-sm text-white/80">
                Loading preview…
              </div>
            </template>
          </ClientOnly>
          <p v-else class="text-sm text-white/80">
            Preview unavailable for this file.
          </p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
