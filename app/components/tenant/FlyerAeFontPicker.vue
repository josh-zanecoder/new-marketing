<script setup lang="ts">
import { Check, ChevronDown, Search } from 'lucide-vue-next'
import {
  FLYER_AE_FONT_GROUP_LABELS,
  type FlyerAeFont
} from '~~/shared/constants/flyerAeFont'
import {
  FLYER_AE_FONT_NO_MATCH,
  FLYER_AE_FONT_SEARCH_PLACEHOLDER
} from '~~/shared/constants/flyerAeEditorCopy'
import { flyerAeFontCssFamily } from '~~/shared/utils/flyerAeFontCss'

const props = defineProps<{
  modelValue: FlyerAeFont
}>()

const emit = defineEmits<{
  'update:modelValue': [font: FlyerAeFont]
}>()

const { open, query, groups, toggle, select } = useFlyerAeFontPicker((font) =>
  emit('update:modelValue', font)
)
</script>

<template>
  <div class="space-y-2">
    <button
      type="button"
      class="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left shadow-sm hover:border-slate-300"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggle"
    >
      <span class="truncate text-base text-slate-900" :style="{ fontFamily: flyerAeFontCssFamily(props.modelValue) }">
        {{ props.modelValue }}
      </span>
      <ChevronDown class="h-4 w-4 shrink-0 text-slate-400 transition" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
    </button>

    <div v-if="open" class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <label class="relative block border-b border-slate-100">
        <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          v-model="query"
          type="search"
          :placeholder="FLYER_AE_FONT_SEARCH_PLACEHOLDER"
          :aria-label="FLYER_AE_FONT_SEARCH_PLACEHOLDER"
          class="w-full border-0 py-2 pl-8 pr-2 text-sm focus:outline-none focus:ring-0"
        >
      </label>
      <div class="max-h-56 overflow-y-auto py-1" role="listbox">
        <template v-for="entry in groups" :key="entry.group">
          <p class="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {{ FLYER_AE_FONT_GROUP_LABELS[entry.group] }}
          </p>
          <button
            v-for="font in entry.fonts"
            :key="font"
            type="button"
            role="option"
            :aria-selected="props.modelValue === font"
            class="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[15px]"
            :class="props.modelValue === font ? 'bg-primary-50 text-primary-700' : 'text-slate-800 hover:bg-slate-50'"
            :style="{ fontFamily: flyerAeFontCssFamily(font) }"
            @click="select(font)"
          >
            <span class="truncate">{{ font }}</span>
            <Check v-if="props.modelValue === font" class="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </template>
        <p v-if="!groups.length" class="px-3 py-2 text-sm text-slate-500">{{ FLYER_AE_FONT_NO_MATCH }}</p>
      </div>
    </div>
  </div>
</template>
