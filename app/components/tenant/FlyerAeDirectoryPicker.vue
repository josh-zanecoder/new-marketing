<script setup lang="ts">
import { CircleCheck, Search } from 'lucide-vue-next'
import {
  FLYER_AE_DIRECTORY_BADGE,
  FLYER_AE_PRINT_DIRECTORY_EMPTY,
  FLYER_AE_PRINT_DIRECTORY_NO_MATCH,
  FLYER_AE_PRINT_SEARCH_PLACEHOLDER
} from '~~/shared/constants/flyerAePrintCopy'
import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'

defineProps<{
  entries: FlyerAeDirectoryEntry[]
  hasAes: boolean
  search: string
  selectedEmail: string
  pending: boolean
  error: string
}>()

const emit = defineEmits<{
  'update:search': [value: string]
  select: [email: string]
}>()
const { contactCopy } = useFlyerContactCopy()
</script>

<template>
  <TenantFlyerAeDirectoryPickerSkeleton v-if="pending" />

  <p v-else-if="error" class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
    {{ error }}
  </p>

  <p v-else-if="!hasAes" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
    {{ contactCopy(FLYER_AE_PRINT_DIRECTORY_EMPTY) }}
  </p>

  <div v-else class="space-y-2">
    <label class="relative block">
      <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        :value="search"
        :placeholder="contactCopy(FLYER_AE_PRINT_SEARCH_PLACEHOLDER)"
        :aria-label="contactCopy(FLYER_AE_PRINT_SEARCH_PLACEHOLDER)"
        class="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm shadow-sm focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
        @input="emit('update:search', ($event.target as HTMLInputElement).value)"
      >
    </label>

    <ul
      v-if="entries.length"
      class="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white"
      role="listbox"
    >
      <li v-for="entry in entries" :key="entry.email">
        <button
          type="button"
          role="option"
          :aria-selected="selectedEmail === entry.email"
          class="flex w-full items-center gap-3 px-3 py-2.5 text-left transition"
          :class="selectedEmail === entry.email ? 'bg-primary-50' : 'hover:bg-slate-50'"
          @click="emit('select', entry.email)"
        >
          <span
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold uppercase"
            :class="selectedEmail === entry.email ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600'"
          >
            {{ entry.name.charAt(0) }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium text-slate-900">{{ entry.name }}</span>
            <span class="block truncate text-xs text-slate-500">
              {{ entry.email }}<template v-if="entry.phone"> · {{ entry.phone }}</template>
            </span>
          </span>
          <CircleCheck
            v-if="selectedEmail === entry.email"
            class="h-4 w-4 shrink-0 text-primary-600"
            aria-hidden="true"
          />
          <span
            class="shrink-0 rounded-full bg-primary-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-700 ring-1 ring-primary-200"
            :title="contactCopy(FLYER_AE_DIRECTORY_BADGE)"
          >
            {{ contactCopy(FLYER_AE_DIRECTORY_BADGE) }}
          </span>
        </button>
      </li>
    </ul>

    <p v-else class="px-1 py-2 text-sm text-slate-500">{{ contactCopy(FLYER_AE_PRINT_DIRECTORY_NO_MATCH) }}</p>
  </div>
</template>
