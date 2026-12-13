<script setup lang="ts">
import { X } from "lucide-vue-next";
import {
  buildFlyerAeEditorBaseNote,
  FLYER_AE_EDITOR_HINT,
  FLYER_AE_EDITOR_SUBTITLE,
  FLYER_AE_EDITOR_TITLE,
  FLYER_AE_EDITOR_VALUES_NOTES,
} from "~~/shared/constants/flyerAeEditorCopy";
import type {
  FlyerAeVersionDetail,
  FlyerAeVersionState,
} from "~~/shared/types/flyerAeRevision";
import { flyerAeVersionLabel } from "~~/shared/utils/flyerAeVersionLabel";
import type { FlyerGroupItem } from "~~/shared/utils/groupFlyersByCategory";

const props = defineProps<{
  open: boolean;
  flyer: FlyerGroupItem | null;
  /** Saved version to start from (layout + whose info); null = the version in use. */
  base?: FlyerAeVersionDetail | null;
}>();

const emit = defineEmits<{
  close: [];
  saved: [flyerId: string, versionState: FlyerAeVersionState];
}>();

const {
  pages,
  pending,
  failed,
  saving,
  progressLabel,
  loadFailedMessage,
  placedFields,
  selectedField,
  selectedPlacement,
  placementsForPage,
  registerPage,
  getPageRects,
  startPaletteDrag,
  dropField,
  addFieldToCenter,
  selectField,
  removeField,
  patchField,
  save,
} = useFlyerAeEditor({
  flyer: toRef(props, "flyer"),
  open: toRef(props, "open"),
  base: () => props.base,
  onSaved: (flyerId, versionState) => emit("saved", flyerId, versionState),
});

const aeSource = useFlyerAeSourceSelection({
  open: toRef(props, "open"),
  initial: () => props.base?.aeSource ?? props.flyer?.aeSource,
});
const {
  source,
  search,
  selectedAeEmail,
  editableValues,
  directoryPending,
  directoryError,
  hasAes,
  filteredAes,
  previewValues,
  request: sourceRequest,
  blockedHint,
} = aeSource;
const { allowedFlyerAeSources } = useMarketingFlyersPermissions();
const canUseFlyerAeEditor = computed(
  () => allowedFlyerAeSources.value.length > 0,
);

watch(
  allowedFlyerAeSources,
  (sources) => {
    if (sources.length > 0 && !sources.includes(source.value))
      aeSource.selectSource(sources[0]);
  },
  { immediate: true },
);

useFlyerAeFontFaces();
useFlyerAeEditorOverlay(computed(() => props.open && Boolean(props.flyer)));

const baseNote = computed(() =>
  props.base
    ? buildFlyerAeEditorBaseNote(flyerAeVersionLabel(props.base.revision))
    : "",
);

const documentReady = computed(
  () => !pending.value && !failed.value && pages.value.length > 0,
);
const canSave = computed(
  () =>
    documentReady.value &&
    canUseFlyerAeEditor.value &&
    !saving.value &&
    Boolean(sourceRequest.value),
);

async function onSave() {
  const request = sourceRequest.value;
  if (request && (await save(request))) emit("close");
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && !saving.value) emit("close");
}

watch(
  () => props.open,
  (isOpen) => {
    if (!import.meta.client) return;
    if (isOpen) window.addEventListener("keydown", onKeydown);
    else window.removeEventListener("keydown", onKeydown);
  },
);

