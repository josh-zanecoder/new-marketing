<script setup lang="ts">
import { Check, ChevronDown } from 'lucide-vue-next'
import type { AiFlyerBrandFontGroup } from '~~/shared/constants/aiFlyerBrandFontSuggestions'
import {
  AI_FLYER_BRAND_FONT_PICKER_CAPPED_HINT,
  AI_FLYER_BRAND_FONT_PICKER_EMPTY,
  AI_FLYER_BRAND_FONT_PICKER_TOGGLE_LABEL
} from '~~/shared/constants/aiFlyerBrandFontPickerCopy'
import { useAiFlyerBrandFontCombobox } from '~/composables/admin/useAiFlyerBrandFontCombobox'

const props = defineProps<{
  inputId: string
  modelValue: string
  groups: readonly AiFlyerBrandFontGroup[]
  /** Fonts used in other rows (hidden from the list). */
  exclude: readonly string[]
  placeholder?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const listboxId = computed(() => `${props.inputId}-listbox`)

const combobox = useAiFlyerBrandFontCombobox({
  idPrefix: props.inputId,
  groups: () => props.groups,
  exclude: () => props.exclude,
  onChange: (value) => emit('update:modelValue', value)
})
const { open, activeIndex, visibleGroups, flatFonts, isCapped, optionId } = combobox
</script>

<template>
  <div class="relative w-full">
    <input
      :id="inputId"
      :value="modelValue"
      type="text"
      role="combobox"
      autocomplete="off"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-activedescendant="open && flatFonts[activeIndex] ? optionId(flatFonts[activeIndex]!) : undefined"
      :placeholder="placeholder"
      :disabled="disabled"
      class="h-10 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
      :style="modelValue.trim() ? { fontFamily: `'${modelValue.trim()}', sans-serif` } : undefined"
      @focus="combobox.show"
      @blur="combobox.close"
      @input="combobox.onType(($event.target as HTMLInputElement).value)"
      @keydown="combobox.onKeydown"
    >
    <button
      type="button"
      tabindex="-1"
      class="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-slate-400 hover:text-slate-600 disabled:cursor-not-allowed"
      :aria-label="AI_FLYER_BRAND_FONT_PICKER_TOGGLE_LABEL"
      :disabled="disabled"
      @mousedown.prevent="combobox.toggle"
    >
      <ChevronDown class="h-4 w-4 transition" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
    </button>

    <div
      v-if="open && !disabled"
      :id="listboxId"
      role="listbox"
      class="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl ring-1 ring-slate-900/5"
      @mousedown.prevent
    >
      <template v-for="group in visibleGroups" :key="group.label">
        <p
          class="sticky top-0 z-10 bg-slate-50/95 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 backdrop-blur"
        >
          {{ group.label }}
        </p>
        <button
          v-for="font in group.fonts"
          :id="optionId(font)"
          :key="font"
          type="button"
          role="option"
          :aria-selected="font === modelValue"
          class="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-slate-800"
          :class="flatFonts[activeIndex] === font ? 'bg-primary-50 text-primary-900' : 'hover:bg-slate-50'"
          :style="{ fontFamily: `'${font}', sans-serif` }"
          @click="combobox.select(font)"
        >
          <span class="truncate">{{ font }}</span>
          <Check v-if="font === modelValue" class="h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
        </button>
      </template>
      <p v-if="!flatFonts.length" class="px-3 py-3 text-xs text-slate-500">
        {{ AI_FLYER_BRAND_FONT_PICKER_EMPTY }}
      </p>
      <p v-else-if="isCapped" class="border-t border-slate-100 px-3 py-2 text-[11px] text-slate-400">
        {{ AI_FLYER_BRAND_FONT_PICKER_CAPPED_HINT }}
      </p>
    </div>
  </div>
</template>
