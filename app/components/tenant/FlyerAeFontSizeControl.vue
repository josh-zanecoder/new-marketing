<script setup lang="ts">
import { Minus, Plus } from 'lucide-vue-next'
import {
  FLYER_AE_FONT_SIZE_MAX,
  FLYER_AE_FONT_SIZE_MIN
} from '~~/shared/constants/flyerAePlacement'
import { FLYER_AE_FONT_SIZE_STEP } from '~~/shared/constants/flyerAeFont'

const props = defineProps<{
  modelValue: number
}>()

const emit = defineEmits<{
  'update:modelValue': [size: number]
}>()

function emitSize(value: number) {
  if (!Number.isFinite(value)) return
  emit('update:modelValue', Math.min(FLYER_AE_FONT_SIZE_MAX, Math.max(FLYER_AE_FONT_SIZE_MIN, value)))
}

function onInput(event: Event) {
  emitSize(Number((event.target as HTMLInputElement).value))
}
</script>

<template>
  <div class="flex items-center gap-2">
      <button
        type="button"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
        aria-label="Smaller text"
        :disabled="props.modelValue <= FLYER_AE_FONT_SIZE_MIN"
        @click="emitSize(props.modelValue - FLYER_AE_FONT_SIZE_STEP)"
      >
        <Minus class="h-4 w-4" aria-hidden="true" />
      </button>
      <input
        type="range"
        :min="FLYER_AE_FONT_SIZE_MIN"
        :max="FLYER_AE_FONT_SIZE_MAX"
        :step="FLYER_AE_FONT_SIZE_STEP"
        :value="props.modelValue"
        class="min-w-0 flex-1 accent-primary-600"
        aria-label="Text size"
        @input="onInput"
      >
      <button
        type="button"
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-40"
        aria-label="Bigger text"
        :disabled="props.modelValue >= FLYER_AE_FONT_SIZE_MAX"
        @click="emitSize(props.modelValue + FLYER_AE_FONT_SIZE_STEP)"
      >
        <Plus class="h-4 w-4" aria-hidden="true" />
      </button>
      <label class="flex shrink-0 items-center gap-1 text-xs text-slate-500">
        <input
          type="number"
          :min="FLYER_AE_FONT_SIZE_MIN"
          :max="FLYER_AE_FONT_SIZE_MAX"
          :value="props.modelValue"
          class="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          aria-label="Text size in points"
          @change="onInput"
        >
        pt
      </label>
  </div>
</template>
