<script setup lang="ts">
import { ClipboardCheck, Clock3, FileSearch, LayoutGrid, Loader2, X } from 'lucide-vue-next'
import type { TenantFlyerRow } from '~/composables/useFlyerApi'
import { clearNuxtPayloadCache } from '~/composables/useNuxtPayloadCache'
import {
  FLYER_APPROVAL_NOTES_MAX_LENGTH,
  FLYER_APPROVAL_NOTES_PLACEHOLDER,
  FLYER_APPROVAL_NOTES_SAVED_TOAST,
  FLYER_APPROVAL_REJECT_LABEL
} from '~~/shared/constants/flyerApprovalCopy'
import {
  FLYER_APPROVAL_ACTION_APPROVE,
  FLYER_APPROVAL_ACTION_REJECT,
  FLYER_APPROVAL_ACTION_RESUBMIT,
  FLYER_APPROVAL_ACTION_SAVE_NOTE,
  type FlyerApprovalAction
} from '~~/shared/constants/flyerApprovalAction'
import { TENANT_FLYERS_CACHE_KEY } from '~~/shared/constants/flyerCategory'
import {
  AI_FLYER_APPROVAL_PENDING,
  AI_FLYER_APPROVAL_REJECTED
} from '~~/shared/aiFlyerApproval'

definePageMeta({ layout: 'default' })

const flyerApi = useFlyerApi()
const toast = useAppToast()
const tenantSender = useDefaultCampaignSender()
const { allowTenantRetailFlyerContact, loadDefaultCampaignSender } = tenantSender
const { setRetailFlag } = useFlyerContactCopy()
watch(allowTenantRetailFlyerContact, setRetailFlag, { immediate: true })
void loadDefaultCampaignSender()

const { accessResolved, canAccess } = useFlyerApprovalsAccess(tenantSender)
const { syncFromFlyersLength, refreshPendingCount } = usePendingFlyerApprovalsCount()

const pending = ref(true)
const loadError = ref('')
const flyers = ref<TenantFlyerRow[]>([])
const activeTab = ref<'pending' | 'rejected'>('pending')
const searchQuery = ref('')
const actionId = ref('')
const actionKind = ref<FlyerApprovalAction | null>(null)
const notesById = ref<Record<string, string>>({})
const rejectOpen = ref(false)
const rejectTarget = ref<TenantFlyerRow | null>(null)
const rejectReason = ref('')
const previewOpen = ref(false)
const previewFlyer = ref<TenantFlyerRow | null>(null)

const isRejectedTab = computed(() => activeTab.value === 'rejected')
const activeStatus = computed(() =>
  isRejectedTab.value ? AI_FLYER_APPROVAL_REJECTED : AI_FLYER_APPROVAL_PENDING
)
const activeTabLabel = computed(() => (isRejectedTab.value ? 'Rejected Flyers' : 'Flyer Approvals'))

function openFullView(row: TenantFlyerRow) {
  previewFlyer.value = row
  previewOpen.value = true
}

function closeFullView() {
  previewOpen.value = false
  previewFlyer.value = null
}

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

function notesDirty(row: TenantFlyerRow): boolean {
  return notesFor(row).trim() !== (row.approvalNotes?.trim() || '')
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
  if (!accessResolved.value) return
  if (!canAccess.value) {
    flyers.value = []
    syncFromFlyersLength(0)
    pending.value = false
    return
  }
  pending.value = true
  loadError.value = ''
  try {
    const res = await flyerApi.fetchFlyerApprovals(activeStatus.value)
    flyers.value = Array.isArray(res.flyers) ? res.flyers : []
    syncNotesFromRows(flyers.value)
    if (!isRejectedTab.value) syncFromFlyersLength(flyers.value.length)
  } catch (err: unknown) {
    const statusCode =
      err && typeof err === 'object' && 'statusCode' in err
        ? Number((err as { statusCode?: unknown }).statusCode)
        : undefined
    const msg =
      err && typeof err === 'object' && 'data' in err
        ? String((err as { data?: { message?: string } }).data?.message || '')
        : ''
    loadError.value =
      statusCode === 503
        ? 'Marketing is taking a moment to reconnect. Please try again.'
        : msg || `Could not load ${isRejectedTab.value ? 'rejected flyers' : 'pending flyer approvals'}.`
    flyers.value = []
  } finally {
    pending.value = false
  }
}

async function approve(row: TenantFlyerRow) {
  if (actionId.value) return
  actionId.value = row.id
  actionKind.value = FLYER_APPROVAL_ACTION_APPROVE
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
    actionKind.value = null
  }
}

async function saveNotes(row: TenantFlyerRow) {
  if (actionId.value) return
  actionId.value = row.id
  actionKind.value = FLYER_APPROVAL_ACTION_SAVE_NOTE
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
    actionKind.value = null
  }
}

