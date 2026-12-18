<script setup lang="ts">
import AdminAiFlyerBrandListFields from '~/components/admin/AiFlyerBrandListFields.vue'
import AdminAiFlyerBrandLogoField from '~/components/admin/AiFlyerBrandLogoField.vue'
import type { AiFlyerBrandGuidelinesForm } from '~/composables/useAiFlyerBrandGuidelinesForm'
import { AI_FLYER_BRAND_FONT_GROUPS } from '~~/shared/constants/aiFlyerBrandFontSuggestions'
import {
  AI_FLYER_BRAND_ADD_FONT_LABEL,
  AI_FLYER_BRAND_ADD_PRIMARY_COLOR_LABEL,
  AI_FLYER_BRAND_ADD_SECONDARY_COLOR_LABEL,
  AI_FLYER_BRAND_FONT_PLACEHOLDER,
  AI_FLYER_BRAND_NAME_HELP,
  AI_FLYER_BRAND_NAME_LABEL,
  AI_FLYER_BRAND_NAME_MAX_LENGTH,
  AI_FLYER_BRAND_NAME_PLACEHOLDER,
  AI_FLYER_BRAND_PRIMARY_COLOR_PLACEHOLDER,
  AI_FLYER_BRAND_SECONDARY_COLOR_PLACEHOLDER
} from '~~/shared/constants/aiFlyerBrandGuidelines'

const props = defineProps<{
  form: AiFlyerBrandGuidelinesForm
  /** Prefix for input ids so two forms never collide on one page. */
  idPrefix: string
  disabled?: boolean
  /**
   * When true, show the compliance footer upload (tenant flag
   * `allowTenantAiFlyerComplianceAssets`).
   */
  showComplianceAssets?: boolean
}>()

const {
  brandName,
  fonts,
  primaryColors,
  secondaryColors,
  colorNotes,
  complianceWording,
  logo,
  logoUrlDraft,
  footer,
  footerUrlDraft
} = props.form
</script>

<template>
  <div class="space-y-5">
    <div>
      <label :for="`${idPrefix}-brand-name`" class="block text-xs font-medium text-slate-700">
        {{ AI_FLYER_BRAND_NAME_LABEL }}
      </label>
      <p class="mt-0.5 text-[11px] text-slate-500">
        {{ AI_FLYER_BRAND_NAME_HELP }}
      </p>
      <input
        :id="`${idPrefix}-brand-name`"
        v-model="brandName"
        type="text"
        :maxlength="AI_FLYER_BRAND_NAME_MAX_LENGTH"
        :placeholder="AI_FLYER_BRAND_NAME_PLACEHOLDER"
        autocomplete="organization"
        class="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
        :disabled="disabled"
      >
    </div>

    <AdminAiFlyerBrandLogoField
      :logo="logo"
      :logo-url-draft="logoUrlDraft"
      :disabled="disabled"
      :url-input-id="`${idPrefix}-logo-url`"
      @pick="form.pickLogoFile"
      @clear="form.clearLogo"
      @update:logo-url-draft="logoUrlDraft = $event"
      @apply-url="form.applyLogoUrl"
    />

    <AdminAiFlyerBrandLogoField
      v-if="showComplianceAssets"
      variant="footer"
      :logo="footer"
      :logo-url-draft="footerUrlDraft"
      :disabled="disabled"
      :url-input-id="`${idPrefix}-footer-url`"
      @pick="form.pickFooterFile"
      @clear="form.clearFooter"
      @update:logo-url-draft="footerUrlDraft = $event"
      @apply-url="form.applyFooterUrl"
    />

    <AdminAiFlyerBrandListFields
      v-model:items="fonts"
      label="Fonts"
      :input-id-prefix="`${idPrefix}-font`"
      :max-items="form.fontsMax"
      :add-label="AI_FLYER_BRAND_ADD_FONT_LABEL"
      :placeholder="AI_FLYER_BRAND_FONT_PLACEHOLDER"
      :font-groups="AI_FLYER_BRAND_FONT_GROUPS"
      :disabled="disabled"
      @add="form.addFont"
      @remove="form.removeFont"
    />

    <div class="grid gap-4 sm:grid-cols-2">
      <AdminAiFlyerBrandListFields
        v-model:items="primaryColors"
        label="Primary colors (hex)"
        :input-id-prefix="`${idPrefix}-primary-color`"
        :max-items="form.primaryColorsMax"
        :add-label="AI_FLYER_BRAND_ADD_PRIMARY_COLOR_LABEL"
        :placeholder="AI_FLYER_BRAND_PRIMARY_COLOR_PLACEHOLDER"
        mono
        color-picker
        :disabled="disabled"
        @add="form.addPrimaryColor"
        @remove="form.removePrimaryColor"
      />
      <AdminAiFlyerBrandListFields
        v-model:items="secondaryColors"
        label="Secondary colors (hex)"
        :input-id-prefix="`${idPrefix}-secondary-color`"
        :max-items="form.secondaryColorsMax"
        :add-label="AI_FLYER_BRAND_ADD_SECONDARY_COLOR_LABEL"
        :placeholder="AI_FLYER_BRAND_SECONDARY_COLOR_PLACEHOLDER"
        mono
        color-picker
        :disabled="disabled"
        @add="form.addSecondaryColor"
        @remove="form.removeSecondaryColor"
      />
    </div>

    <div>
      <label :for="`${idPrefix}-color-notes`" class="block text-xs font-medium text-slate-700">
        Color usage notes
      </label>
      <textarea
        :id="`${idPrefix}-color-notes`"
        v-model="colorNotes"
        rows="2"
        placeholder="e.g. Light yellows for backgrounds and design details"
        class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
        :disabled="disabled"
      />
    </div>

    <div>
      <label :for="`${idPrefix}-compliance`" class="block text-xs font-medium text-slate-700">
        Mandatory compliance wording
      </label>
      <textarea
        :id="`${idPrefix}-compliance`"
        v-model="complianceWording"
        rows="4"
        placeholder="Required disclaimer / NMLS / Equal Housing text for every flyer"
        class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
        :disabled="disabled"
      />
    </div>
  </div>
</template>
