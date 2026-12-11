<script setup lang="ts">
import { Images, Paperclip, Settings, Sparkles, X } from 'lucide-vue-next'
import {
  AI_FLYER_BRAND_OVERRIDE_BUTTON_LABEL,
  AI_FLYER_BRAND_OVERRIDE_HINT
} from '~~/shared/constants/aiFlyerBrandOverrideCopy'
import {
  AI_FLYER_CREATE_CANCEL_LABEL,
  AI_FLYER_CREATE_CATEGORY_LABEL,
  AI_FLYER_CREATE_DROPZONE_HINT,
  AI_FLYER_CREATE_DROPZONE_TITLE,
  AI_FLYER_CREATE_FORMAT_CHIP_LABEL,
  AI_FLYER_CREATE_FORMAT_CHIP_TITLE,
  AI_FLYER_CREATE_MANAGE_CATEGORIES_LABEL,
  AI_FLYER_CREATE_MODAL_SUBTITLE,
  AI_FLYER_CREATE_MODAL_TITLE,
  AI_FLYER_CREATE_NAME_LABEL,
  AI_FLYER_CREATE_NAME_PLACEHOLDER,
  AI_FLYER_CREATE_OUTPUT_FORMAT_LABEL,
  AI_FLYER_CREATE_OUTPUT_IMAGE_LABEL,
  AI_FLYER_CREATE_OUTPUT_PDF_HINT,
  AI_FLYER_CREATE_OUTPUT_PDF_LABEL,
  AI_FLYER_CREATE_NO_KEY_MESSAGE,
  AI_FLYER_CREATE_PROMPT_LABEL,
  AI_FLYER_CREATE_PROMPT_MAX_LENGTH,
  AI_FLYER_CREATE_PROMPT_PLACEHOLDER,
  AI_FLYER_CREATE_PROVIDER_PREFIX,
  AI_FLYER_CREATE_REFERENCES_ADD_LABEL,
  AI_FLYER_CREATE_REFERENCES_HELP,
  AI_FLYER_CREATE_REFERENCES_LABEL,
  AI_FLYER_CREATE_REFERENCES_MAX,
  AI_FLYER_CREATE_SUBMIT_LABEL,
  AI_FLYER_CREATE_SUBMITTING_LABEL
} from '~~/shared/constants/aiFlyerCreateCopy'
import {
  AI_FLYER_REVISE_BASE_LABEL,
  AI_FLYER_REVISE_MODAL_SUBTITLE,
  AI_FLYER_REVISE_MODAL_TITLE,
  AI_FLYER_REVISE_PROMPT_LABEL,
  AI_FLYER_REVISE_PROMPT_PLACEHOLDER,
  AI_FLYER_REVISE_SUBMIT_LABEL,
  AI_FLYER_REVISE_SUBMITTING_LABEL
} from '~~/shared/constants/aiFlyerReviseCopy'
import { AI_FLYER_CREATE_MODAL_TRANSITION } from '~~/shared/constants/aiFlyerCreateModalMotion'
import { AI_FLYER_LIBRARY_REFERENCE_PICK_LABEL } from '~~/shared/constants/aiFlyerLibraryReference'
import { FLYER_FILE_INPUT_ACCEPT } from '~~/shared/constants/flyerUpload'
import type { AiFlyerReferenceAttachment } from '~/composables/useCreateAiFlyerModal'
import { useAiFlyerReferenceDropzone } from '~/composables/useAiFlyerReferenceDropzone'
import type { AiFlyerLibraryReference } from '~/utils/aiFlyerLibraryReferenceOptions'
import {
  AI_FLYER_OUTPUT_FORMAT_IMAGE,
  AI_FLYER_OUTPUT_FORMAT_PDF,
  type AiFlyerOutputFormat
} from '~~/shared/constants/aiFlyerOutputFormat'

const props = defineProps<{
  open: boolean
  isReviseMode?: boolean
  revisePreviewUrl?: string
  flyerName: string
  selectedCategoryId: string
  prompt: string
  outputFormat: AiFlyerOutputFormat
  referenceAttachments: ReadonlyArray<AiFlyerReferenceAttachment>
  libraryRefs: ReadonlyArray<AiFlyerLibraryReference>
  referenceCount: number
  categoryAssignOptions: ReadonlyArray<{ value: string; label: string }>
  categoriesManagePath: string
  hasCategories: boolean
  providerLabel: string | null
  apiKeyConfigured: boolean
  canSubmit: boolean
  canAttachMore: boolean
  pending: boolean
  formError: string
  /** Show the brand settings icon (tenant override flag + marketing:flyers:ai-config). */
  canConfigureBrand?: boolean
}>()

