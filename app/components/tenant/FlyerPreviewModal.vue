<script setup lang="ts">
import {
  Clock,
  History,
  Printer,
  Share2,
  Sparkles,
  Trash2,
  UserPen,
  X,
} from "lucide-vue-next";
import {
  FLYER_PENDING_APPROVAL_NOTE_BODY,
  FLYER_PENDING_APPROVAL_NOTE_TITLE,
} from "~~/shared/constants/flyerApprovalCopy";
import { isFlyerImageMime, isFlyerPdfMime } from "~~/shared/utils/flyerUpload";
import { flyerHasAeInfo } from "~~/shared/utils/flyerAePrintNeeds";
import type { FlyerGroupItem } from "~~/shared/utils/groupFlyersByCategory";
import {
  FLYER_AE_EDITOR_ADD_BUTTON,
  FLYER_AE_EDITOR_EDIT_BUTTON,
} from "~~/shared/constants/flyerAeEditorCopy";
import { FLYER_VERSION_HISTORY_BUTTON } from "~~/shared/constants/flyerVersionHistoryCopy";
import {
  FLYER_CARD_DELETE_LABEL,
  FLYER_CARD_PRINT_BLOCKED_HINT,
  FLYER_CARD_PRINT_LABEL,
} from "~~/shared/constants/flyerCardActionsCopy";
import { FLYER_PREVIEW_CLOSE_LABEL } from "~~/shared/constants/flyerPreviewCopy";
import { FLYER_PREVIEW_LIGHTBOX_TRANSITION } from "~~/shared/constants/flyerPreviewLightboxMotion";
import { AI_FLYER_REVISE_BUTTON_LABEL } from "~~/shared/constants/aiFlyerReviseCopy";
import { FLYER_SHARE_BUTTON_LABEL } from "~~/shared/constants/flyerShareCopy";
import { useFlyerPreviewOverlay } from "~/composables/useFlyerPreviewOverlay";

const props = defineProps<{
  open: boolean;
  flyer: FlyerGroupItem | null;
  /** Optional PDF file URL override (admin trash, stamped copies). */
  fileUrl?: string;
  /** `fileUrl` is a stamped PDF copy of an image flyer, so show it in the PDF viewer. */
  fileUrlIsPdf?: boolean;
  /** Hide print in admin trash (recover / delete forever only). */
  showPrint?: boolean;
  /** Show Add / Edit AE info in the chrome. */
  canEditAe?: boolean;
  /** Show Version history in the chrome. */
  canHistory?: boolean;
  /** Show Revise with AI in the chrome (AI image flyers only). */
  canRevise?: boolean;
  /** Show Share in the chrome. */
  canShare?: boolean;
  /** Show Delete in the chrome. */
  canDelete?: boolean;
  /** When false, Print is disabled (still shown unless viewOnly). */
  canPrint?: boolean;
  /** Approvals / review: hide every action — Close only. */
  viewOnly?: boolean;
  /** Show the "needs approval first" note (flyer is pending an approver). */
  pendingApproval?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  revise: [];
  share: [];
  print: [];
  delete: [];
  "edit-ae": [];
  history: [];
}>();

/** Keep last flyer through leave so the exit animation still has content. */
const displayFlyer = ref<FlyerGroupItem | null>(null);

watch(
  () => props.flyer,
  (flyer) => {
    if (flyer) displayFlyer.value = flyer;
  },
  { immediate: true },
);

const showLightbox = computed(() => props.open && Boolean(displayFlyer.value));
useFlyerPreviewOverlay(showLightbox);

const isImage = computed(() =>
  isFlyerImageMime(displayFlyer.value?.contentType || ""),
);
const isPdf = computed(() =>
  isFlyerPdfMime(displayFlyer.value?.contentType || ""),
);
const showsPdfViewer = computed(
  () =>
    isPdf.value ||
    (isImage.value && Boolean(props.fileUrlIsPdf) && Boolean(props.fileUrl)),
);
const pdfPreviewActive = computed(
  () => props.open && Boolean(displayFlyer.value?.id) && showsPdfViewer.value,
);
const isViewOnly = computed(() => props.viewOnly === true);
const showAeEdit = computed(
  () => !isViewOnly.value && props.canEditAe === true && props.open,
);
const showHistory = computed(
  () => !isViewOnly.value && props.canHistory === true && props.open,
);
const aeEditLabel = computed(() =>
  displayFlyer.value && flyerHasAeInfo(displayFlyer.value)
    ? FLYER_AE_EDITOR_EDIT_BUTTON
    : FLYER_AE_EDITOR_ADD_BUTTON,
);
const showRevise = computed(
  () => !isViewOnly.value && props.canRevise === true && props.open,
);
const showShare = computed(
  () => !isViewOnly.value && props.canShare === true && props.open,
);
const showDelete = computed(
  () => !isViewOnly.value && props.canDelete === true && props.open,
);
const showPrintButton = computed(
  () => !isViewOnly.value && props.showPrint !== false && props.open,
);
const canPrintFlyer = computed(() => props.canPrint !== false);

