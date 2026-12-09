<script setup lang="ts">
import { GripVertical } from 'lucide-vue-next'
import {
  FLYER_AE_FIELD_LABELS,
  type FlyerAeField
} from '~~/shared/constants/flyerAePlacement'
import {
  FLYER_AE_PALETTE_PLACED,
  FLYER_AE_PALETTE_TITLE
} from '~~/shared/constants/flyerAeEditorCopy'
import { FLYER_AE_FIELD_ICONS } from '~/utils/flyerAeFieldIcons'

defineProps<{
  placedFields: ReadonlySet<FlyerAeField>
  selectedField: FlyerAeField | null
  disabled: boolean
}>()

const emit = defineEmits<{
  dragStart: [event: DragEvent, field: FlyerAeField]
  add: [field: FlyerAeField]
}>()
const { contactCopy, contactFields } = useFlyerContactCopy()
</script>

<template>
  <div class="space-y-2">
    <p class="text-sm font-medium text-slate-700">{{ contactCopy(FLYER_AE_PALETTE_TITLE) }}</p>
    <ul class="space-y-2">
      <li v-for="field in contactFields" :key="field">
        <button
          type="button"
          :draggable="!disabled"
          :disabled="disabled"
          class="flex w-full cursor-grab items-center gap-2 rounded-xl border bg-white px-3 py-2.5 text-left text-sm font-medium text-slate-800 shadow-sm transition hover:border-primary-300 hover:bg-primary-50/40 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
          :class="selectedField === field ? 'border-primary-300 ring-2 ring-primary-500/20' : 'border-slate-200'"
          :title="`Drag ${contactCopy(FLYER_AE_FIELD_LABELS[field])} onto the flyer`"
          @dragstart="emit('dragStart', $event, field)"
          @click="emit('add', field)"
        >
          <GripVertical class="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <component :is="FLYER_AE_FIELD_ICONS[field]" class="h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate">{{ contactCopy(FLYER_AE_FIELD_LABELS[field]) }}</span>
          <span
            v-if="placedFields.has(field)"
            class="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200"
          >
            {{ contactCopy(FLYER_AE_PALETTE_PLACED) }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
