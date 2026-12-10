<script setup lang="ts">
import { CheckCircle2, Eye, Printer, UserPen } from 'lucide-vue-next'
import {
  FLYER_VERSION_CURRENT_BADGE,
  FLYER_VERSION_EDIT_BUTTON,
  FLYER_VERSION_PRINT_BUTTON,
  FLYER_VERSION_USE_BUTTON,
  FLYER_VERSION_VIEW_BUTTON
} from '~~/shared/constants/flyerVersionHistoryCopy'
import type { FlyerVersionHistoryRow } from '~~/shared/utils/buildFlyerVersionHistoryRows'

defineProps<{
  row: FlyerVersionHistoryRow
  canUse: boolean
  disabled: boolean
}>()

const emit = defineEmits<{
  view: []
  edit: []
  print: []
  use: []
}>()
const { contactCopy } = useFlyerContactCopy()
</script>

<template>
  <li
    class="flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    :class="row.isCurrent ? 'border-primary-300 bg-primary-50/60' : 'border-slate-200 bg-white'"
  >
    <div class="min-w-0 space-y-1">
      <div class="flex flex-wrap items-center gap-2">
        <TenantFlyerVersionBadge :revision="row.revision" />
      </div>
      <p class="truncate text-xs text-slate-500" :title="contactCopy(row.detail)">{{ contactCopy(row.detail) }}</p>
    </div>

    <div class="flex shrink-0 flex-wrap items-center gap-2">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        :disabled="disabled"
        @click="emit('view')"
      >
        <Eye class="h-3.5 w-3.5" aria-hidden="true" />
        {{ FLYER_VERSION_VIEW_BUTTON }}
      </button>
      <button
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        :disabled="disabled"
        @click="emit('print')"
      >
        <Printer class="h-3.5 w-3.5" aria-hidden="true" />
        {{ FLYER_VERSION_PRINT_BUTTON }}
      </button>
      <button
        v-if="canUse"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        :disabled="disabled"
        @click="emit('edit')"
      >
        <UserPen class="h-3.5 w-3.5" aria-hidden="true" />
        {{ FLYER_VERSION_EDIT_BUTTON }}
      </button>
      <button
        v-if="row.isCurrent"
        type="button"
        disabled
        aria-disabled="true"
        class="inline-flex min-w-[7.5rem] cursor-not-allowed items-center justify-center gap-1.5 rounded-lg bg-primary-600 px-2.5 py-1.5 text-xs font-semibold text-white opacity-60 shadow-sm"
      >
        <CheckCircle2 class="h-3.5 w-3.5" aria-hidden="true" />
        {{ FLYER_VERSION_CURRENT_BADGE }}
      </button>
      <button
        v-else-if="canUse"
        type="button"
        class="inline-flex min-w-[7.5rem] items-center justify-center rounded-lg bg-primary-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
        :disabled="disabled"
        @click="emit('use')"
      >
        {{ FLYER_VERSION_USE_BUTTON }}
      </button>
    </div>
  </li>
</template>
