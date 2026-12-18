<script setup lang="ts">
import { ImageIcon, Link2, Trash2, Upload } from 'lucide-vue-next'
import type { AiFlyerBrandGuidelinesForm } from '~/composables/useAiFlyerBrandGuidelinesForm'
import { removeAiFlyerImageBackground } from '~/utils/removeAiFlyerImageBackground'
import {
  AI_FLYER_BRAND_FOOTER_ACCEPT,
  AI_FLYER_BRAND_FOOTER_CLEAR_LABEL,
  AI_FLYER_BRAND_FOOTER_EMPTY_LABEL,
  AI_FLYER_BRAND_FOOTER_HELP,
  AI_FLYER_BRAND_FOOTER_IMAGE_HELP,
  AI_FLYER_BRAND_FOOTER_IMAGE_LABEL,
  AI_FLYER_BRAND_FOOTER_LABEL,
  AI_FLYER_BRAND_FOOTER_NMLS_HELP,
  AI_FLYER_BRAND_FOOTER_NMLS_LABEL,
  AI_FLYER_BRAND_FOOTER_NMLS_MAX_LENGTH,
  AI_FLYER_BRAND_FOOTER_NMLS_PLACEHOLDER,
  AI_FLYER_BRAND_FOOTER_PREVIEW_EMPTY,
  AI_FLYER_BRAND_FOOTER_PREVIEW_HELP,
  AI_FLYER_BRAND_FOOTER_PREVIEW_LABEL,
  AI_FLYER_BRAND_FOOTER_REPLACE_LABEL,
  AI_FLYER_BRAND_FOOTER_TEXT_HELP,
  AI_FLYER_BRAND_FOOTER_TEXT_LABEL,
  AI_FLYER_BRAND_FOOTER_TEXT_MAX_LENGTH,
  AI_FLYER_BRAND_FOOTER_TEXT_PLACEHOLDER,
  AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL,
  AI_FLYER_BRAND_FOOTER_URL_APPLY_LABEL,
  AI_FLYER_BRAND_FOOTER_URL_LABEL,
  AI_FLYER_BRAND_FOOTER_URL_MAX_LENGTH,
  AI_FLYER_BRAND_FOOTER_URL_PLACEHOLDER
} from '~~/shared/constants/aiFlyerBrandGuidelines'
import { AI_FLYER_STANDARD_WIDTH_PX } from '~~/shared/constants/aiFlyerFormat'
import { AI_FLYER_FOOTER_FONT_STACK } from '~~/shared/constants/aiFlyerFooterFontMetrics'
import {
  aiFlyerComplianceFooterRowSvg,
  aiFlyerFooterTextColor,
  hasAiFlyerComplianceFooterContent,
  layoutAiFlyerComplianceFooterRow
} from '~~/shared/utils/aiFlyerComplianceFooterRow'
import {
  AI_FLYER_STAMP_FOOTER_PAD_BOTTOM_PX,
  AI_FLYER_STAMP_FOOTER_PAD_TOP_PX,
  aiFlyerComplianceFooterRowWidth
} from '~~/shared/utils/aiFlyerComplianceStampLayout'
import type { AiFlyerRgb } from '~~/shared/utils/aiFlyerStampBlend'
import { aiFlyerBrandLogoPreviewSrc } from '~~/shared/utils/parseAiFlyerBrandLogo'

const props = defineProps<{
  form: AiFlyerBrandGuidelinesForm
  idPrefix: string
  disabled?: boolean
}>()

const { footerImage, footerImageUrlDraft, footerLabel, footerNmls } = props.form

const fileInputRef = ref<HTMLInputElement | null>(null)
const imageSrc = computed(() => aiFlyerBrandLogoPreviewSrc(footerImage.value))
const imageSize = ref<{ width: number; height: number } | null>(null)
/** Image shown in the box and preview, with a solid background removed (as stamped). */
const displaySrc = ref('')

watch(
  imageSrc,
  async (src) => {
    displaySrc.value = src
    if (!src || !import.meta.client) return
    const transparent = await removeAiFlyerImageBackground(src)
    if (transparent && imageSrc.value === src) displaySrc.value = transparent
  },
  { immediate: true }
)