function onAfterLeave() {
  if (!props.open) displayFlyer.value = null;
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") emit("close");
}

watch(
  () => props.open,
  (isOpenNow) => {
    if (!import.meta.client) return;
    if (isOpenNow) window.addEventListener("keydown", onKeydown);
    else window.removeEventListener("keydown", onKeydown);
  },
);

onUnmounted(() => {
  if (import.meta.client) window.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <Transition
      :name="FLYER_PREVIEW_LIGHTBOX_TRANSITION"
      @after-leave="onAfterLeave"
    >
      <div
        v-if="showLightbox && displayFlyer"
        class="fixed inset-0 z-[210] flex items-center justify-center bg-slate-950"
        role="dialog"
        aria-modal="true"
        :aria-label="displayFlyer.name"
        @click.self="emit('close')"
      >
        <div
          class="flyer-preview-lightbox__chrome pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3 sm:p-4"
        >
          <div
            class="pointer-events-auto flex max-w-[min(100%,28rem)] flex-col items-start gap-2"
          >
            <div
              v-if="pendingApproval"
              class="flex max-w-[17rem] items-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 shadow-lg ring-1 ring-amber-200"
              role="status"
            >
              <span
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100"
              >
                <Clock class="h-4 w-4 text-amber-700" aria-hidden="true" />
              </span>
              <div class="min-w-0">
                <p class="text-xs font-semibold text-amber-950">
                  {{ FLYER_PENDING_APPROVAL_NOTE_TITLE }}
                </p>
                <p class="mt-0.5 text-[11px] leading-snug text-amber-900">
                  {{ FLYER_PENDING_APPROVAL_NOTE_BODY }}
                </p>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-if="showPrintButton"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-3 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-primary-500/40 hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="!canPrintFlyer"
                :aria-label="FLYER_CARD_PRINT_LABEL"
                :title="
                  canPrintFlyer
                    ? FLYER_CARD_PRINT_LABEL
                    : FLYER_CARD_PRINT_BLOCKED_HINT
                "
                @click="emit('print')"
              >
                <Printer class="h-4 w-4" aria-hidden="true" />
                <span>{{ FLYER_CARD_PRINT_LABEL }}</span>
              </button>
              <button
                v-if="showAeEdit"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-violet-800 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50"
                :aria-label="aeEditLabel"
                @click="emit('edit-ae')"
              >
                <UserPen class="h-4 w-4" aria-hidden="true" />
                <span>{{ aeEditLabel }}</span>
              </button>
              <button
                v-if="showHistory"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50"
                :aria-label="FLYER_VERSION_HISTORY_BUTTON"
                @click="emit('history')"
              >
                <History class="h-4 w-4" aria-hidden="true" />
                <span>{{ FLYER_VERSION_HISTORY_BUTTON }}</span>
              </button>
              <button
                v-if="showShare"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-sky-800 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50"
                :aria-label="FLYER_SHARE_BUTTON_LABEL"
                @click="emit('share')"
              >
                <Share2 class="h-4 w-4" aria-hidden="true" />
                <span>{{ FLYER_SHARE_BUTTON_LABEL }}</span>
              </button>
              <button
                v-if="showRevise"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-primary-700 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50"
                :aria-label="AI_FLYER_REVISE_BUTTON_LABEL"
                @click="emit('revise')"
              >
                <Sparkles class="h-4 w-4" aria-hidden="true" />
                <span>{{ AI_FLYER_REVISE_BUTTON_LABEL }}</span>
              </button>
              <button
                v-if="showDelete"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-red-700 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50"
                :aria-label="`${FLYER_CARD_DELETE_LABEL} ${displayFlyer.name}`"
                @click="emit('delete')"
              >
                <Trash2 class="h-4 w-4" aria-hidden="true" />
                <span>{{ FLYER_CARD_DELETE_LABEL }}</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            class="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-lg ring-1 ring-slate-200 hover:bg-slate-50"
            :aria-label="FLYER_PREVIEW_CLOSE_LABEL"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
            <span>{{ FLYER_PREVIEW_CLOSE_LABEL }}</span>
          </button>
        </div>

        <div
          class="flyer-preview-lightbox__stage flex max-h-[100dvh] max-w-[100vw] items-center justify-center"
        >
          <img
            v-if="isImage && !showsPdfViewer"
            :src="displayFlyer.imageUrl"
            :alt="displayFlyer.name"
            class="max-h-[100dvh] max-w-[100vw] bg-white object-contain shadow-2xl"
          />
          <ClientOnly v-else-if="showsPdfViewer && displayFlyer.id">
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
              <div
                class="flex h-full w-full items-center justify-center text-sm text-white/80"
              >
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
