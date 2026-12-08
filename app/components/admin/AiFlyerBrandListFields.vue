<script setup lang="ts">
import { AI_FLYER_BRAND_REMOVE_ROW_LABEL } from '~~/shared/constants/aiFlyerBrandGuidelines'

const props = defineProps<{
  label: string
  inputIdPrefix: string
  items: string[]
  maxItems: number
  addLabel: string
  placeholder?: string
  mono?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:items': [value: string[]]
  add: []
  remove: [index: number]
}>()

const canAdd = computed(() => props.items.length < props.maxItems)
const canRemove = computed(() => props.items.length > 1)

function onInput(index: number, event: Event) {
  const target = event.target as HTMLInputElement | null
  const next = props.items.map((value, i) => (i === index ? target?.value ?? '' : value))
  emit('update:items', next)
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
        <input
          :id="`${inputIdPrefix}-${index}`"
          :value="value"
          type="text"
          :placeholder="placeholder"
          :disabled="disabled"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          :class="mono ? 'font-mono' : ''"
          @input="onInput(index, $event)"
        >
        <button
          v-if="canRemove"
          type="button"
          class="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="disabled"
          :aria-label="`${AI_FLYER_BRAND_REMOVE_ROW_LABEL} ${label} ${index + 1}`"
          @click="emit('remove', index)"
        >
          {{ AI_FLYER_BRAND_REMOVE_ROW_LABEL }}
        </button>
      </div>
    </div>
    <button
      type="button"
      class="mt-2 inline-flex items-center rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-primary-300 hover:bg-primary-50/50 hover:text-primary-800 disabled:cursor-not-allowed disabled:opacity-50"
      :disabled="disabled || !canAdd"
      @click="emit('add')"
    >
      {{ addLabel }}
    </button>
  </div>
</template>
