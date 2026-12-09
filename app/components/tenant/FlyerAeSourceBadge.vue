<script setup lang="ts">
import { UserRound } from 'lucide-vue-next'

const props = defineProps<{
  label: string
  /** Plain-language meaning, shown on hover. Falls back to the label. */
  hint?: string
}>()
</script>

<template>
  <span
    class="inline-flex max-w-full items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold leading-4 text-primary-700 ring-1 ring-primary-200/80"
    :title="props.hint ? `${label} — ${props.hint}` : label"
  >
    <UserRound class="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
    <span class="truncate">{{ label }}</span>
  </span>
</template>
