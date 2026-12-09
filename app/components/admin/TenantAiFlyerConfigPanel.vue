<script setup lang="ts">
import { useAdminTenantAiFlyerConfig } from '~/composables/admin/tenants/useAdminTenantAiFlyerConfig'
import AdminAiFlyerModelCostBadge from '~/components/admin/AiFlyerModelCostBadge.vue'
import AdminAiFlyerBrandListFields from '~/components/admin/AiFlyerBrandListFields.vue'
import AdminAiFlyerBrandLogoField from '~/components/admin/AiFlyerBrandLogoField.vue'
import type { AiFlyerProvider } from '~~/shared/constants/aiFlyerProvider'
import type { AiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'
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
  dbName: string
  aiFlyerProvider?: AiFlyerProvider | null
  aiFlyerModel?: string | null
  aiFlyerApiKeyConfigured?: boolean
  aiFlyerApiKeyPrefix?: string | null
  aiFlyerBrandGuidelines?: AiFlyerBrandGuidelines | null
}>()

const emit = defineEmits<{
  saved: [tenant: Record<string, unknown>]
}>()

const initial = computed(() => ({
  aiFlyerProvider: props.aiFlyerProvider ?? null,
  aiFlyerModel: props.aiFlyerModel ?? null,
  aiFlyerApiKeyConfigured: props.aiFlyerApiKeyConfigured === true,
  aiFlyerApiKeyPrefix: props.aiFlyerApiKeyPrefix ?? null,
  aiFlyerBrandGuidelines: props.aiFlyerBrandGuidelines ?? null
}))

const {
  provider,
  model,
  apiKey,
  clearKey,
  brandName,
  fonts,
  primaryColors,
  secondaryColors,
  colorNotes,
  complianceWording,
  logo,
  logoUrlDraft,
  saving,
  error,
  savedMessage,
  configured,
  configuredPrefix,
  providerOptions,
  modelOptions,
  isDirty,
  addFont,
  removeFont,
  addPrimaryColor,
  removePrimaryColor,
  addSecondaryColor,
  removeSecondaryColor,
  pickLogoFile,
  applyLogoUrl,
  clearLogo,
  fontsMax,
  primaryColorsMax,
  secondaryColorsMax,
  save
} = useAdminTenantAiFlyerConfig(
  computed(() => props.dbName),
  initial
)

async function onSave() {
  await save((tenant) => emit('saved', tenant))
}
</script>