onUnmounted(() => {
  if (import.meta.client) window.removeEventListener("keydown", onKeydown);
});
const { contactCopy } = useFlyerContactCopy();
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open && flyer"
      class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/70 p-2 backdrop-blur-sm sm:p-3"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flyer-ae-editor-title"
      @click.self="!saving && emit('close')"
    >
      <div
        class="relative flex h-[calc(100dvh-1rem)] w-full max-w-[min(100%,120rem)] flex-col sm:h-[calc(100dvh-1.5rem)] overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200/60"
      >
        <div
          class="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3"
        >
          <div class="min-w-0">
            <h3
              id="flyer-ae-editor-title"
              class="truncate text-base font-semibold text-slate-900"
            >
              {{ contactCopy(FLYER_AE_EDITOR_TITLE) }} — {{ flyer.name }}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500">
              {{ contactCopy(FLYER_AE_EDITOR_SUBTITLE) }}
            </p>
            <p
              v-if="baseNote"
              class="mt-0.5 text-xs font-medium text-primary-700"
            >
              {{ baseNote }}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <p
              v-if="blockedHint"
              class="hidden max-w-xs text-right text-xs text-slate-500 md:block"
            >
              {{ blockedHint }}
            </p>
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
              :disabled="saving"
              @click="emit('close')"
            >
              Cancel
            </button>
            <button
              type="button"
              class="rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="!canSave"
              :title="blockedHint || undefined"
              @click="onSave"
            >
              {{ saving ? "Saving…" : "Save" }}
            </button>
            <button
              type="button"
              class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              aria-label="Close editor"
              :disabled="saving"
              @click="emit('close')"
            >
              <X class="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          class="grid min-h-0 flex-1 gap-5 overflow-hidden p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_24rem]"
        >
          <div class="flex min-h-0 min-w-0 flex-col gap-3">
            <div
              v-if="pending"
              class="flex min-h-[20rem] flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-slate-200 bg-slate-100 text-center"
              role="status"
              aria-live="polite"
              aria-busy="true"
            >
              <svg
                class="h-7 w-7 animate-spin text-primary-600"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  class="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  stroke-width="4"
                />
                <path
                  class="opacity-90"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <p class="text-sm text-slate-600">
                {{ progressLabel || "Preparing editor…" }}
              </p>
            </div>

            <p
              v-else-if="!documentReady"
              class="flex min-h-[20rem] flex-1 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 px-4 text-center text-sm text-slate-500"
            >
              {{ loadFailedMessage }}
            </p>

            <template v-else>
              <div
                class="min-h-0 flex-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-100 p-4 sm:p-6"
              >
                <TenantFlyerAeEditorDocument
                  :pages="pages"
                  :placements-for-page="placementsForPage"
                  :selected-field="selectedField"
                  :values="previewValues"
                  :alt="flyer.name"
                  :register-page="registerPage"
                  :get-page-rects="getPageRects"
                  :disabled="!canUseFlyerAeEditor"
                  @drop="dropField"
                  @select="selectField"
                  @remove="removeField"
                  @patch="patchField"
                />
              </div>
              <p class="text-xs text-slate-400">
                {{ contactCopy(FLYER_AE_EDITOR_VALUES_NOTES[source]) }}
              </p>
            </template>
          </div>

          <aside class="min-w-0 space-y-4 overflow-y-auto">
            <TenantFlyerAeSourcePanel
              :source="source"
              :sources="allowedFlyerAeSources"
              :entries="filteredAes"
              :has-aes="hasAes"
              :search="search"
              :selected-ae-email="selectedAeEmail"
              :values="editableValues"
              :directory-pending="directoryPending"
              :directory-error="directoryError"
              :disabled="saving"
              @update:source="aeSource.selectSource"
              @update:search="search = $event"
              @select-ae="aeSource.selectAe"
              @edit-value="aeSource.setValue"
            />
            <TenantFlyerAeFieldPalette
              :placed-fields="placedFields"
              :selected-field="selectedField"
              :disabled="!documentReady || !canUseFlyerAeEditor"
              @drag-start="startPaletteDrag"
              @add="addFieldToCenter"
            />
            <p class="text-xs text-slate-500">
              {{ contactCopy(FLYER_AE_EDITOR_HINT) }}
            </p>
            <TenantFlyerAeFieldStylePanel
              :placement="selectedPlacement"
              @patch="patchField"
            />
          </aside>
        </div>
      </div>
    </div>
  </Teleport>
</template>
