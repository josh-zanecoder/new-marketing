<script setup lang="ts">
import { X } from 'lucide-vue-next'
import {
  FLYER_AE_FIELD_LABELS,
  FLYER_AE_FIELD_SAMPLES
} from '~~/shared/constants/flyerAePlacement'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import { flyerAeBoxStyle } from '~~/shared/utils/flyerAeEditorStyle'

defineProps<{
  placement: FlyerAePlacement
  pageWidthPt: number
  selected: boolean
  /** Value that will print; blank shows the sample so the box stays visible. */
  value?: string
}>()

const emit = defineEmits<{
  moveStart: [event: PointerEvent]
  resizeStart: [event: PointerEvent]
  remove: []
}>()
const { contactCopy } = useFlyerContactCopy()
</script>

<template>
  <div
    class="group absolute cursor-move touch-none whitespace-nowrap leading-none"
    :class="
      selected
        ? 'outline outline-2 outline-primary-500 bg-primary-500/10'
        : 'outline outline-1 outline-dashed outline-slate-400 hover:outline-primary-400'
    "
    :style="flyerAeBoxStyle(placement, pageWidthPt)"
    :title="contactCopy(FLYER_AE_FIELD_LABELS[placement.field])"
    @pointerdown="emit('moveStart', $event)"
  >
    <span :class="value?.trim() ? '' : 'opacity-50'">{{ value?.trim() || FLYER_AE_FIELD_SAMPLES[placement.field] }}</span>
    <span
      class="absolute bottom-full left-0 mb-1 flex items-center gap-1 rounded bg-primary-600 py-0.5 pl-1.5 pr-0.5 text-[10px] font-semibold leading-none text-white"
      :class="selected ? 'opacity-100' : 'pointer-events-none opacity-0 group-hover:opacity-100'"
    >
      {{ contactCopy(FLYER_AE_FIELD_LABELS[placement.field]) }}
      <button
        type="button"
        class="flex h-4 w-4 items-center justify-center rounded bg-red-600 hover:bg-red-700"
        :aria-label="`Remove ${contactCopy(FLYER_AE_FIELD_LABELS[placement.field])}`"
        title="Remove field"
        @pointerdown.stop
        @click.stop="emit('remove')"
      >
        <X class="h-3 w-3" aria-hidden="true" />
      </button>
    </span>
    <span
      v-if="selected"
      class="absolute inset-y-0 -right-1.5 flex w-3 cursor-ew-resize items-center justify-center"
      title="Drag to adjust width"
      aria-hidden="true"
      @pointerdown.stop.prevent="emit('resizeStart', $event)"
    >
      <span class="h-full min-h-3 w-1 rounded-full bg-primary-600" />
    </span>
  </div>
</template>
