<script setup lang="ts">
import {
  AI_FLYER_BRAND_COLOR_PICKER_LABEL,
  AI_FLYER_BRAND_REMOVE_ROW_LABEL
} from '~~/shared/constants/aiFlyerBrandGuidelines'
import type { AiFlyerBrandFontGroup } from '~~/shared/constants/aiFlyerBrandFontSuggestions'
import { toAiFlyerBrandColorInputValue } from '~~/shared/utils/toAiFlyerBrandColorInputValue'
import AdminAiFlyerBrandFontCombobox from '~/components/admin/AiFlyerBrandFontCombobox.vue'

const props = defineProps<{
  label: string
  inputIdPrefix: string
  items: string[]
  maxItems: number
  addLabel: string
  placeholder?: string
  mono?: boolean
  disabled?: boolean
  /** Adds a native color swatch synced with the hex text input. */
  colorPicker?: boolean
  /** Searchable font dropdown under each row; admins can still type any value. */
  fontGroups?: readonly AiFlyerBrandFontGroup[]
}>()

const emit = defineEmits<{
  'update:items': [value: string[]]
  add: []
  remove: [index: number]
}>()

const canAdd = computed(() => props.items.length < props.maxItems)
const canRemove = computed(() => props.items.length > 1)

/** Values used in the other rows, hidden from that row's font dropdown. */
function otherItems(index: number): string[] {
  return props.items.filter((value, i) => i !== index && value.trim())
}

function setItem(index: number, value: string) {
  emit(
    'update:items',
    props.items.map((current, i) => (i === index ? value : current))
  )
}

function onInput(index: number, event: Event) {
  setItem(index, (event.target as HTMLInputElement | null)?.value ?? '')
}

function onColorPick(index: number, event: Event) {
  setItem(index, ((event.target as HTMLInputElement | null)?.value ?? '').toUpperCase())
}
</script>

<template>
  <div>
    <p class="block text-xs font-medium text-slate-700">
      {{ label }}
    </p>
    <div class="mt-1 space-y-2">
      <div
        v-for="(value, index) in items"
        :key="`${inputIdPrefix}-${index}`"
        class="flex items-center gap-2"
      >
        <label
          v-if="colorPicker"
          class="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-slate-200 shadow-sm focus-within:ring-[3px] focus-within:ring-primary-500/20"
          :style="{ backgroundColor: toAiFlyerBrandColorInputValue(value) }"
          :title="AI_FLYER_BRAND_COLOR_PICKER_LABEL"
        >
          <span class="sr-only">{{ AI_FLYER_BRAND_COLOR_PICKER_LABEL }} {{ label }} {{ index + 1 }}</span>
          <input
            type="color"
            :value="toAiFlyerBrandColorInputValue(value)"
            :disabled="disabled"
            class="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            @input="onColorPick(index, $event)"
          >
        </label>
        <AdminAiFlyerBrandFontCombobox
          v-if="fontGroups"
          :input-id="`${inputIdPrefix}-${index}`"
          :model-value="value"
          :groups="fontGroups"
          :exclude="otherItems(index)"
          :placeholder="placeholder"
          :disabled="disabled"
          @update:model-value="setItem(index, $event)"
        />
        <input
          v-else
          :id="`${inputIdPrefix}-${index}`"
          :value="value"
          type="text"
          :placeholder="placeholder"
          :disabled="disabled"
          autocomplete="off"
          class="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          :class="mono ? 'font-mono' : ''"
          @input="onInput(index, $event)"
        >
        <button
          v-if="canRemove"
          type="button"
          class="h-10 shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="disabled"
          :aria-label="`${AI_FLYER_BRAND_REMOVE_ROW_LABEL} ${label} ${index + 1}`"
          @click="emit('remove', index)"
        >
          {{ AI_FLYER_BRAND_REMOVE_ROW_LABEL }}
        </button>
      </div>
    </div>
    <div class="mt-2 flex items-center gap-2">
      <button
        type="button"
        class="inline-flex items-center rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-primary-300 hover:bg-primary-50/50 hover:text-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="disabled || !canAdd"
        @click="emit('add')"
      >
        {{ addLabel }}
      </button>
      <span class="text-[11px] text-slate-400">{{ items.length }} / {{ maxItems }}</span>
    </div>
  </div>
</template>
