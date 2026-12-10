<script setup lang="ts">
import { Clock } from "lucide-vue-next";
import {
  FLYER_PENDING_APPROVAL_NOTE_BODY,
  FLYER_PENDING_APPROVAL_NOTE_TITLE,
} from "~~/shared/constants/flyerApprovalCopy";
</script>

<template>
  <div
    class="flex max-w-[17rem] items-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 shadow-lg ring-1 ring-amber-200"
    role="status"
  >
    <span
      class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100"
    >
      <Clock class="h-4 w-4 text-amber-700" aria-hidden="true" />
    </span>
    <div class="min-w-0">
      <p class="text-xs font-semibold text-amber-950">
        {{ FLYER_PENDING_APPROVAL_NOTE_TITLE }}
      </p>
      <p class="mt-0.5 text-[11px] leading-snug text-amber-900">
        {{ FLYER_PENDING_APPROVAL_NOTE_BODY }}
      </p>
    </div>
  </div>
</template>