function openReject(row: TenantFlyerRow) {
  rejectTarget.value = row
  rejectReason.value = notesFor(row)
  rejectOpen.value = true
}

function selectTab(tab: 'pending' | 'rejected') {
  if (activeTab.value === tab) return
  activeTab.value = tab
  searchQuery.value = ''
  void loadApprovals()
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
  actionKind.value = FLYER_APPROVAL_ACTION_REJECT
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
    actionKind.value = null
  }
}

async function resubmit(row: TenantFlyerRow) {
  if (actionId.value) return
  actionId.value = row.id
  actionKind.value = FLYER_APPROVAL_ACTION_RESUBMIT
  try {
    await flyerApi.resubmitFlyerForApproval(row.id)
    toast.success('Flyer moved to approvals')
    clearNuxtPayloadCache(TENANT_FLYERS_CACHE_KEY)
    flyers.value = flyers.value.filter((flyer) => flyer.id !== row.id)
    await refreshPendingCount({ force: true })
  } catch (err: unknown) {
    const msg =
      err && typeof err === 'object' && 'data' in err
        ? String((err as { data?: { message?: string } }).data?.message || '')
        : ''
    toast.error(msg || 'Could not move flyer to approvals')
  } finally {
    actionId.value = ''
    actionKind.value = null
  }
}

watch([accessResolved, canAccess], () => {
  void loadApprovals()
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
            {{ filteredFlyers.length }} {{ isRejectedTab ? 'rejected' : 'pending' }}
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
      v-if="accessResolved && !canAccess"
      class="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950"
      role="status"
    >
      Flyer approvals are only available when AI flyer approval is enabled and your role can approve
      flyers.
    </div>

    <template v-else>
      <div class="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm" role="tablist" aria-label="Flyer review status">
        <button
          type="button"
          class="rounded-lg px-3 py-2 text-sm font-semibold transition"
          :class="!isRejectedTab ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'"
          role="tab"
          :aria-selected="!isRejectedTab"
          @click="selectTab('pending')"
        >
          Flyer Approvals
        </button>
        <button
          type="button"
          class="rounded-lg px-3 py-2 text-sm font-semibold transition"
          :class="isRejectedTab ? 'bg-red-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'"
          role="tab"
          :aria-selected="isRejectedTab"
          @click="selectTab('rejected')"
        >
          Rejected Flyers
        </button>
      </div>

      <label class="block max-w-md">
        <span class="sr-only">Search {{ activeTabLabel }}</span>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search by name or category"
          class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
        >
      </label>

      <div
        v-if="loadError"
        class="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        role="alert"
      >
        <span>{{ loadError }}</span>
        <button
          type="button"
          class="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          @click="loadApprovals"
        >
          Try again
        </button>
      </div>

      <ul v-if="pending" class="space-y-4">
        <TenantFlyerApprovalCardSkeleton v-for="n in 3" :key="n" />
      </ul>

      <div
        v-else-if="!loadError && !filteredFlyers.length"
        class="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-14 text-center"
      >
        <div
          class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
        >
          <FileSearch class="h-6 w-6" aria-hidden="true" />
        </div>
        <p class="mt-4 text-sm font-semibold text-slate-900">
          {{ isRejectedTab ? 'No rejected flyers' : 'Queue is clear' }}
        </p>
        <p class="mt-1 text-sm text-slate-500">
          {{ isRejectedTab ? 'Rejected flyers will remain available here for review.' : 'New AI flyers waiting for review will show up here.' }}
        </p>
      </div>

      <ul v-else class="space-y-4">
        <TenantFlyerApprovalCard
          v-for="row in filteredFlyers"
          :key="row.id"
          :flyer="row"
          :notes="notesFor(row)"
          :notes-dirty="notesDirty(row)"
          :submitted-label="formatSubmitted(row.approvalSubmittedAt)"
          :busy-action="actionId === row.id ? actionKind : null"
          :locked="Boolean(actionId) && actionId !== row.id"
          :rejected="isRejectedTab"
          @update:notes="setNotes(row, $event)"
          @full-view="openFullView(row)"
          @approve="approve(row)"
          @save-note="saveNotes(row)"
          @reject="openReject(row)"
          @resubmit="resubmit(row)"
        />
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
              class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              :disabled="Boolean(actionId)"
              @click="closeReject"
            >
              Cancel
            </button>
            <button
              type="button"
              class="inline-flex min-w-[7.5rem] items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-red-600/25 transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              :disabled="Boolean(actionId)"
              @click="confirmReject"
            >
              <Loader2
                v-if="actionKind === FLYER_APPROVAL_ACTION_REJECT"
                class="h-4 w-4 animate-spin"
                aria-hidden="true"
              />
              <X v-else class="h-4 w-4" aria-hidden="true" />
              {{ FLYER_APPROVAL_REJECT_LABEL }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
