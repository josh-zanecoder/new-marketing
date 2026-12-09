<script setup lang="ts">
import type { AiFlyerApprovalStatus } from '~~/shared/aiFlyerApproval'
import {
  AI_FLYER_APPROVAL_APPROVED,
  AI_FLYER_APPROVAL_PENDING,
  AI_FLYER_APPROVAL_REJECTED,
  resolveAiFlyerApprovalStatus
} from '~~/shared/aiFlyerApproval'

const props = defineProps<{
  status?: string | null
}>()

const resolved = computed(() =>
  resolveAiFlyerApprovalStatus(props.status ?? undefined)
)

const label = computed(() => {
  switch (resolved.value) {
    case AI_FLYER_APPROVAL_PENDING:
      return 'Pending approval'
    case AI_FLYER_APPROVAL_REJECTED:
      return 'Rejected'
    case AI_FLYER_APPROVAL_APPROVED:
    default:
      return 'Approved'
  }
})

const toneClass = computed(() => {
  switch (resolved.value as AiFlyerApprovalStatus) {
    case AI_FLYER_APPROVAL_PENDING:
      return 'bg-amber-50 text-amber-800 ring-amber-200/80'
    case AI_FLYER_APPROVAL_REJECTED:
      return 'bg-red-50 text-red-800 ring-red-200/80'
    case AI_FLYER_APPROVAL_APPROVED:
    default:
      return 'bg-emerald-50 text-emerald-800 ring-emerald-200/80'
  }
})
</script>

<template>
  <span
    class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide ring-1"
    :class="toneClass"
  >
    {{ label }}
  </span>
</template>