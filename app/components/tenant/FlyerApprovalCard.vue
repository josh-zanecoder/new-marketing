<script setup lang="ts">
import { Check, Clock3, Expand, Folder, Loader2, RotateCcw, StickyNote, X } from 'lucide-vue-next'
import type { TenantFlyerRow } from '~/composables/useFlyerApi'
import { isFlyerImageMime, isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import {
  FLYER_APPROVAL_APPROVE_LABEL,
  FLYER_APPROVAL_APPROVING_LABEL,
  FLYER_APPROVAL_FULL_VIEW_LABEL,
  FLYER_APPROVAL_NOTES_LABEL,
  FLYER_APPROVAL_NOTES_MAX_LENGTH,
  FLYER_APPROVAL_NOTES_PLACEHOLDER,
  FLYER_APPROVAL_NOTES_SAVE_LABEL,
  FLYER_APPROVAL_NOTES_SAVED_LABEL,
  FLYER_APPROVAL_NOTES_SAVING_LABEL,
  FLYER_APPROVAL_REJECT_LABEL,
  FLYER_APPROVAL_RESUBMIT_LABEL,
  FLYER_APPROVAL_RESUBMITTING_LABEL,
  FLYER_APPROVAL_SUBMITTED_PREFIX,
  FLYER_APPROVAL_UNCATEGORIZED_LABEL
} from '~~/shared/constants/flyerApprovalCopy'
import {
  FLYER_APPROVAL_ACTION_APPROVE,
  FLYER_APPROVAL_ACTION_RESUBMIT,
  FLYER_APPROVAL_ACTION_SAVE_NOTE,
  type FlyerApprovalAction
} from '~~/shared/constants/flyerApprovalAction'

const props = defineProps<{
  flyer: TenantFlyerRow
  notes: string
  notesDirty: boolean
  submittedLabel: string
  /** Action running on this card, or null. */
  busyAction: FlyerApprovalAction | null
  /** Another card is busy — lock this one too. */
  locked: boolean
  /** Rejected flyers can be returned to the pending queue. */
  rejected?: boolean
}>()

const emit = defineEmits<{
  'update:notes': [value: string]
  'full-view': []
  approve: []
  'save-note': []
  reject: []
  resubmit: []
}>()

const disabled = computed(() => props.locked || props.busyAction !== null)
const approving = computed(() => props.busyAction === FLYER_APPROVAL_ACTION_APPROVE)
const savingNote = computed(() => props.busyAction === FLYER_APPROVAL_ACTION_SAVE_NOTE)
const resubmitting = computed(() => props.busyAction === FLYER_APPROVAL_ACTION_RESUBMIT)
const isImage = computed(() => isFlyerImageMime(props.flyer.contentType || ''))
const isPdf = computed(() => isFlyerPdfMime(props.flyer.contentType || ''))
</script>

<template>
  <li
    class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
  >
    <div class="flex flex-col sm:flex-row">
      <button
        type="button"
        class="group relative shrink-0 overflow-hidden bg-slate-100 sm:w-48 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-500"
        :aria-label="`${FLYER_APPROVAL_FULL_VIEW_LABEL}: ${flyer.name}`"
        @click="emit('full-view')"
      >
        <img
          v-if="isImage && flyer.imageUrl"
          :src="flyer.imageUrl"
          :alt="flyer.name"
          class="aspect-[4/5] w-full object-cover object-top transition max-sm:max-h-72 sm:h-full duration-300 group-hover:scale-[1.03]"
        >
        <ClientOnly v-else-if="isPdf">
          <TenantFlyerPdfThumbnail :flyer-id="flyer.id" :alt="flyer.name" />
          <template #fallback>
            <div class="flex h-full w-full items-center justify-center bg-slate-100 text-xs font-semibold text-slate-400">
              PDF
            </div>
          </template>
        </ClientOnly>
        <div
          v-else
          class="flex h-full w-full items-center justify-center bg-slate-100 text-xs font-semibold text-slate-400"
        >
          Preview unavailable
        </div>
        <span
          class="absolute inset-0 flex items-center justify-center bg-slate-950/0 transition group-hover:bg-slate-950/35"
          aria-hidden="true"
        >
          <span
            class="inline-flex translate-y-1 items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 opacity-0 shadow-md transition group-hover:translate-y-0 group-hover:opacity-100"
          >
            <Expand class="h-3.5 w-3.5" />
            {{ FLYER_APPROVAL_FULL_VIEW_LABEL }}
          </span>
        </span>
      </button>

      <div class="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-5">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0">
            <h3 class="truncate text-base font-semibold text-slate-900">{{ flyer.name }}</h3>
            <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span class="inline-flex items-center gap-1">
                <Folder class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {{ flyer.categoryName || FLYER_APPROVAL_UNCATEGORIZED_LABEL }}
              </span>
              <span class="inline-flex items-center gap-1">
                <Clock3 class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {{ FLYER_APPROVAL_SUBMITTED_PREFIX }} {{ submittedLabel }}
              </span>
            </p>
          </div>
          <TenantFlyerApprovalBadge :status="flyer.approvalStatus" />
        </div>

        <div class="flex-1">
          <div class="flex items-center justify-between gap-2">
            <label
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              :for="`flyer-approval-notes-${flyer.id}`"
            >
              <StickyNote class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {{ FLYER_APPROVAL_NOTES_LABEL }}
            </label>
            <span class="text-[11px] tabular-nums text-slate-400">
              {{ notes.length }} / {{ FLYER_APPROVAL_NOTES_MAX_LENGTH }}
            </span>
          </div>
          <textarea
            :id="`flyer-approval-notes-${flyer.id}`"
            :value="notes"
            rows="3"
            :maxlength="FLYER_APPROVAL_NOTES_MAX_LENGTH"
            :placeholder="FLYER_APPROVAL_NOTES_PLACEHOLDER"
            class="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-300 focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 disabled:opacity-60"
            :disabled="disabled || rejected"
            @input="emit('update:notes', ($event.target as HTMLTextAreaElement).value)"
          />
          <div v-if="!rejected" class="mt-1.5 flex justify-end">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed"
              :class="
                notesDirty
                  ? 'text-primary-700 hover:bg-primary-50'
                  : 'text-slate-400'
              "
              :disabled="disabled || !notesDirty"
              @click="emit('save-note')"
            >
              <Loader2 v-if="savingNote" class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <Check v-else-if="!notesDirty && notes" class="h-3.5 w-3.5" aria-hidden="true" />
              <StickyNote v-else class="h-3.5 w-3.5" aria-hidden="true" />
              {{
                savingNote
                  ? FLYER_APPROVAL_NOTES_SAVING_LABEL
                  : !notesDirty && notes
                    ? FLYER_APPROVAL_NOTES_SAVED_LABEL
                    : FLYER_APPROVAL_NOTES_SAVE_LABEL
              }}
            </button>
          </div>
        </div>

        <div v-if="rejected" class="flex border-t border-slate-100 pt-4 sm:justify-end">
          <button
            type="button"
            class="inline-flex min-w-[10rem] items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="disabled"
            @click="emit('resubmit')"
          >
            <Loader2 v-if="resubmitting" class="h-4 w-4 animate-spin" aria-hidden="true" />
            <RotateCcw v-else class="h-4 w-4" aria-hidden="true" />
            {{ resubmitting ? FLYER_APPROVAL_RESUBMITTING_LABEL : FLYER_APPROVAL_RESUBMIT_LABEL }}
          </button>
        </div>
        <div v-else class="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:border-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="disabled"
            @click="emit('reject')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
            {{ FLYER_APPROVAL_REJECT_LABEL }}
          </button>
          <button
            type="button"
            class="inline-flex min-w-[8.5rem] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/25 transition hover:bg-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
            :disabled="disabled"
            @click="emit('approve')"
          >
            <Loader2 v-if="approving" class="h-4 w-4 animate-spin" aria-hidden="true" />
            <Check v-else class="h-4 w-4" aria-hidden="true" />
            {{ approving ? FLYER_APPROVAL_APPROVING_LABEL : FLYER_APPROVAL_APPROVE_LABEL }}
          </button>
        </div>
      </div>
    </div>
  </li>
</template>
