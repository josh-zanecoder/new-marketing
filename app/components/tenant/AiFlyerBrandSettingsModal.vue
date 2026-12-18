<script setup lang="ts">
import { Settings, X } from 'lucide-vue-next'
import AdminAiFlyerBrandGuidelinesFields from '~/components/admin/AiFlyerBrandGuidelinesFields.vue'
import type { AiFlyerBrandGuidelinesForm } from '~/composables/useAiFlyerBrandGuidelinesForm'
import {
  AI_FLYER_BRAND_OVERRIDE_CANCEL_LABEL,
  AI_FLYER_BRAND_OVERRIDE_MODAL_NOTE,
  AI_FLYER_BRAND_OVERRIDE_MODAL_TITLE,
  AI_FLYER_BRAND_OVERRIDE_SAVE_LABEL,
  AI_FLYER_BRAND_OVERRIDE_SAVING_LABEL
} from '~~/shared/constants/aiFlyerBrandOverrideCopy'
import { MARKETING_EMBED_OVERLAY_AI_FLYER_BRAND_SETTINGS } from '~~/shared/constants/marketingEmbedOverlaySources'

const props = defineProps<{
  open: boolean
  form: AiFlyerBrandGuidelinesForm
  loading: boolean
  hasLoadedOnce: boolean
  saving: boolean
  canSave: boolean
  error: string
  /** Superadmin flag: show compliance footer upload. */
  showComplianceAssets?: boolean
}>()

const emit = defineEmits<{ close: []; save: [] }>()

useMarketingModalEmbedOverlay(MARKETING_EMBED_OVERLAY_AI_FLYER_BRAND_SETTINGS, toRef(props, 'open'))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-flyer-brand-settings-title"
      @click.self="emit('close')"
      @keydown.esc="emit('close')"
    >
      <div class="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200/60">
        <div class="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div class="flex min-w-0 gap-3">
            <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
              <Settings class="h-5 w-5" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <h3 id="ai-flyer-brand-settings-title" class="text-base font-semibold text-slate-900">
                {{ AI_FLYER_BRAND_OVERRIDE_MODAL_TITLE }}
              </h3>
              <p class="mt-0.5 text-xs leading-relaxed text-slate-500">
                {{ AI_FLYER_BRAND_OVERRIDE_MODAL_NOTE }}
              </p>
            </div>
          </div>
          <button
            type="button"
            class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Close"
            :disabled="saving"
            @click="emit('close')"
          >
            <X class="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p
          v-if="error"
          class="border-b border-red-100 bg-red-50 px-5 py-3 text-sm text-red-800"
          role="alert"
        >
          {{ error }}
        </p>

        <div class="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <TenantAiFlyerBrandSettingsSkeleton v-if="!hasLoadedOnce" />
          <AdminAiFlyerBrandGuidelinesFields
            v-else
            :form="form"
            id-prefix="tenant-ai-flyer"
            :disabled="saving || loading"
            :show-compliance-assets="showComplianceAssets === true"
          />
        </div>

        <div class="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          <button
            type="button"
            class="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-60"
            :disabled="saving"
            @click="emit('close')"
          >
            {{ AI_FLYER_BRAND_OVERRIDE_CANCEL_LABEL }}
          </button>
          <button
            type="button"
            class="rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!canSave"
            @click="emit('save')"
          >
            {{ saving ? AI_FLYER_BRAND_OVERRIDE_SAVING_LABEL : AI_FLYER_BRAND_OVERRIDE_SAVE_LABEL }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