<template>
  <section
    class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    aria-labelledby="tenant-ai-flyer-heading"
  >
    <div class="border-b border-slate-100 bg-slate-50/70 px-4 py-4 sm:px-5">
      <h2 id="tenant-ai-flyer-heading" class="text-sm font-medium text-slate-900">
        AI flyer provider & brand
      </h2>
      <p class="mt-0.5 text-xs text-slate-500">
        Per-tenant provider key (KMS) and brand guidelines. Values are not shared across tenants —
        each lender sets their own logo, fonts, colors, and compliance wording.
        Turn on <span class="font-medium text-slate-700">Create flyers with AI</span> under Permissions, then configure provider and brand here.
      </p>
    </div>

    <p
      v-if="error"
      class="border-b border-red-100 bg-red-50 px-4 py-3 text-sm text-red-800 sm:px-5"
      role="alert"
    >
      {{ error }}
    </p>
    <p
      v-else-if="savedMessage"
      class="border-b border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 sm:px-5"
      role="status"
    >
      {{ savedMessage }}
    </p>

    <div class="space-y-5 px-4 py-4 sm:px-5">
      <div>
        <label for="ai-flyer-provider" class="block text-xs font-medium text-slate-700">
          Provider
        </label>
        <select
          id="ai-flyer-provider"
          v-model="provider"
          class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          :disabled="saving"
        >
          <option value="">
            Not set
          </option>
          <option
            v-for="option in providerOptions"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </option>
        </select>
      </div>

      <div v-if="provider">
        <p id="ai-flyer-model-label" class="block text-xs font-medium text-slate-700">
          Model
        </p>
        <p class="mt-0.5 text-xs text-slate-500">
          Allowlisted ids from the provider’s docs. Cost badges are relative
          (not exact pricing).
        </p>
        <div
          class="mt-2 space-y-1.5"
          role="radiogroup"
          aria-labelledby="ai-flyer-model-label"
        >
          <label
            v-for="option in modelOptions"
            :key="option.value"
            class="flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition"
            :class="
              model === option.value
                ? 'border-primary-300 bg-primary-50/60 ring-1 ring-primary-200/80'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80'
            "
          >
            <input
              v-model="model"
              type="radio"
              name="ai-flyer-model"
              class="h-3.5 w-3.5 shrink-0 border-slate-300 text-primary-600 focus:ring-primary-500/30"
              :value="option.value"
              :disabled="saving"
            >
            <span class="min-w-0 flex-1 text-sm font-medium text-slate-900">
              {{ option.label }}
            </span>
            <AdminAiFlyerModelCostBadge :cost-tier="option.costTier" />
          </label>
        </div>
      </div>

      <div>
        <label for="ai-flyer-api-key" class="block text-xs font-medium text-slate-700">
          API key
        </label>
        <p v-if="configured" class="mt-1 text-xs text-slate-500">
          Configured
          <span v-if="configuredPrefix" class="font-mono">({{ configuredPrefix }})</span>
          — leave blank to keep, or paste a new key to replace.
        </p>
        <input
          id="ai-flyer-api-key"
          v-model="apiKey"
          type="password"
          autocomplete="off"
          placeholder="Paste provider API key"
          class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          :disabled="saving || clearKey"
        >
        <label
          v-if="configured"
          class="mt-2 flex items-center gap-2 text-xs text-slate-600"
        >
          <input
            v-model="clearKey"
            type="checkbox"
            class="h-3.5 w-3.5 rounded border-slate-300 text-primary-600 focus:ring-primary-500/30"
            :disabled="saving"
          >
          Clear stored API key
        </label>
      </div>

      <div class="border-t border-slate-100 pt-4">
        <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Brand guidelines
        </h3>
        <p class="mt-1 text-xs text-slate-500">
          Injected on every AI create for this tenant only. Set brand name, logo (upload or link), fonts, and hex colors.
        </p>
      </div>

      <div>
        <label for="ai-flyer-brand-name" class="block text-xs font-medium text-slate-700">
          {{ AI_FLYER_BRAND_NAME_LABEL }}
        </label>
        <p class="mt-0.5 text-[11px] text-slate-500">
          {{ AI_FLYER_BRAND_NAME_HELP }}
        </p>
        <input
          id="ai-flyer-brand-name"
          v-model="brandName"
          type="text"
          :maxlength="AI_FLYER_BRAND_NAME_MAX_LENGTH"
          :placeholder="AI_FLYER_BRAND_NAME_PLACEHOLDER"
          autocomplete="organization"
          class="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          :disabled="saving"
        >
      </div>

      <AdminAiFlyerBrandLogoField
        :logo="logo"
        :logo-url-draft="logoUrlDraft"
        :disabled="saving"
        @pick="pickLogoFile"
        @clear="clearLogo"
        @update:logo-url-draft="logoUrlDraft = $event"
        @apply-url="applyLogoUrl"
      />

      <AdminAiFlyerBrandListFields
        v-model:items="fonts"
        label="Fonts"
        input-id-prefix="ai-flyer-font"
        :max-items="fontsMax"
        :add-label="AI_FLYER_BRAND_ADD_FONT_LABEL"
        :placeholder="AI_FLYER_BRAND_FONT_PLACEHOLDER"
        :disabled="saving"
        @add="addFont"
        @remove="removeFont"
      />

      <div class="grid gap-4 sm:grid-cols-2">
        <AdminAiFlyerBrandListFields
          v-model:items="primaryColors"
          label="Primary colors (hex)"
          input-id-prefix="ai-flyer-primary-color"
          :max-items="primaryColorsMax"
          :add-label="AI_FLYER_BRAND_ADD_PRIMARY_COLOR_LABEL"
          :placeholder="AI_FLYER_BRAND_PRIMARY_COLOR_PLACEHOLDER"
          mono
          :disabled="saving"
          @add="addPrimaryColor"
          @remove="removePrimaryColor"
        />
        <AdminAiFlyerBrandListFields
          v-model:items="secondaryColors"
          label="Secondary colors (hex)"
          input-id-prefix="ai-flyer-secondary-color"
          :max-items="secondaryColorsMax"
          :add-label="AI_FLYER_BRAND_ADD_SECONDARY_COLOR_LABEL"
          :placeholder="AI_FLYER_BRAND_SECONDARY_COLOR_PLACEHOLDER"
          mono
          :disabled="saving"
          @add="addSecondaryColor"
          @remove="removeSecondaryColor"
        />
      </div>

      <div>
        <label for="ai-flyer-color-notes" class="block text-xs font-medium text-slate-700">
          Color usage notes
        </label>
        <textarea
          id="ai-flyer-color-notes"
          v-model="colorNotes"
          rows="2"
          placeholder="e.g. Light yellows for backgrounds and design details"
          class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          :disabled="saving"
        />
      </div>

      <div>
        <label for="ai-flyer-compliance" class="block text-xs font-medium text-slate-700">
          Mandatory compliance wording
        </label>
        <textarea
          id="ai-flyer-compliance"
          v-model="complianceWording"
          rows="4"
          placeholder="Required disclaimer / NMLS / Equal Housing text for every flyer"
          class="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          :disabled="saving"
        />
      </div>

      <p class="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        Sample / reference flyers are attached by the tenant in
        <span class="font-medium text-slate-800">Create with AI</span>
        (upload in the prompt, ChatGPT-style) — not configured here as IDs.
      </p>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:px-5">
      <p class="text-sm text-slate-500">
        <span v-if="isDirty">Unsaved changes</span>
        <span v-else>Saved</span>
      </p>
      <button
        type="button"
        class="inline-flex items-center justify-center rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!isDirty || saving"
        @click="onSave"
      >
        {{ saving ? 'Saving…' : 'Save AI settings' }}
      </button>
    </div>
  </section>
</template>
