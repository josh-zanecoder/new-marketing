<script setup lang="ts">
import {
  Check,
  ClipboardCheck,
  Clock3,
  Expand,
  FileSearch,
  LayoutGrid,
  Loader2,
  StickyNote,
  X
} from 'lucide-vue-next'
import type { TenantFlyerRow } from '~/composables/useFlyerApi'
import { clearNuxtPayloadCache } from '~/composables/useNuxtPayloadCache'
import {
  FLYER_APPROVAL_FULL_VIEW_LABEL,
  FLYER_APPROVAL_NOTES_LABEL,
  FLYER_APPROVAL_NOTES_MAX_LENGTH,
  FLYER_APPROVAL_NOTES_PLACEHOLDER,
  FLYER_APPROVAL_NOTES_SAVE_LABEL,
  FLYER_APPROVAL_NOTES_SAVED_TOAST
} from '~~/shared/constants/flyerApprovalCopy'
import { TENANT_FLYERS_CACHE_KEY } from '~~/shared/constants/flyerCategory'

definePageMeta({ layout: 'default' })

const flyerApi = useFlyerApi()
const toast = useAppToast()
const {
  allowTenantRequireAiFlyerApproval,
  allowTenantMarketingFlyers,
  loadDefaultCampaignSender,
  loaded: tenantFlagsLoaded
} = useDefaultCampaignSender()
void loadDefaultCampaignSender()

const { canApproveFlyers } = useMarketingFlyersPermissions()
const { syncFromFlyersLength } = usePendingFlyerApprovalsCount()

const pending = ref(true)
const loadError = ref('')
const flyers = ref<TenantFlyerRow[]>([])
const searchQuery = ref('')
const actionId = ref('')
const notesById = ref<Record<string, string>>({})
const rejectOpen = ref(false)
const rejectTarget = ref<TenantFlyerRow | null>(null)
const rejectReason = ref('')
const previewOpen = ref(false)
const previewFlyer = ref<TenantFlyerRow | null>(null)

function openFullView(row: TenantFlyerRow) {
  previewFlyer.value = row
  previewOpen.value = true
}

function closeFullView() {
  previewOpen.value = false
  previewFlyer.value = null
}

const canAccess = computed(
  () =>
    tenantFlagsLoaded.value &&
    allowTenantMarketingFlyers.value === true &&
    allowTenantRequireAiFlyerApproval.value === true &&
    canApproveFlyers.value === true
)

const filteredFlyers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return flyers.value
  return flyers.value.filter((row) => {
    const name = (row.name || '').toLowerCase()
    const category = (row.categoryName || '').toLowerCase()
    return name.includes(q) || category.includes(q)
  })
})

function formatSubmitted(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString()
}

function notesFor(row: TenantFlyerRow): string {
  return notesById.value[row.id] ?? row.approvalNotes ?? ''
}

function setNotes(row: TenantFlyerRow, value: string) {
  notesById.value = { ...notesById.value, [row.id]: value }
}

function syncNotesFromRows(rows: TenantFlyerRow[]) {
  const next: Record<string, string> = { ...notesById.value }
  for (const row of rows) {
    if (next[row.id] === undefined) {
      next[row.id] = row.approvalNotes?.trim() || ''
    }
  }
  notesById.value = next
}

async function loadApprovals() {
  if (!canAccess.value) {
    flyers.value = []
    syncFromFlyersLength(0)
    pending.value = false
    return
  }
  pending.value = true
  loadError.value = ''
  try {
    const res = await flyerApi.fetchPendingFlyerApprovals()
    flyers.value = Array.isArray(res.flyers) ? res.flyers : []
    syncNotesFromRows(flyers.value)
    syncFromFlyersLength(flyers.value.length)
  } catch (err: unknown) {
    const msg =
      err && typeof err === 'object' && 'data' in err
        ? String((err as { data?: { message?: string } }).data?.message || '')
        : ''
    loadError.value = msg || 'Could not load pending flyer approvals.'
    flyers.value = []
  } finally {
    pending.value = false
  }
}

async function approve(row: TenantFlyerRow) {
  if (actionId.value) return
  actionId.value = row.id
  try {
    await flyerApi.approveFlyer(row.id, notesFor(row))
    toast.success('Flyer approved')
    clearNuxtPayloadCache(TENANT_FLYERS_CACHE_KEY)
    flyers.value = flyers.value.filter((f) => f.id !== row.id)
    syncFromFlyersLength(flyers.value.length)
  } catch (err: unknown) {
    const msg =
      err && typeof err === 'object' && 'data' in err
        ? String((err as { data?: { message?: string } }).data?.message || '')
        : ''
    toast.error(msg || 'Could not approve flyer')
  } finally {
    actionId.value = ''
  }
}

