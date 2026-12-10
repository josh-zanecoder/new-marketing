<script setup lang="ts">
import { FLYER_AE_ALIGN_AXIS_X } from '~~/shared/constants/flyerAeAlignment'
import type { FlyerAeGuide } from '~~/shared/utils/flyerAeAlignment'

defineProps<{
  guides: ReadonlyArray<FlyerAeGuide>
}>()

function percent(value: number): string {
  return `${value * 100}%`
}
</script>

<template>
  <div class="pointer-events-none absolute inset-0" aria-hidden="true">
    <template v-for="guide in guides" :key="`${guide.axis}-${guide.at}`">
      <div
        v-if="guide.axis === FLYER_AE_ALIGN_AXIS_X"
        class="absolute w-0 border-l"
        :class="guide.page ? 'border-dashed border-fuchsia-500' : 'border-sky-500'"
        :style="{ left: percent(guide.at), top: percent(guide.from), height: percent(guide.to - guide.from) }"
      >
        <span
          class="absolute left-0 top-0 ml-1 whitespace-nowrap rounded px-1 py-0.5 text-[10px] font-semibold leading-none text-white"
          :class="guide.page ? 'bg-fuchsia-500' : 'bg-sky-500'"
        >
          {{ guide.labels.join(' · ') }}
        </span>
      </div>
      <div
        v-else
        class="absolute h-0 border-t"
        :class="guide.page ? 'border-dashed border-fuchsia-500' : 'border-sky-500'"
        :style="{ top: percent(guide.at), left: percent(guide.from), width: percent(guide.to - guide.from) }"
      >
        <span
          class="absolute bottom-0 left-0 mb-1 whitespace-nowrap rounded px-1 py-0.5 text-[10px] font-semibold leading-none text-white"
          :class="guide.page ? 'bg-fuchsia-500' : 'bg-sky-500'"
        >
          {{ guide.labels.join(' · ') }}
        </span>
      </div>
    </template>
  </div>
</template>