watch(
  imageSrc,
  (src) => {
    imageSize.value = null
    if (!src || !import.meta.client) return
    const img = new Image()
    img.onload = () => {
      if (imageSrc.value === src && img.naturalWidth > 0 && img.naturalHeight > 0) {
        imageSize.value = { width: img.naturalWidth, height: img.naturalHeight }
      }
    }
    img.src = src
  },
  { immediate: true }
)

const PREVIEW_BAND: AiFlyerRgb = [0xf5, 0xee, 0xdc]

const hasContent = computed(() =>
  hasAiFlyerComplianceFooterContent({
    image: footerImage.value,
    label: footerLabel.value,
    nmls: footerNmls.value
  })
)

/** Same row layout the server stamps, at the standard flyer width. */
const previewSvg = computed(() => {
  if (!hasContent.value) return ''
  const W = AI_FLYER_STANDARD_WIDTH_PX
  const row = layoutAiFlyerComplianceFooterRow({
    canvasWidth: W,
    width: aiFlyerComplianceFooterRowWidth(W),
    image: imageSrc.value ? (imageSize.value ?? { width: 1, height: 1 }) : null,
    label: footerLabel.value,
    nmls: footerNmls.value
  })
  const band = PREVIEW_BAND
  const bandHeight = row.height + AI_FLYER_STAMP_FOOTER_PAD_TOP_PX + AI_FLYER_STAMP_FOOTER_PAD_BOTTOM_PX
  const rowSvg = aiFlyerComplianceFooterRowSvg(row, {
    textColor: aiFlyerFooterTextColor(band),
    fontFamily: AI_FLYER_FOOTER_FONT_STACK,
    imageHref: displaySrc.value || null
  })
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${bandHeight}" width="100%" style="display:block">`,
    `<rect width="${W}" height="${bandHeight}" fill="rgb(${band.join(',')})"/>`,
    `<g transform="translate(${(W - row.width) / 2} ${AI_FLYER_STAMP_FOOTER_PAD_TOP_PX})">${rowSvg}</g>`,
    '</svg>'
  ].join('')
})

function openPicker() {
  if (props.disabled) return
  fileInputRef.value?.click()
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement | null
  const file = input?.files?.[0]
  if (file) void props.form.pickFooterImageFile(file)
  if (input) input.value = ''
}

const inputClass =
  'w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 disabled:opacity-60'
const buttonClass =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60'
</script>

