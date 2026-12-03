<script setup lang="ts">
import { flyerAeVersionLabel, isFlyerAeOriginalRevision } from '~~/shared/utils/flyerAeVersionLabel'

const props = defineProps<{
  /** 0 / missing = Original. */
  revision?: number | null
}>()

const isOriginal = computed(() => isFlyerAeOriginalRevision(props.revision))
const label = computed(() => flyerAeVersionLabel(props.revision))
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm"
    :class="isOriginal ? 'bg-white text-zinc-700 ring-1 ring-zinc-300' : 'bg-primary-600 text-white'"
  >
    {{ label }}
  </span>
</template>
