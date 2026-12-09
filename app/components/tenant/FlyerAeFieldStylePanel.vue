<script setup lang="ts">
import { AlignCenter, AlignLeft, AlignRight } from 'lucide-vue-next'
import {
  FLYER_AE_ALIGN_CENTER,
  FLYER_AE_ALIGN_LEFT,
  FLYER_AE_ALIGN_RIGHT,
  FLYER_AE_ALIGNMENTS,
  FLYER_AE_FIELD_LABELS,
  type FlyerAeField
} from '~~/shared/constants/flyerAePlacement'
import {
  FLYER_AE_FONT_HINT,
  FLYER_AE_STYLE_ALIGN_LABEL,
  FLYER_AE_STYLE_BOLD_LABEL,
  FLYER_AE_STYLE_COLOR_LABEL,
  FLYER_AE_STYLE_EMPTY,
  FLYER_AE_STYLE_FONT_LABEL,
  FLYER_AE_STYLE_SIZE_HINT,
  FLYER_AE_STYLE_SIZE_LABEL
} from '~~/shared/constants/flyerAeEditorCopy'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'

defineProps<{
  placement: FlyerAePlacement | null
}>()

const emit = defineEmits<{
  patch: [field: FlyerAeField, patch: Partial<Omit<FlyerAePlacement, 'field'>>]
}>()

const ALIGN_ICONS = {
  [FLYER_AE_ALIGN_LEFT]: AlignLeft,
  [FLYER_AE_ALIGN_CENTER]: AlignCenter,
  [FLYER_AE_ALIGN_RIGHT]: AlignRight
} as const
const { contactCopy } = useFlyerContactCopy()
</script>

<template>
  <div class="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
    <p v-if="!placement" class="text-xs text-slate-500">{{ contactCopy(FLYER_AE_STYLE_EMPTY) }}</p>

    <template v-else>
      <p class="text-sm font-semibold text-slate-800">
        {{ contactCopy(FLYER_AE_FIELD_LABELS[placement.field]) }}
      </p>

      <div class="space-y-1.5">
        <p class="text-xs font-medium text-slate-600">{{ contactCopy(FLYER_AE_STYLE_FONT_LABEL) }}</p>
        <TenantFlyerAeFontPicker
          :model-value="placement.font"
          @update:model-value="emit('patch', placement.field, { font: $event })"
        />
        <p class="text-[11px] text-slate-400">{{ contactCopy(FLYER_AE_FONT_HINT) }}</p>
      </div>

      <div class="space-y-1.5">
        <p class="text-xs font-medium text-slate-600">{{ contactCopy(FLYER_AE_STYLE_SIZE_LABEL) }}</p>
        <TenantFlyerAeFontSizeControl
          :model-value="placement.fontSize"
          @update:model-value="emit('patch', placement.field, { fontSize: $event })"
        />
        <p class="text-[11px] text-slate-400">{{ contactCopy(FLYER_AE_STYLE_SIZE_HINT) }}</p>
      </div>

      <div class="flex items-end gap-3">
        <label class="block text-xs font-medium text-slate-600">
          {{ contactCopy(FLYER_AE_STYLE_COLOR_LABEL) }}
          <input
            type="color"
            :value="placement.color"
            class="mt-1.5 block h-8 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
            @input="emit('patch', placement.field, { color: ($event.target as HTMLInputElement).value })"
          >
        </label>
        <div class="text-xs font-medium text-slate-600">
          {{ contactCopy(FLYER_AE_STYLE_ALIGN_LABEL) }}
          <div class="mt-1.5 flex overflow-hidden rounded-lg border border-slate-200 bg-white">
            <button
              v-for="align in FLYER_AE_ALIGNMENTS"
              :key="align"
              type="button"
              class="flex h-8 w-8 items-center justify-center"
              :class="placement.align === align ? 'bg-primary-50 text-primary-700' : 'text-slate-500 hover:bg-slate-50'"
              :aria-label="`Align ${align}`"
              :aria-pressed="placement.align === align"
              @click="emit('patch', placement.field, { align })"
            >
              <component :is="ALIGN_ICONS[align]" class="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <button
          type="button"
          class="h-8 rounded-lg border px-3 text-sm font-bold"
          :class="
            placement.bold
              ? 'border-primary-400 bg-primary-50 text-primary-700'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          "
          :aria-pressed="placement.bold"
          @click="emit('patch', placement.field, { bold: !placement.bold })"
        >
          {{ contactCopy(FLYER_AE_STYLE_BOLD_LABEL) }}
        </button>
      </div>
    </template>
  </div>
</template>
