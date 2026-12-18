<script setup lang="ts">
import { ImageIcon, Link2, Trash2, Upload } from 'lucide-vue-next'
import {
  AI_FLYER_BRAND_FOOTER_ACCEPT,
  AI_FLYER_BRAND_FOOTER_CLEAR_LABEL,
  AI_FLYER_BRAND_FOOTER_EMPTY_LABEL,
  AI_FLYER_BRAND_FOOTER_HELP,
  AI_FLYER_BRAND_FOOTER_LABEL,
  AI_FLYER_BRAND_FOOTER_REPLACE_LABEL,
  AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL,
  AI_FLYER_BRAND_FOOTER_URL_APPLY_LABEL,
  AI_FLYER_BRAND_FOOTER_URL_LABEL,
  AI_FLYER_BRAND_FOOTER_URL_MAX_LENGTH,
  AI_FLYER_BRAND_FOOTER_URL_PLACEHOLDER,
  AI_FLYER_BRAND_LOGO_ACCEPT,
  AI_FLYER_BRAND_LOGO_CLEAR_LABEL,
  AI_FLYER_BRAND_LOGO_HELP,
  AI_FLYER_BRAND_LOGO_LABEL,
  AI_FLYER_BRAND_LOGO_REPLACE_LABEL,
  AI_FLYER_BRAND_LOGO_UPLOAD_LABEL,
  AI_FLYER_BRAND_LOGO_URL_APPLY_LABEL,
  AI_FLYER_BRAND_LOGO_URL_LABEL,
  AI_FLYER_BRAND_LOGO_URL_MAX_LENGTH,
  AI_FLYER_BRAND_LOGO_URL_PLACEHOLDER
} from '~~/shared/constants/aiFlyerBrandGuidelines'
import type { AiFlyerBrandLogo } from '~~/shared/utils/parseAiFlyerBrandLogo'
import { aiFlyerBrandLogoPreviewSrc } from '~~/shared/utils/parseAiFlyerBrandLogo'

const props = withDefaults(
  defineProps<{
    logo: AiFlyerBrandLogo | null
    logoUrlDraft: string
    disabled?: boolean
    /** `logo` (default) or compliance `footer` strip. */
    variant?: 'logo' | 'footer'
    /** Unique id for the URL input when two fields are on one form. */
    urlInputId?: string
  }>(),
  { variant: 'logo', urlInputId: 'ai-flyer-brand-logo-url' }
)

const emit = defineEmits<{
  pick: [file: File]
  clear: []
  'update:logoUrlDraft': [value: string]
  applyUrl: []
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const previewSrc = computed(() => aiFlyerBrandLogoPreviewSrc(props.logo))
const isFooter = computed(() => props.variant === 'footer')

const copy = computed(() =>
  isFooter.value
    ? {
        label: AI_FLYER_BRAND_FOOTER_LABEL,
        help: AI_FLYER_BRAND_FOOTER_HELP,
        upload: AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL,
        replace: AI_FLYER_BRAND_FOOTER_REPLACE_LABEL,
        clear: AI_FLYER_BRAND_FOOTER_CLEAR_LABEL,
        empty: AI_FLYER_BRAND_FOOTER_EMPTY_LABEL,
        urlLabel: AI_FLYER_BRAND_FOOTER_URL_LABEL,
        urlPlaceholder: AI_FLYER_BRAND_FOOTER_URL_PLACEHOLDER,
        urlApply: AI_FLYER_BRAND_FOOTER_URL_APPLY_LABEL,
        urlMax: AI_FLYER_BRAND_FOOTER_URL_MAX_LENGTH,
        accept: AI_FLYER_BRAND_FOOTER_ACCEPT
      }
    : {
        label: AI_FLYER_BRAND_LOGO_LABEL,
        help: AI_FLYER_BRAND_LOGO_HELP,
        upload: AI_FLYER_BRAND_LOGO_UPLOAD_LABEL,
        replace: AI_FLYER_BRAND_LOGO_REPLACE_LABEL,
        clear: AI_FLYER_BRAND_LOGO_CLEAR_LABEL,
        empty: 'No logo set yet',
        urlLabel: AI_FLYER_BRAND_LOGO_URL_LABEL,
        urlPlaceholder: AI_FLYER_BRAND_LOGO_URL_PLACEHOLDER,
        urlApply: AI_FLYER_BRAND_LOGO_URL_APPLY_LABEL,
        urlMax: AI_FLYER_BRAND_LOGO_URL_MAX_LENGTH,
        accept: AI_FLYER_BRAND_LOGO_ACCEPT
      }
)

function openPicker() {
  if (props.disabled) return
  fileInputRef.value?.click()
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement | null
  const file = input?.files?.[0]
  if (file) emit('pick', file)
  if (input) input.value = ''
}
</script>

<template>
  <div>
    <p class="text-xs font-medium text-slate-700">
      {{ copy.label }}
    </p>
    <p class="mt-0.5 text-xs text-slate-500">
      {{ copy.help }}
    </p>

    <div
      class="mt-2 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center"
    >
      <div
        class="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white"
        :class="isFooter ? 'sm:h-16 sm:w-40' : ''"
      >
        <img
          v-if="previewSrc"
          :src="previewSrc"
          :alt="logo?.fileName || copy.label"
          class="h-full w-full object-contain p-1.5"
          referrerpolicy="no-referrer"
        >
        <ImageIcon
          v-else
          class="h-7 w-7 text-slate-300"
          aria-hidden="true"
        />
      </div>

      <div class="min-w-0 flex-1 space-y-2">
        <p
          v-if="logo"
          class="truncate text-sm font-medium text-slate-800"
          :title="logo.url || logo.fileName"
        >
          {{ logo.url || logo.fileName }}
        </p>
        <p
          v-else
          class="text-sm text-slate-500"
        >
          {{ copy.empty }}
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="disabled"
            @click="openPicker"
          >
            <Upload class="h-3.5 w-3.5" aria-hidden="true" />
            {{ logo ? copy.replace : copy.upload }}
          </button>
          <button
            v-if="logo"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="disabled"
            @click="emit('clear')"
          >
            <Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
            {{ copy.clear }}
          </button>
        </div>
      </div>
    </div>

    <div class="mt-3 space-y-1.5">
      <label class="block text-xs font-medium text-slate-700" :for="urlInputId">
        {{ copy.urlLabel }}
      </label>
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          :id="urlInputId"
          :value="logoUrlDraft"
          type="url"
          inputmode="url"
          autocomplete="off"
          :maxlength="copy.urlMax"
          :placeholder="copy.urlPlaceholder"
          class="w-full min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 disabled:opacity-60"
          :disabled="disabled"
          @input="emit('update:logoUrlDraft', ($event.target as HTMLInputElement).value)"
          @keydown.enter.prevent="emit('applyUrl')"
        >
        <button
          type="button"
          class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="disabled || !logoUrlDraft.trim()"
          @click="emit('applyUrl')"
        >
          <Link2 class="h-3.5 w-3.5" aria-hidden="true" />
          {{ copy.urlApply }}
        </button>
      </div>
    </div>

    <input
      ref="fileInputRef"
      type="file"
      class="sr-only"
      :accept="copy.accept"
      :disabled="disabled"
      @change="onFileChange"
    >
  </div>
</template>