async function saveNotes(row: TenantFlyerRow) {
  if (actionId.value) return
  actionId.value = row.id
  try {
    const res = await flyerApi.saveFlyerApprovalNotes(row.id, notesFor(row))
    const updated = res.flyer
    flyers.value = flyers.value.map((f) =>
      f.id === row.id
        ? {
            ...f,
            approvalNotes: updated.approvalNotes ?? notesFor(row),
            approvalReviewedAt: updated.approvalReviewedAt ?? f.approvalReviewedAt,
            approvalReviewedBy: updated.approvalReviewedBy ?? f.approvalReviewedBy
          }
        : f
    )
    toast.success(FLYER_APPROVAL_NOTES_SAVED_TOAST)
  } catch (err: unknown) {
    const msg =
      err && typeof err === 'object' && 'data' in err
        ? String((err as { data?: { message?: string } }).data?.message || '')
        : ''
    toast.error(msg || 'Could not save note')
  } finally {
    actionId.value = ''
  }
}

function openReject(row: TenantFlyerRow) {
  rejectTarget.value = row
  rejectReason.value = notesFor(row)
  rejectOpen.value = true
}

function closeReject() {
  rejectOpen.value = false
  rejectTarget.value = null
  rejectReason.value = ''
}

async function confirmReject() {
  const row = rejectTarget.value
  if (!row || actionId.value) return
  actionId.value = row.id
  try {
    await flyerApi.rejectFlyer(row.id, rejectReason.value)
    toast.success('Flyer rejected')
    clearNuxtPayloadCache(TENANT_FLYERS_CACHE_KEY)
    flyers.value = flyers.value.filter((f) => f.id !== row.id)
    syncFromFlyersLength(flyers.value.length)
    closeReject()
  } catch (err: unknown) {
    const msg =
      err && typeof err === 'object' && 'data' in err
        ? String((err as { data?: { message?: string } }).data?.message || '')
        : ''
    toast.error(msg || 'Could not reject flyer')
  } finally {
    actionId.value = ''
  }
}

watch(canAccess, (ok) => {
  if (ok) void loadApprovals()
  else {
    pending.value = false
    flyers.value = []
    syncFromFlyersLength(0)
  }
})

onMounted(() => {
  void loadApprovals()
})
</script>