const emit = defineEmits<{
  close: []
  'update:flyerName': [value: string]
  'update:selectedCategoryId': [value: string]
  'update:prompt': [value: string]
  'update:outputFormat': [value: AiFlyerOutputFormat]
  referenceFiles: [files: FileList | File[] | null]
  removeReference: [id: string]
  removeLibraryReference: [id: string]
  pickLibrary: []
  submit: []
  'brand-settings': []
}>()

const promptCount = computed(() => props.prompt.length)
const fileInputRef = ref<HTMLInputElement | null>(null)
/** Hide the form while the generate loader owns the screen. */
const showForm = computed(() => props.open && !props.pending)
const dropDisabled = computed(() => props.pending || !props.canAttachMore)
const revising = computed(() => props.isReviseMode === true)

const modalTitle = computed(() =>
  revising.value ? AI_FLYER_REVISE_MODAL_TITLE : AI_FLYER_CREATE_MODAL_TITLE
)
const modalSubtitle = computed(() =>
  revising.value ? AI_FLYER_REVISE_MODAL_SUBTITLE : AI_FLYER_CREATE_MODAL_SUBTITLE
)
const promptLabel = computed(() =>
  revising.value ? AI_FLYER_REVISE_PROMPT_LABEL : AI_FLYER_CREATE_PROMPT_LABEL
)
const promptPlaceholder = computed(() =>
  revising.value ? AI_FLYER_REVISE_PROMPT_PLACEHOLDER : AI_FLYER_CREATE_PROMPT_PLACEHOLDER
)
const submitLabel = computed(() =>
  revising.value ? AI_FLYER_REVISE_SUBMIT_LABEL : AI_FLYER_CREATE_SUBMIT_LABEL
)
const submittingLabel = computed(() =>
  revising.value ? AI_FLYER_REVISE_SUBMITTING_LABEL : AI_FLYER_CREATE_SUBMITTING_LABEL
)

const { dragging, onDragEnter, onDragOver, onDragLeave, onDrop } = useAiFlyerReferenceDropzone({
  disabled: dropDisabled,
  onFiles: (files) => emit('referenceFiles', files)
})

function pickReferences() {
  fileInputRef.value?.click()
}

function onFileInputChange(event: Event) {
  const input = event.target as HTMLInputElement | null
  emit('referenceFiles', input?.files ?? null)
  if (input) input.value = ''
}
</script>

