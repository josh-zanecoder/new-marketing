<script setup lang="ts">
import type { TenantContactLoanFile } from '~/types/tenantContact'
import { formatLoanPropertyAddress } from '~~/shared/utils/contactAddress'

const props = withDefaults(
  defineProps<{
    /** Loan number of the loan file behind the status. */
    loanNumber?: string
    /** Every loan file of the contact. */
    loanFiles?: TenantContactLoanFile[]
    /** Shown when the contact has no loan number at all. */
    emptyText?: string
  }>(),
  { loanNumber: '', loanFiles: () => [], emptyText: '' }
)

const primary = computed(() => props.loanNumber.trim() || props.loanFiles[0]?.loanNumber || '')
const others = computed(() => props.loanFiles.filter((file) => file.loanNumber !== primary.value))

const open = ref(false)
const badgeRef = ref<HTMLElement | null>(null)
const tipStyle = ref<Record<string, string>>({})

function show() {
  const el = badgeRef.value
  if (!el || !import.meta.client) return
  const rect = el.getBoundingClientRect()
  const width = 288
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
  const below = window.innerHeight - rect.bottom > 220
  tipStyle.value = below
    ? { top: `${rect.bottom + 6}px`, left: `${left}px`, width: `${width}px` }
    : { bottom: `${window.innerHeight - rect.top + 6}px`, left: `${left}px`, width: `${width}px` }
  open.value = true
}

function hide() {
  open.value = false
}

function addressText(file: TenantContactLoanFile): string {
  return formatLoanPropertyAddress(file.address)
}
</script>

<template>
  <span v-if="primary" class="inline-flex min-w-0 items-center gap-1.5">
    <span class="truncate font-semibold text-slate-800" data-testid="contact-loan-number" :title="`Loan number ${primary}`">#{{ primary }}</span>
    <span
      v-if="others.length"
      ref="badgeRef"
      tabindex="0"
      class="inline-flex shrink-0 cursor-default items-center rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400"
      :aria-label="`${others.length} more loan ${others.length === 1 ? 'file' : 'files'}`"
      data-testid="contact-loan-more"
      @mouseenter="show"
      @mouseleave="hide"
      @focus="show"
      @blur="hide"
    >
      +{{ others.length }}
    </span>
    <Teleport v-if="open" to="body">
      <div
        class="pointer-events-none fixed z-[300] rounded-xl border border-slate-200 bg-white p-3 text-left shadow-lg shadow-slate-900/10"
        :style="tipStyle"
        role="tooltip"
      >
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          {{ others.length === 1 ? 'Another loan file' : `${others.length} other loan files` }}
        </p>
        <ul class="mt-2 space-y-2">
          <li v-for="file in others" :key="file.loanNumber" class="min-w-0">
            <p class="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
              <span class="truncate font-semibold">#{{ file.loanNumber }}</span>
              <span v-if="file.status" class="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{{ file.status }}</span>
            </p>
            <p v-if="addressText(file)" class="mt-0.5 truncate text-[11px] text-slate-500">{{ addressText(file) }}</p>
          </li>
        </ul>
      </div>
    </Teleport>
  </span>
  <span v-else-if="emptyText" class="text-slate-400">{{ emptyText }}</span>
</template>