<template>
  <div class="mx-auto w-full min-w-0 max-w-6xl space-y-6 overflow-x-hidden antialiased sm:space-y-8">
    <header
      class="relative overflow-hidden rounded-2xl border border-amber-200/70 bg-gradient-to-br from-amber-50 via-white to-emerald-50/40 px-5 py-5 shadow-sm sm:px-6 sm:py-6"
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div class="min-w-0">
          <p class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700">
            <ClipboardCheck class="h-3.5 w-3.5" aria-hidden="true" />
            Content review
          </p>
          <h1 class="mt-1.5 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Flyer approvals
          </h1>
          <p class="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
            Review AI-generated flyers before print or share. Add notes anytime — reject is optional.
          </p>
          <p
            v-if="canAccess && !pending"
            class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/80"
          >
            <Clock3 class="h-3.5 w-3.5" aria-hidden="true" />
            {{ filteredFlyers.length }} pending
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <NuxtLink
            to="/tenant/flyers"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <LayoutGrid class="h-4 w-4" aria-hidden="true" />
            All flyers
          </NuxtLink>
          <TenantRefreshIconButton
            label="Refresh approvals"
            :pending="pending"
            @click="() => loadApprovals()"
          />
        </div>
      </div>
    </header>

    <div
      v-if="tenantFlagsLoaded && !canAccess"
      class="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950"
      role="status"
    >
      Flyer approvals are only available when AI flyer approval is enabled and your role can approve
      flyers.
    </div>

    <template v-else>
      <label class="block max-w-md">
        <span class="sr-only">Search pending flyers</span>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search by name or category"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
        >
      </label>

      <div
        v-if="loadError"
        class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        role="alert"
      >
        {{ loadError }}
      </div>

      <div v-if="pending" class="space-y-3">
        <div
          v-for="n in 4"
          :key="n"
          class="h-36 animate-pulse rounded-2xl border border-amber-100 bg-gradient-to-r from-white to-amber-50/40"
        />
      </div>

      <div
        v-else-if="!filteredFlyers.length"
        class="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-14 text-center"
      >
        <div
          class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
        >
          <FileSearch class="h-6 w-6" aria-hidden="true" />
        </div>
        <p class="mt-4 text-sm font-semibold text-slate-900">Queue is clear</p>
        <p class="mt-1 text-sm text-slate-500">
          New AI flyers waiting for review will show up here.
        </p>
      </div>

      <ul v-else class="space-y-4">
        <li
          v-for="row in filteredFlyers"
          :key="row.id"
          class="overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-sm ring-1 ring-amber-100/60"
        >
          <div class="flex flex-col gap-4 p-4 sm:flex-row sm:items-stretch sm:p-5">
            <button
              type="button"
              class="relative shrink-0 overflow-hidden rounded-xl bg-slate-100 text-left ring-1 ring-slate-200 transition hover:ring-primary-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
              :aria-label="`${FLYER_APPROVAL_FULL_VIEW_LABEL}: ${row.name}`"
              :title="FLYER_APPROVAL_FULL_VIEW_LABEL"
              @click="openFullView(row)"
            >
              <img
                v-if="row.imageUrl"
                :src="row.imageUrl"
                :alt="row.name"
                class="h-36 w-full object-cover sm:h-full sm:w-40"
              >
              <div
                class="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm"
              >
                <Clock3 class="h-3 w-3" aria-hidden="true" />
                Pending
              </div>
              <span
                class="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-slate-800 shadow-md ring-1 ring-slate-200"
              >
                <Expand class="h-3 w-3" aria-hidden="true" />
                {{ FLYER_APPROVAL_FULL_VIEW_LABEL }}
              </span>
            </button>

            <div class="min-w-0 flex-1 space-y-3.5">
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="truncate text-base font-semibold text-slate-900">{{ row.name }}</p>
                  <TenantFlyerApprovalBadge :status="row.approvalStatus" />
                </div>
                <p class="text-xs text-slate-500">
                  {{ row.categoryName || 'Uncategorized' }} · Submitted
                  {{ formatSubmitted(row.approvalSubmittedAt) }}
                </p>
              </div>

              <div>
                <div class="flex items-baseline justify-between gap-2">
                  <label
                    class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                    :for="`flyer-approval-notes-${row.id}`"
                  >
                    <StickyNote class="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {{ FLYER_APPROVAL_NOTES_LABEL }}
                  </label>
                  <span class="text-[11px] tabular-nums text-slate-400">
                    {{ notesFor(row).length }} / {{ FLYER_APPROVAL_NOTES_MAX_LENGTH }}
                  </span>
                </div>
                <textarea
                  :id="`flyer-approval-notes-${row.id}`"
                  :value="notesFor(row)"
                  rows="2"
                  :maxlength="FLYER_APPROVAL_NOTES_MAX_LENGTH"
                  :placeholder="FLYER_APPROVAL_NOTES_PLACEHOLDER"
                  class="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  :disabled="actionId === row.id"
                  @input="setNotes(row, ($event.target as HTMLTextAreaElement).value)"
                />
              </div>

              <div class="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                  @click="openFullView(row)"
                >
                  <Expand class="h-3.5 w-3.5" aria-hidden="true" />
                  {{ FLYER_APPROVAL_FULL_VIEW_LABEL }}
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-50"
                  :disabled="actionId === row.id"
                  @click="approve(row)"
                >
                  <Loader2
                    v-if="actionId === row.id"
                    class="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <Check v-else class="h-3.5 w-3.5" aria-hidden="true" />
                  Approve
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                  :disabled="actionId === row.id"
                  @click="saveNotes(row)"
                >
                  <StickyNote class="h-3.5 w-3.5" aria-hidden="true" />
                  {{ FLYER_APPROVAL_NOTES_SAVE_LABEL }}
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800 shadow-sm transition hover:bg-red-100 disabled:opacity-50"
                  :disabled="actionId === row.id"
                  @click="openReject(row)"
                >
                  <X class="h-3.5 w-3.5" aria-hidden="true" />
                  Reject
                </button>
              </div>
            </div>
          </div>
        </li>
      </ul>
    </template>

    <TenantFlyerPreviewModal
      :open="previewOpen"
      :flyer="previewFlyer"
      view-only
      @close="closeFullView"
    />

    <div
      v-if="rejectOpen"
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-4 backdrop-blur-[2px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reject-flyer-title"
      @click.self="closeReject"
    >
      <div class="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/5">
        <div class="border-b border-red-100 bg-red-50/80 px-5 py-4">
          <h3 id="reject-flyer-title" class="inline-flex items-center gap-2 text-lg font-semibold text-red-900">
            <X class="h-5 w-5" aria-hidden="true" />
            Reject flyer
          </h3>
          <p class="mt-1 truncate text-sm text-red-800/80">
            {{ rejectTarget?.name }}
          </p>
        </div>
        <div class="px-5 py-4">
          <label class="block text-sm font-medium text-slate-700" for="reject-flyer-reason">
            Reason (optional)
          </label>
          <textarea
            id="reject-flyer-reason"
            v-model="rejectReason"
            rows="3"
            :maxlength="FLYER_APPROVAL_NOTES_MAX_LENGTH"
            class="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-primary-300 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
            :placeholder="FLYER_APPROVAL_NOTES_PLACEHOLDER"
          />
          <div class="mt-4 flex justify-end gap-2">
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              @click="closeReject"
            >
              Cancel
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
              :disabled="Boolean(actionId)"
              @click="confirmReject"
            >
              <X class="h-4 w-4" aria-hidden="true" />
              Reject
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