<template>
  <Teleport to="body">
    <Transition :name="AI_FLYER_CREATE_MODAL_TRANSITION">
      <div
        v-if="showForm"
        class="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-ai-flyer-modal-title"
        @click.self="emit('close')"
      >
        <div
          class="ai-flyer-create-modal__panel flex max-h-[min(94vh,44rem)] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/20 sm:rounded-2xl"
        >
          <div class="relative overflow-hidden border-b border-slate-100 px-5 pb-7 pt-5 sm:px-6 sm:pb-8">
            <div
              class="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(37,99,235,0.10),_transparent_55%)]"
              aria-hidden="true"
            />
            <div class="relative flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <div class="flex items-start gap-3">
                  <div
                    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100"
                    aria-hidden="true"
                  >
                    <Sparkles class="h-5 w-5" />
                  </div>
                  <div class="min-w-0">
                    <h3
                      id="create-ai-flyer-modal-title"
                      class="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl"
                    >
                      {{ modalTitle }}
                    </h3>
                    <p class="mt-1 text-sm leading-relaxed text-slate-500">
                      {{ modalSubtitle }}
                    </p>
                    <div class="mt-3 mb-1 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span
                        class="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-600"
                        :title="AI_FLYER_CREATE_FORMAT_CHIP_TITLE"
                      >
                        {{ AI_FLYER_CREATE_FORMAT_CHIP_LABEL }}
                      </span>
                      <span
                        v-if="providerLabel"
                        class="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-emerald-800 ring-1 ring-emerald-100"
                      >
                        {{ AI_FLYER_CREATE_PROVIDER_PREFIX }} · {{ providerLabel }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div class="flex shrink-0 items-center gap-1">
              <button
                v-if="canConfigureBrand"
                type="button"
                class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-primary-700 disabled:opacity-60"
                :aria-label="AI_FLYER_BRAND_OVERRIDE_BUTTON_LABEL"
                :title="AI_FLYER_BRAND_OVERRIDE_BUTTON_LABEL"
                :disabled="pending"
                @click="emit('brand-settings')"
              >
                <Settings class="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-60"
                aria-label="Close"
                :disabled="pending"
                @click="emit('close')"
              >
                <X class="h-5 w-5" aria-hidden="true" />
              </button>
              </div>
            </div>
          </div>

          <div class="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            <p
              v-if="!apiKeyConfigured"
              class="rounded-xl border border-amber-200/80 bg-amber-50 px-3.5 py-2.5 text-sm leading-relaxed text-amber-950"
              role="status"
            >
              {{ AI_FLYER_CREATE_NO_KEY_MESSAGE }}
            </p>
            <p
              v-if="formError"
              class="rounded-xl border border-red-200/80 bg-red-50 px-3.5 py-2.5 text-sm leading-relaxed text-red-900"
              role="alert"
            >
              {{ formError }}
            </p>

            <div
              v-if="revising && revisePreviewUrl"
              class="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"
            >
              <p class="border-b border-slate-100 px-3.5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {{ AI_FLYER_REVISE_BASE_LABEL }}
              </p>
              <div class="flex justify-center bg-slate-100/80 p-3">
                <img
                  :src="revisePreviewUrl"
                  :alt="flyerName || AI_FLYER_REVISE_BASE_LABEL"
                  class="max-h-48 w-auto max-w-full rounded-lg object-contain shadow-sm ring-1 ring-slate-200/80"
                >
              </div>
            </div>

            <div class="grid min-w-0 gap-4 sm:grid-cols-2">
              <div class="min-w-0">
                <label class="block text-sm font-medium text-slate-700" for="ai-flyer-name">
                  {{ AI_FLYER_CREATE_NAME_LABEL }}
                </label>
                <input
                  id="ai-flyer-name"
                  :value="flyerName"
                  type="text"
                  maxlength="120"
                  :placeholder="AI_FLYER_CREATE_NAME_PLACEHOLDER"
                  class="mt-1.5 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm transition placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
                  :disabled="pending"
                  @input="emit('update:flyerName', ($event.target as HTMLInputElement).value)"
                >
              </div>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label class="block text-sm font-medium text-slate-700" for="ai-flyer-category">
                    {{ AI_FLYER_CREATE_CATEGORY_LABEL }}
                  </label>
                  <NuxtLink
                    :to="categoriesManagePath"
                    class="text-xs font-semibold text-primary-600 hover:text-primary-700"
                    @click="emit('close')"
                  >
                    {{ AI_FLYER_CREATE_MANAGE_CATEGORIES_LABEL }}
                  </NuxtLink>
                </div>
                <TenantFilterSelect
                  id="ai-flyer-category"
                  :model-value="selectedCategoryId"
                  :label="AI_FLYER_CREATE_CATEGORY_LABEL"
                  variant="field"
                  :options="categoryAssignOptions"
                  class="mt-1.5"
                  :disabled="pending"
                  @update:model-value="emit('update:selectedCategoryId', $event)"
                />
              </div>
            </div>

            <fieldset v-if="!revising" class="min-w-0">
              <legend class="text-sm font-medium text-slate-700">
                {{ AI_FLYER_CREATE_OUTPUT_FORMAT_LABEL }}
              </legend>
              <div class="mt-1.5 grid grid-cols-2 gap-2">
                <label class="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition" :class="outputFormat === AI_FLYER_OUTPUT_FORMAT_IMAGE ? 'border-primary-400 bg-primary-50 text-primary-800' : 'border-slate-200 bg-white text-slate-700'">
                  <input
                    type="radio"
                    name="ai-flyer-output-format"
                    :checked="outputFormat === AI_FLYER_OUTPUT_FORMAT_IMAGE"
                    :disabled="pending"
                    @change="emit('update:outputFormat', AI_FLYER_OUTPUT_FORMAT_IMAGE)"
                  >
                  <span class="font-semibold">{{ AI_FLYER_CREATE_OUTPUT_IMAGE_LABEL }}</span>
                </label>
                <label class="flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition" :class="outputFormat === AI_FLYER_OUTPUT_FORMAT_PDF ? 'border-primary-400 bg-primary-50 text-primary-800' : 'border-slate-200 bg-white text-slate-700'" :title="AI_FLYER_CREATE_OUTPUT_PDF_HINT">
                  <input
                    type="radio"
                    name="ai-flyer-output-format"
                    :checked="outputFormat === AI_FLYER_OUTPUT_FORMAT_PDF"
                    :disabled="pending"
                    @change="emit('update:outputFormat', AI_FLYER_OUTPUT_FORMAT_PDF)"
                  >
                  <span class="font-semibold">{{ AI_FLYER_CREATE_OUTPUT_PDF_LABEL }}</span>
                </label>
              </div>
              <p class="mt-1.5 text-xs text-slate-500">{{ AI_FLYER_CREATE_OUTPUT_PDF_HINT }}</p>
            </fieldset>

            <div>
              <div class="flex items-baseline justify-between gap-2">
                <label class="block text-sm font-medium text-slate-700" for="ai-flyer-prompt">
                  {{ promptLabel }}
                </label>
                <span class="text-xs tabular-nums text-slate-400">
                  {{ promptCount }} / {{ AI_FLYER_CREATE_PROMPT_MAX_LENGTH }}
                </span>
              </div>
              <textarea
                id="ai-flyer-prompt"
                :value="prompt"
                rows="6"
                :maxlength="AI_FLYER_CREATE_PROMPT_MAX_LENGTH"
                :placeholder="promptPlaceholder"
                class="mt-1.5 w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 text-sm leading-relaxed shadow-sm transition placeholder:text-slate-400 focus:border-primary-300 focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
                :disabled="pending"
                @input="emit('update:prompt', ($event.target as HTMLTextAreaElement).value)"
              />
            </div>

            <div>
              <div class="min-w-0">
                <p class="text-sm font-medium text-slate-700">
                  {{ AI_FLYER_CREATE_REFERENCES_LABEL }}
                </p>
                <p class="mt-0.5 text-xs text-slate-500">
                  {{ AI_FLYER_CREATE_REFERENCES_HELP }}
                </p>
              </div>

              <div
                class="mt-3 rounded-2xl border border-dashed px-4 py-5 transition"
                :class="
                  dragging
                    ? 'border-primary-400 bg-primary-50/70'
                    : 'border-slate-200 bg-slate-50/60 hover:border-primary-300'
                "
                @dragenter="onDragEnter"
                @dragover="onDragOver"
                @dragleave="onDragLeave"
                @drop="onDrop"
              >
                <div class="flex flex-col items-center text-center">
                  <div
                    class="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-500 shadow-sm ring-1 ring-slate-200/80"
                    aria-hidden="true"
                  >
                    <Paperclip class="h-4 w-4" />
                  </div>
                  <p class="mt-3 text-sm font-semibold text-slate-800">
                    {{ AI_FLYER_CREATE_DROPZONE_TITLE }}
                  </p>
                  <p class="mt-1 text-xs text-slate-500">
                    {{ AI_FLYER_CREATE_DROPZONE_HINT }}
                  </p>
                  <div class="mt-3 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                      :disabled="dropDisabled"
                      @click="pickReferences"
                    >
                      {{ AI_FLYER_CREATE_REFERENCES_ADD_LABEL }}
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 rounded-xl border border-primary-200 bg-primary-50 px-3 py-2 text-xs font-semibold text-primary-700 shadow-sm transition hover:bg-primary-100 disabled:cursor-not-allowed disabled:opacity-60"
                      :disabled="pending"
                      @click="emit('pickLibrary')"
                    >
                      <Images class="h-3.5 w-3.5" aria-hidden="true" />
                      {{ AI_FLYER_LIBRARY_REFERENCE_PICK_LABEL }}
                    </button>
                  </div>
                  <p class="mt-2 text-[11px] tabular-nums text-slate-400">
                    {{ referenceCount }} / {{ AI_FLYER_CREATE_REFERENCES_MAX }} attached
                  </p>
                </div>
                <input
                  ref="fileInputRef"
                  type="file"
                  class="sr-only"
                  :accept="FLYER_FILE_INPUT_ACCEPT"
                  multiple
                  :disabled="dropDisabled"
                  @change="onFileInputChange"
                >
              </div>

              <TenantAiFlyerReferenceAttachmentGrid
                :attachments="referenceAttachments"
                :library-refs="libraryRefs"
                :disabled="pending"
                @remove-upload="emit('removeReference', $event)"
                @remove-library="emit('removeLibraryReference', $event)"
              />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6">
            <button
              v-if="canConfigureBrand"
              type="button"
              class="mr-auto inline-flex min-w-0 max-w-full items-center gap-1.5 text-left text-xs text-slate-500 transition hover:text-primary-700 disabled:opacity-60 sm:max-w-[55%]"
              :disabled="pending"
              @click="emit('brand-settings')"
            >
              <Settings class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span class="line-clamp-2">{{ AI_FLYER_BRAND_OVERRIDE_HINT }}</span>
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
              :disabled="pending"
              @click="emit('close')"
            >
              {{ AI_FLYER_CREATE_CANCEL_LABEL }}
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
              :disabled="!canSubmit"
              @click="emit('submit')"
            >
              <Sparkles class="h-4 w-4 shrink-0" aria-hidden="true" />
              {{ pending ? submittingLabel : submitLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