<template>
  <div>
    <p class="text-xs font-medium text-slate-700">
      {{ AI_FLYER_BRAND_FOOTER_LABEL }}
    </p>
    <p class="mt-0.5 text-xs text-slate-500">
      {{ AI_FLYER_BRAND_FOOTER_HELP }}
    </p>

    <div
      class="mt-2 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)]"
    >
      <div class="min-w-0 space-y-2">
        <div>
          <p class="text-xs font-medium text-slate-700">
            {{ AI_FLYER_BRAND_FOOTER_IMAGE_LABEL }}
          </p>
          <p class="text-[11px] text-slate-500">
            {{ AI_FLYER_BRAND_FOOTER_IMAGE_HELP }}
          </p>
        </div>
        <button
          type="button"
          class="flex h-20 w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white hover:border-primary-300 disabled:cursor-not-allowed"
          :class="displaySrc ? 'bg-[conic-gradient(#e2e8f0_25%,#fff_0_50%,#e2e8f0_0_75%,#fff_0)] bg-[length:12px_12px]' : ''"
          :disabled="disabled"
          :aria-label="footerImage ? AI_FLYER_BRAND_FOOTER_REPLACE_LABEL : AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL"
          @click="openPicker"
        >
          <img
            v-if="displaySrc"
            :src="displaySrc"
            :alt="footerImage?.fileName || AI_FLYER_BRAND_FOOTER_IMAGE_LABEL"
            class="h-full w-full object-contain p-1.5"
            referrerpolicy="no-referrer"
          >
          <span v-else class="flex flex-col items-center gap-1 text-[11px] text-slate-400">
            <ImageIcon class="h-6 w-6 text-slate-300" aria-hidden="true" />
            {{ AI_FLYER_BRAND_FOOTER_EMPTY_LABEL }}
          </span>
        </button>
        <div class="flex flex-wrap gap-2">
          <button type="button" :class="buttonClass" :disabled="disabled" @click="openPicker">
            <Upload class="h-3.5 w-3.5" aria-hidden="true" />
            {{ footerImage ? AI_FLYER_BRAND_FOOTER_REPLACE_LABEL : AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL }}
          </button>
          <button
            v-if="footerImage"
            type="button"
            :class="buttonClass"
            :disabled="disabled"
            @click="form.clearFooterImage"
          >
            <Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
            {{ AI_FLYER_BRAND_FOOTER_CLEAR_LABEL }}
          </button>
        </div>
        <label class="block text-[11px] font-medium text-slate-600" :for="`${idPrefix}-footer-image-url`">
          {{ AI_FLYER_BRAND_FOOTER_URL_LABEL }}
        </label>
        <div class="flex gap-1.5">
          <input
            :id="`${idPrefix}-footer-image-url`"
            v-model="footerImageUrlDraft"
            type="url"
            inputmode="url"
            autocomplete="off"
            :maxlength="AI_FLYER_BRAND_FOOTER_URL_MAX_LENGTH"
            :placeholder="AI_FLYER_BRAND_FOOTER_URL_PLACEHOLDER"
            :class="[inputClass, 'flex-1 !px-2.5 !py-1.5 !text-xs']"
            :disabled="disabled"
            @keydown.enter.prevent="form.applyFooterImageUrl"
          >
          <button
            type="button"
            :class="[buttonClass, 'shrink-0']"
            :disabled="disabled || !footerImageUrlDraft.trim()"
            :aria-label="AI_FLYER_BRAND_FOOTER_URL_APPLY_LABEL"
            @click="form.applyFooterImageUrl"
          >
            <Link2 class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div class="flex min-w-0 flex-col">
        <label class="text-xs font-medium text-slate-700" :for="`${idPrefix}-footer-label`">
          {{ AI_FLYER_BRAND_FOOTER_TEXT_LABEL }}
        </label>
        <p class="text-[11px] text-slate-500">
          {{ AI_FLYER_BRAND_FOOTER_TEXT_HELP }}
        </p>
        <textarea
          :id="`${idPrefix}-footer-label`"
          v-model="footerLabel"
          rows="6"
          :maxlength="AI_FLYER_BRAND_FOOTER_TEXT_MAX_LENGTH"
          :placeholder="AI_FLYER_BRAND_FOOTER_TEXT_PLACEHOLDER"
          :class="[inputClass, 'mt-2 flex-1 resize-none text-justify']"
          :disabled="disabled"
        />
      </div>

      <div class="flex min-w-0 flex-col">
        <label class="text-xs font-medium text-slate-700" :for="`${idPrefix}-footer-nmls`">
          {{ AI_FLYER_BRAND_FOOTER_NMLS_LABEL }}
        </label>
        <p class="text-[11px] text-slate-500">
          {{ AI_FLYER_BRAND_FOOTER_NMLS_HELP }}
        </p>
        <textarea
          :id="`${idPrefix}-footer-nmls`"
          v-model="footerNmls"
          rows="6"
          :maxlength="AI_FLYER_BRAND_FOOTER_NMLS_MAX_LENGTH"
          :placeholder="AI_FLYER_BRAND_FOOTER_NMLS_PLACEHOLDER"
          :class="[inputClass, 'mt-2 flex-1 resize-none text-right']"
          :disabled="disabled"
        />
      </div>
    </div>

    <div class="mt-3">
      <p class="text-xs font-medium text-slate-700">
        {{ AI_FLYER_BRAND_FOOTER_PREVIEW_LABEL }}
      </p>
      <p class="text-[11px] text-slate-500">
        {{ AI_FLYER_BRAND_FOOTER_PREVIEW_HELP }}
      </p>
      <!-- eslint-disable vue/no-v-html -- SVG built by aiFlyerComplianceFooterRowSvg (text and href escaped) -->
      <div
        v-if="previewSvg"
        class="mt-2 overflow-hidden rounded-xl border border-slate-200"
        data-testid="ai-flyer-footer-preview"
        v-html="previewSvg"
      />
      <!-- eslint-enable vue/no-v-html -->
      <p
        v-else
        class="mt-2 rounded-xl border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400"
      >
        {{ AI_FLYER_BRAND_FOOTER_PREVIEW_EMPTY }}
      </p>
    </div>

    <input
      ref="fileInputRef"
      type="file"
      class="sr-only"
      :accept="AI_FLYER_BRAND_FOOTER_ACCEPT"
      :disabled="disabled"
      @change="onFileChange"
    >
  </div>
</template>
