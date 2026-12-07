<script setup lang="ts">
import type { Campaign } from '~/types/campaign'
import { storeToRefs } from 'pinia'
import { useCampaignListFullPreview } from '~/composables/useCampaignListFullPreview'
import { useCampaignStore } from '~/store/campaignStore'
import {
  CAMPAIGN_DELETE_ERROR_FALLBACK,
  CAMPAIGN_DELETE_SUCCESS
} from '~~/shared/campaignDeleteCopy'
import {
  CAMPAIGN_SCHEDULE_FAIL_SCHEDULE,
  CAMPAIGN_SCHEDULE_SUCCESS
} from '~~/shared/campaignScheduleWizardCopy'
import {
  CAMPAIGN_UNSCHEDULE_CONFIRM_TITLE,
  CAMPAIGN_UNSCHEDULE_ERROR_FALLBACK,
  CAMPAIGN_UNSCHEDULE_SUCCESS,
  campaignUnscheduleConfirmMessage
} from '~~/shared/campaignUnscheduleCopy'
import { initialScheduleDatetimeLocal } from '~~/shared/datetimeLocal'

definePageMeta({ layout: 'default' })

const router = useRouter()
const {
  allowTenantCampaigns,
  loadDefaultCampaignSender,
  loaded: campaignsFlagLoaded
} = useDefaultCampaignSender()
void loadDefaultCampaignSender()

// Default ON: show while flags load (ref starts true). Redirect only after load says off.
const canUseCampaigns = computed(() => allowTenantCampaigns.value !== false)

watch(
  [campaignsFlagLoaded, allowTenantCampaigns],
  ([loaded, allowed]) => {
    if (!loaded) return
    if (allowed === false) {
      void router.replace('/tenant/dashboard')
    }
  },
  { immediate: true }
)

const store = useCampaignStore()
const marketingApi = useTenantMarketingApi()
const toast = useAppToast()
const { campaigns, sendingCampaignId, sendError } = storeToRefs(store)
const {
  canSendDraft,
  canSendScheduled,
  canSendNow,
  canScheduleDraft,
  canCancelScheduledSend,
  canStopSend,
  canResumeSend,
  canRestartSend,
  hasActiveSendingCampaigns,
  sendProgress,
  startSendStatusPolling,
  dismissSendModal,
  closeSendModal,
  stopSend,
  stopAllSends,
  resumeSend,
  restartSend
} = useCampaignSendFlow()

const {
  open: fullPreviewOpen,
  loading: fullPreviewLoading,
  name: fullPreviewName,
  subject: fullPreviewSubject,
  html: fullPreviewHtml,
  actionTitle: fullPreviewActionTitle,
  ariaLabel: fullPreviewAriaLabel,
  openFullPreview,
  closeFullPreview,
  isPreviewLoadingFor
} = useCampaignListFullPreview()

const searchQuery = ref('')
const statusFilter = ref<string>('all')

const statusFilterSelectOptions = [
  { value: 'all', label: 'All statuses' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Sending', label: 'Sending' },
  { value: 'Paused', label: 'Paused' },
  { value: 'Stopped', label: 'Stopped' },
  { value: 'Scheduled', label: 'Scheduled' },
  { value: 'Sent', label: 'Sent' },
  { value: 'Failed', label: 'Failed' }
]

const campaignToDelete = ref<Campaign | null>(null)
const campaignToDuplicate = ref<Campaign | null>(null)
const campaignToSchedule = ref<Campaign | null>(null)
const campaignToUnschedule = ref<Campaign | null>(null)
const scheduleLocal = ref('')
const scheduleError = ref('')
const scheduleBusy = ref(false)
const sendControlBusy = ref(false)
const stopAllConfirmOpen = ref(false)
const resumeConfirmCampaign = ref<Campaign | null>(null)
const restartConfirmCampaign = ref<Campaign | null>(null)
const currentPage = ref(1)
const PAGE_SIZE = 10

const deleteModalMessage = computed(() =>
  campaignToDelete.value
    ? `Are you sure you want to delete "${campaignToDelete.value.name || 'Untitled'}"? This cannot be undone.`
    : ''
)

const duplicateModalMessage = computed(() =>
  campaignToDuplicate.value
    ? `Create a copy of "${campaignToDuplicate.value.name || 'Untitled'}"? The duplicate will be created as a draft.`
    : ''
)

const unscheduleModalMessage = computed(() =>
  campaignToUnschedule.value
    ? campaignUnscheduleConfirmMessage(campaignToUnschedule.value.name || '')
    : ''
)

const { pending: campaignsIndexPending, refresh: refreshCampaigns } = useAsyncData(
  'tenant-campaigns-index',
  async () => {
    await store.fetchCampaigns()
    return true
  }
)

const filteredCampaigns = computed(() => {
  let list = campaigns.value
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase()
    list = list.filter((c) => c.name.toLowerCase().includes(q))
  }
  if (statusFilter.value !== 'all') {
    list = list.filter((c) => c.status === statusFilter.value)
  }
  return list
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredCampaigns.value.length / PAGE_SIZE)))

const paginatedCampaigns = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredCampaigns.value.slice(start, start + PAGE_SIZE)
})

const paginationMeta = computed(() => {
  const total = filteredCampaigns.value.length
  if (!total) return { from: 0, to: 0, total: 0 }
  const from = (currentPage.value - 1) * PAGE_SIZE + 1
  const to = Math.min(currentPage.value * PAGE_SIZE, total)
  return { from, to, total }
})

watch([searchQuery, statusFilter], () => {
  currentPage.value = 1
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})

const sendSuccessSummary = ref<{
  campaignName: string
  sent: number
  failed: number
  campaignStatus: string
} | null>(null)

const hasSendingCampaigns = computed(() => hasActiveSendingCampaigns(campaigns.value))

async function handleStop(c: Campaign) {
  if (!canStopSend(c) || sendControlBusy.value) return
  sendControlBusy.value = true
  try {
    await stopSend(c)
  } finally {
    sendControlBusy.value = false
  }
}

async function confirmStopAll() {
  if (sendControlBusy.value) return
  sendControlBusy.value = true
  try {
    await stopAllSends()
    stopAllConfirmOpen.value = false
  } finally {
    sendControlBusy.value = false
  }
}

function openResumeConfirm(c: Campaign) {
  if (!canResumeSend(c) || sendControlBusy.value) return
  resumeConfirmCampaign.value = c
}

function openRestartConfirm(c: Campaign) {
  if (!canRestartSend(c) || sendControlBusy.value) return
  restartConfirmCampaign.value = c
}

async function confirmResumeSend() {
  const c = resumeConfirmCampaign.value
  if (!c || !canResumeSend(c) || sendControlBusy.value) return
  sendControlBusy.value = true
  try {
    const { poll } = await resumeSend(c)
    resumeConfirmCampaign.value = null
    if (!poll) return
    const campaignId = c.id
    startSendStatusPolling(campaignId, async (res) => {
      const name = campaigns.value.find((x) => x.id === campaignId)?.name || 'campaign'
      await nextTick()
      sendSuccessSummary.value = {
        campaignName: name,
        sent: res.sent,
        failed: res.failed,
        campaignStatus: res.campaignStatus
      }
    })
  } finally {
    sendControlBusy.value = false
  }
}

async function confirmRestartSend() {
  const c = restartConfirmCampaign.value
  if (!c || !canRestartSend(c) || sendControlBusy.value) return
  sendControlBusy.value = true
  try {
    const { poll } = await restartSend(c)
    restartConfirmCampaign.value = null
    if (!poll) return
    const campaignId = c.id
    startSendStatusPolling(campaignId, async (res) => {
      const name = campaigns.value.find((x) => x.id === campaignId)?.name || 'campaign'
      await nextTick()
      sendSuccessSummary.value = {
        campaignName: name,
        sent: res.sent,
        failed: res.failed,
        campaignStatus: res.campaignStatus
      }
    })
  } finally {
    sendControlBusy.value = false
  }
}

async function onSendModalControl(detail: {
  action: 'pause' | 'stop' | 'resume' | 'restart'
  poll?: boolean
}) {
  await store.fetchCampaigns({ force: true })
  if ((detail.action === 'resume' || detail.action === 'restart') && detail.poll && sendingCampaignId.value) {
    const campaignId = sendingCampaignId.value
    startSendStatusPolling(campaignId, async (res) => {
      const name = campaigns.value.find((x) => x.id === campaignId)?.name || 'campaign'
      await nextTick()
      sendSuccessSummary.value = {
        campaignName: name,
        sent: res.sent,
        failed: res.failed,
        campaignStatus: res.campaignStatus
      }
    })
  }
}

async function handleSend(c: Campaign) {
  if (!canSendNow(c)) return
  const { poll } = await store.sendCampaign(c)
  if (!poll) return
  const campaignId = c.id
  startSendStatusPolling(campaignId, async (res) => {
    const name = campaigns.value.find((x) => x.id === campaignId)?.name || 'campaign'
    await nextTick()
    sendSuccessSummary.value = {
      campaignName: name,
      sent: res.sent,
      failed: res.failed,
      campaignStatus: res.campaignStatus
    }
  })
}

function openDeleteModal(c: Campaign) {
  campaignToDelete.value = c
}

const deleteConfirmLoading = ref(false)

function cancelDeleteModal() {
  if (deleteConfirmLoading.value) return
  campaignToDelete.value = null
}

function cancelDuplicateModal() {
  if (duplicateConfirmLoading.value) return
  campaignToDuplicate.value = null
}

async function confirmDelete() {
  const c = campaignToDelete.value
  if (!c || deleteConfirmLoading.value) return
  deleteConfirmLoading.value = true
  try {
    const ok = await store.deleteCampaign(c)
    if (!ok) {
      toast.error(CAMPAIGN_DELETE_ERROR_FALLBACK)
      return
    }
    campaignToDelete.value = null
    toast.success(CAMPAIGN_DELETE_SUCCESS)
  } catch (e: unknown) {
    const msg =
      e && typeof e === 'object' && 'data' in e
        ? (e as { data?: { message?: string } }).data?.message
        : e instanceof Error
          ? e.message
          : CAMPAIGN_DELETE_ERROR_FALLBACK
    toast.error(typeof msg === 'string' ? msg : CAMPAIGN_DELETE_ERROR_FALLBACK)
  } finally {
    deleteConfirmLoading.value = false
  }
}

function canDuplicateCampaign(c: Campaign): boolean {
  return c.status === 'Sent' || c.status === 'Failed'
}

function openDuplicateModal(c: Campaign) {
  campaignToDuplicate.value = c
}

const duplicateConfirmLoading = ref(false)

async function confirmDuplicate() {
  const c = campaignToDuplicate.value
  if (!c || duplicateConfirmLoading.value) return
  duplicateConfirmLoading.value = true
  try {
    const newId = await store.duplicateCampaign(c)
    campaignToDuplicate.value = null
    if (newId) await navigateTo(`/tenant/campaigns/edit/${newId}`)
  } finally {
    duplicateConfirmLoading.value = false
  }
}

function closeSendSuccessModal() {
  sendSuccessSummary.value = null
}

function openScheduleModal(c: Campaign) {
  campaignToSchedule.value = c
  scheduleError.value = ''
  scheduleLocal.value = initialScheduleDatetimeLocal(c.scheduledAt)
}

function closeScheduleModal() {
  campaignToSchedule.value = null
  scheduleError.value = ''
}

async function confirmScheduleFromList() {
  const c = campaignToSchedule.value
  if (!c) return
  scheduleError.value = ''
  const parsed = new Date(scheduleLocal.value)
  if (Number.isNaN(parsed.getTime())) {
    scheduleError.value = 'Pick a valid date and time.'
    return
  }
  scheduleBusy.value = true
  try {
    const scheduledIso = parsed.toISOString()
    await marketingApi.scheduleCampaignSend(c.id, scheduledIso)
    const now = new Date().toISOString()
    store.upsertCampaignInList({
      ...c,
      status: 'Scheduled',
      scheduledAt: scheduledIso,
      updatedAt: now
    })
    store.patchCampaignDetailCache(c.id, {
      status: 'Scheduled',
      scheduledAt: scheduledIso,
      updatedAt: now
    })
    campaignToSchedule.value = null
    toast.success(CAMPAIGN_SCHEDULE_SUCCESS)
    await store.fetchCampaigns({ force: true })
  } catch (e: unknown) {
    const msg =
      e && typeof e === 'object' && 'data' in e
        ? (e as { data?: { message?: string } }).data?.message
        : e instanceof Error
          ? e.message
          : CAMPAIGN_SCHEDULE_FAIL_SCHEDULE
    const message = typeof msg === 'string' ? msg : CAMPAIGN_SCHEDULE_FAIL_SCHEDULE
    scheduleError.value = message
    toast.error(message)
  } finally {
    scheduleBusy.value = false
  }
}

function openUnscheduleModal(c: Campaign) {
  if (!canCancelScheduledSend(c) || scheduleBusy.value) return
  campaignToUnschedule.value = c
}

function cancelUnscheduleModal() {
  if (scheduleBusy.value) return
  campaignToUnschedule.value = null
}

async function confirmUnschedule() {
  const c = campaignToUnschedule.value
  if (!c || scheduleBusy.value) return
  scheduleBusy.value = true
  try {
    await marketingApi.unscheduleCampaignSend(c.id)
    const now = new Date().toISOString()
    store.upsertCampaignInList({
      ...c,
      status: 'Draft',
      scheduledAt: undefined,
      updatedAt: now
    })
    store.patchCampaignDetailCache(c.id, {
      status: 'Draft',
      scheduledAt: undefined,
      updatedAt: now
    })
    campaignToUnschedule.value = null
    toast.success(CAMPAIGN_UNSCHEDULE_SUCCESS)
    await store.fetchCampaigns({ force: true })
  } catch (e: unknown) {
    const msg =
      e && typeof e === 'object' && 'data' in e
        ? (e as { data?: { message?: string } }).data?.message
        : e instanceof Error
          ? e.message
          : CAMPAIGN_UNSCHEDULE_ERROR_FALLBACK
    toast.error(typeof msg === 'string' ? msg : CAMPAIGN_UNSCHEDULE_ERROR_FALLBACK)
  } finally {
    scheduleBusy.value = false
  }
}

/** Human-readable time until scheduled send (updates with `countdownNow`). */
function scheduleRemainingUntil(iso: string, nowMs: number): string {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const diff = t - nowMs
  if (diff <= 0) return 'Send time reached'
  const minTotal = Math.floor(diff / 60000)
  const day = Math.floor(minTotal / 1440)
  const hr = Math.floor((minTotal % 1440) / 60)
  const min = minTotal % 60
  if (day >= 1) return `in ${day} day${day === 1 ? '' : 's'}`
  if (hr >= 1) return `in ${hr} hour${hr === 1 ? '' : 's'}${min > 0 ? ` ${min} min` : ''}`
  if (min >= 1) return `in ${min} min`
  return 'in less than a minute'
}

/** Subtitle under campaign title: "Sending Apr 7 • 2:16 AM", "Sent Apr 6", etc. */
function campaignSubtitle(c: Campaign, nowMs: number): string {
  if (c.status === 'Scheduled' && c.scheduledAt) {
    const d = new Date(c.scheduledAt)
    if (Number.isNaN(d.getTime())) return 'Scheduled'
    const md = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    const t = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    const when = `Sending ${md} • ${t}`
    const rem = scheduleRemainingUntil(c.scheduledAt, nowMs)
    return rem && rem !== 'Send time reached' ? `${when} • ${rem}` : when
  }
  if (c.status === 'Sent') {
    const raw = c.updatedAt || c.createdAt
    if (!raw) return 'Sent'
    const d = new Date(raw)
    const md = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    return `Sent ${md}`
  }
  if (c.status === 'Sending') {
    return 'Sending in progress'
  }
  if (c.status === 'Paused') {
    return 'Paused — resume pending recipients or send again to everyone'
  }
  if (c.status === 'Stopped') {
    return 'Stopped — resume pending recipients or send again to everyone'
  }
  if (c.status === 'Failed') {
    const raw = c.updatedAt || c.createdAt
    if (!raw) return 'Failed'
    const d = new Date(raw)
    const md = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    return `Failed ${md}`
  }
  if (c.createdAt) {
    const d = new Date(c.createdAt)
    const md = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    return `Created ${md}`
  }
  return 'Draft'
}

const countdownNow = ref(Date.now())
let countdownInterval: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  countdownInterval = setInterval(() => {
    countdownNow.value = Date.now()
  }, 30000)
})

onUnmounted(() => {
  if (countdownInterval) clearInterval(countdownInterval)
})
</script>

<template>
  <div
    v-if="canUseCampaigns"
    class="mx-auto w-full min-w-0 max-w-6xl space-y-6 overflow-x-hidden antialiased sm:space-y-8"
  >
    <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="min-w-0 space-y-1">
        <p class="page-eyebrow">Outreach</p>
        <h1 class="page-title">
          Campaigns
        </h1>
        <p class="page-lead max-w-2xl sm:text-[0.9375rem] sm:leading-relaxed">
          Create sends, track draft and delivery status, and manage campaigns from one place.
        </p>
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2 self-start">
        <button
          v-if="hasSendingCampaigns"
          type="button"
          class="inline-flex items-center gap-2 rounded-xl border border-red-200/90 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-900 shadow-sm transition-colors hover:bg-red-100/90 disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="sendControlBusy"
          @click="stopAllConfirmOpen = true"
        >
          Stop all sends
        </button>
        <NuxtLink
          to="/tenant/campaigns/compare"
          class="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm transition-colors hover:bg-zinc-50"
        >
          Compare
        </NuxtLink>
        <NuxtLink
          to="/tenant/campaigns/add"
          class="btn-cta group"
        >
          <svg class="h-4 w-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          Create campaign
        </NuxtLink>
        <TenantRefreshIconButton
          label="Refresh campaigns"
          :pending="campaignsIndexPending"
          @click="() => refreshCampaigns()"
        />
      </div>
    </header>

    <div
      v-if="sendError && !sendingCampaignId"
      class="flex flex-col gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-4 py-4 text-sm text-amber-950 shadow-sm sm:flex-row sm:items-start sm:gap-3.5 sm:px-5"
      role="alert"
    >
      <div class="flex min-w-0 flex-1 items-start gap-3">
        <div class="mt-0.5 shrink-0 text-amber-600">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
        </div>
        <span class="min-w-0 flex-1 leading-relaxed">{{ sendError }}</span>
      </div>
      <button
        type="button"
        class="shrink-0 self-start rounded-lg px-2.5 py-1 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100/90 sm:self-center"
        @click="closeSendModal()"
      >
        Dismiss
      </button>
    </div>

    <div
      v-if="campaignsIndexPending"
      class="animate-pulse space-y-5"
      aria-busy="true"
      aria-label="Loading campaigns"
    >
      <div class="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-3">
        <div class="h-11 w-full flex-1 rounded-xl bg-slate-200/80" />
        <div class="h-11 w-full shrink-0 rounded-xl bg-slate-200/80 sm:w-[11rem]" />
      </div>
      <div
        v-for="n in 5"
        :key="n"
        class="rounded-card border border-slate-200 bg-white px-4 py-4 shadow-card sm:px-6 sm:py-5"
      >
        <div class="flex items-start gap-3 sm:gap-4">
          <div class="min-w-0 flex-1 space-y-3">
            <div class="flex flex-wrap items-center gap-2">
              <div class="h-5 w-48 max-w-[70%] rounded-md bg-slate-200/90 sm:w-64" />
              <div class="h-5 w-16 rounded-full bg-slate-200/90" />
            </div>
            <div class="h-4 w-40 rounded bg-slate-200/90" />
          </div>
          <div class="flex shrink-0 gap-1">
            <div class="h-9 w-9 rounded-lg bg-slate-200/90" />
            <div class="h-9 w-9 rounded-lg bg-slate-200/90" />
          </div>
        </div>
      </div>
      <div
        class="flex h-14 items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/60 px-4 shadow-sm sm:px-6"
      >
        <div class="h-4 w-32 rounded bg-slate-200/90" />
        <div class="flex gap-2">
          <div class="h-9 w-20 rounded-xl bg-slate-200/90" />
          <div class="h-9 w-24 rounded-xl bg-slate-200/90" />
        </div>
      </div>
    </div>

    <template v-else>
    <div class="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-stretch">
      <div class="relative min-w-0 w-full sm:flex-1 sm:max-w-lg">
        <label class="sr-only" for="campaigns-search">Search campaigns</label>
        <svg
          class="pointer-events-none absolute left-3.5 top-1/2 h-[1.125rem] w-[1.125rem] -translate-y-1/2 text-slate-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          id="campaigns-search"
          v-model="searchQuery"
          type="search"
          autocomplete="off"
          placeholder="Search campaigns…"
          class="input !rounded-input-lg bg-slate-50 py-3 pl-11 pr-4 focus:bg-white sm:py-3.5 sm:text-[0.9375rem]"
        >
      </div>
      <TenantFilterSelect
        id="campaigns-status-filter"
        v-model="statusFilter"
        label="Filter by status"
        :options="statusFilterSelectOptions"
        class="w-full shrink-0 sm:w-[11rem]"
      />
    </div>

    <div
      v-if="!filteredCampaigns.length"
      class="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-14 text-center shadow-sm shadow-slate-900/[0.03] sm:px-6 sm:py-20"
    >
      <div
        class="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 ring-1 ring-primary-100"
      >
        <svg class="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      </div>
      <h3 class="mt-6 text-lg font-semibold tracking-tight text-slate-900">
        {{ campaigns.length ? 'No matching campaigns' : 'No campaigns yet' }}
      </h3>
      <p class="mt-2.5 max-w-sm text-sm leading-relaxed text-slate-500 sm:text-[0.9375rem]">
        {{ campaigns.length ? 'Try a different search or status filter.' : 'Create your first campaign to start sending email.' }}
      </p>
      <NuxtLink
        v-if="!campaigns.length"
        to="/tenant/campaigns/add"
        class="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 sm:w-auto"
      >
        Create campaign
        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
        </svg>
      </NuxtLink>
    </div>

    <div v-else class="space-y-4 sm:space-y-5">
      <article
        v-for="c in paginatedCampaigns"
        :key="c.id"
        class="rounded-2xl border border-slate-200/80 bg-white px-4 py-4 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-[border-color,box-shadow] hover:border-primary-200/80 hover:shadow-md hover:shadow-slate-900/[0.06] sm:px-6 sm:py-5"
      >
        <NuxtLink
          :to="`/tenant/campaigns/${c.id}`"
          class="block min-w-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-500/35 focus-visible:ring-offset-2"
        >
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="min-w-0 truncate text-[15px] font-semibold leading-snug text-slate-900 sm:text-base">
              {{ c.name || 'Untitled' }}
            </h2>
            <span
              class="inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset"
              :class="{
                'bg-amber-50 text-amber-700 ring-amber-200/80': c.status === 'Draft',
                'bg-sky-50 text-sky-700 ring-sky-200/80': c.status === 'Scheduled' || c.status === 'Sending',
                'bg-violet-50 text-violet-700 ring-violet-200/80': c.status === 'Paused',
                'bg-orange-50 text-orange-700 ring-orange-200/80': c.status === 'Stopped',
                'bg-emerald-50 text-emerald-700 ring-emerald-200/80': c.status === 'Sent',
                'bg-red-50 text-red-700 ring-red-200/80': c.status === 'Failed',
                'bg-slate-100 text-slate-600 ring-slate-200/80': !['Draft','Scheduled','Sending','Sent','Failed'].includes(c.status),
              }"
            >
              {{ c.status }}
            </span>
          </div>
          <p class="mt-1.5 line-clamp-2 text-sm text-slate-500 sm:line-clamp-none">
            {{ campaignSubtitle(c, countdownNow) }}
          </p>
        </NuxtLink>
        <div class="mt-3 flex flex-wrap items-center gap-0.5 border-t border-slate-100 pt-3 sm:mt-4">
          <NuxtLink
            v-if="c.status === 'Draft'"
            :to="`/tenant/campaigns/edit/${c.id}`"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-primary-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-primary-500/25"
            title="Edit campaign"
            aria-label="Edit campaign"
            @click.stop
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </NuxtLink>
          <button
            v-if="canStopSend(c)"
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-red-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-red-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="sendControlBusy"
            title="Stop send"
            @click.stop="handleStop(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
            </svg>
          </button>
          <button
            v-if="canResumeSend(c)"
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline focus-visible:ring-2 focus-visible:ring-primary-500/30 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="sendControlBusy || !!sendingCampaignId"
            title="Resume pending recipients"
            @click.stop="openResumeConfirm(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
          <button
            v-if="canRestartSend(c)"
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-primary-600 transition-colors hover:bg-primary-50 hover:text-primary-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-primary-500/30 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="sendControlBusy || !!sendingCampaignId"
            title="Send again to everyone"
            @click.stop="openRestartConfirm(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button
            v-if="canSendDraft(c)"
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-primary-50 hover:text-primary-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-primary-500/30 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!!sendingCampaignId || scheduleBusy"
            title="Send campaign"
            @click.stop="handleSend(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
          <button
            v-if="canSendScheduled(c)"
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-primary-600 transition-colors hover:bg-primary-50 hover:text-primary-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-primary-500/30 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!!sendingCampaignId || scheduleBusy"
            title="Send now"
            @click.stop="handleSend(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
          <button
            v-if="canScheduleDraft(c)"
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-sky-50 hover:text-sky-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-sky-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!!sendingCampaignId || scheduleBusy"
            title="Schedule send"
            @click.stop="openScheduleModal(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
          <button
            v-if="canCancelScheduledSend(c)"
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-amber-600 transition-colors hover:bg-amber-50 hover:text-amber-800 focus-visible:outline focus-visible:ring-2 focus-visible:ring-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="scheduleBusy"
            title="Cancel scheduled send"
            @click.stop="openUnscheduleModal(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <button
            v-if="canDuplicateCampaign(c)"
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline focus-visible:ring-2 focus-visible:ring-primary-500/25"
            title="Duplicate campaign"
            @click.stop="openDuplicateModal(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </button>
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:ring-2 focus-visible:ring-red-500/30"
            title="Delete campaign"
            @click.stop="openDeleteModal(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-primary-700 focus-visible:outline focus-visible:ring-2 focus-visible:ring-primary-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="fullPreviewLoading"
            :title="fullPreviewActionTitle"
            :aria-label="fullPreviewAriaLabel"
            :aria-busy="isPreviewLoadingFor(c.id)"
            @click.stop="openFullPreview(c)"
          >
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </button>
        </div>
      </article>

      <div
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 px-4 py-3.5 shadow-sm shadow-slate-900/[0.03] sm:gap-4 sm:px-6 sm:py-4"
      >
        <p class="min-w-0 text-xs tabular-nums text-slate-500 sm:text-sm">
          <span class="font-semibold text-slate-800">{{ paginationMeta.from }}–{{ paginationMeta.to }}</span>
          <span class="text-slate-300"> / </span>
          <span>{{ paginationMeta.total.toLocaleString() }}</span>
        </p>
        <nav
          class="flex shrink-0 items-center gap-1 sm:gap-1.5"
          aria-label="Campaigns pagination"
        >
          <button
            type="button"
            class="inline-flex h-9 min-w-[4.25rem] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 shadow-sm shadow-slate-900/[0.04] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:pointer-events-none disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none sm:h-auto sm:min-w-[5.5rem] sm:rounded-xl sm:px-3.5 sm:py-2.5 sm:text-[0.8125rem]"
            :disabled="currentPage === 1"
            @click="currentPage -= 1"
          >
            <span class="sm:hidden">Prev</span>
            <span class="hidden sm:inline">Previous</span>
          </button>
          <span class="whitespace-nowrap px-1 text-center text-xs font-medium tabular-nums text-slate-500 sm:min-w-[6.5rem] sm:text-[0.8125rem]">
            <span class="sm:hidden">{{ currentPage }}/{{ totalPages }}</span>
            <span class="hidden sm:inline">Page {{ currentPage }} / {{ totalPages }}</span>
          </span>
          <button
            type="button"
            class="inline-flex h-9 min-w-[4.25rem] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 shadow-sm shadow-slate-900/[0.04] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:pointer-events-none disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:shadow-none sm:h-auto sm:min-w-[5.5rem] sm:rounded-xl sm:px-3.5 sm:py-2.5 sm:text-[0.8125rem]"
            :disabled="currentPage === totalPages"
            @click="currentPage += 1"
          >
            Next
          </button>
        </nav>
      </div>
    </div>
    </template>

    <!-- Delete confirmation modal -->
    <ClientConfirmationModal
      :open="!!campaignToDelete"
      title="Delete campaign"
      :message="deleteModalMessage"
      confirm-text="Delete"
      variant="danger"
      :confirm-loading="deleteConfirmLoading"
      @confirm="confirmDelete"
      @cancel="cancelDeleteModal"
    />

    <!-- Duplicate confirmation modal -->
    <ClientConfirmationModal
      :open="!!campaignToDuplicate"
      title="Duplicate campaign"
      :message="duplicateModalMessage"
      confirm-text="Duplicate"
      :confirm-loading="duplicateConfirmLoading"
      @confirm="confirmDuplicate"
      @cancel="cancelDuplicateModal"
    />

    <ClientConfirmationModal
      :open="!!campaignToUnschedule"
      :title="CAMPAIGN_UNSCHEDULE_CONFIRM_TITLE"
      :message="unscheduleModalMessage"
      confirm-text="Cancel send"
      variant="danger"
      :confirm-loading="scheduleBusy"
      @confirm="confirmUnschedule"
      @cancel="cancelUnscheduleModal"
    />

    <ClientConfirmationModal
      :open="stopAllConfirmOpen"
      title="Stop all active sends"
      message="Stop every campaign that is currently sending? Unsent emails will be kept so you can resume pending recipients or send again later."
      confirm-text="Stop all"
      variant="danger"
      :confirm-loading="sendControlBusy"
      @confirm="confirmStopAll"
      @cancel="stopAllConfirmOpen = false"
    />

    <ClientConfirmationModal
      :open="!!resumeConfirmCampaign"
      title="Resume send?"
      message="Continue sending only to remaining pending recipients. People who already received this campaign will not be emailed again."
      confirm-text="Resume"
      variant="primary"
      :confirm-loading="sendControlBusy"
      @confirm="confirmResumeSend"
      @cancel="resumeConfirmCampaign = null"
    />

    <ClientConfirmationModal
      :open="!!restartConfirmCampaign"
      title="Send again?"
      message="Start over and send this campaign again to everyone, including recipients who already received it."
      confirm-text="Send again"
      variant="primary"
      :confirm-loading="sendControlBusy"
      @confirm="confirmRestartSend"
      @cancel="restartConfirmCampaign = null"
    />

    <ClientSendProgressModal
      :open="!!sendingCampaignId"
      :campaign-id="sendingCampaignId"
      :campaign-name="campaigns.find((x) => x.id === sendingCampaignId)?.name || 'campaign'"
      :send-error="sendError"
      :send-progress="sendProgress"
      @close="dismissSendModal"
      @send-control="onSendModalControl"
    />

    <ClientSendSuccessModal
      :open="!!sendSuccessSummary"
      :campaign-name="sendSuccessSummary?.campaignName ?? ''"
      :sent="sendSuccessSummary?.sent ?? 0"
      :failed="sendSuccessSummary?.failed ?? 0"
      :campaign-status="sendSuccessSummary?.campaignStatus ?? ''"
      @close="closeSendSuccessModal"
    />

    <TenantEmailTemplatePreviewModal
      :open="fullPreviewOpen"
      :name="fullPreviewName"
      :subject="fullPreviewSubject"
      :html="fullPreviewHtml"
      @close="closeFullPreview"
    />

    <Teleport to="body">
      <div
        v-if="campaignToSchedule"
        class="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-campaign-list-title"
      >
        <div
          class="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          aria-hidden="true"
          @click="closeScheduleModal"
        />
        <div
          class="relative w-full max-w-md rounded-t-2xl border border-slate-200/80 bg-white p-5 shadow-2xl shadow-slate-900/20 ring-1 ring-slate-900/[0.04] sm:rounded-2xl sm:p-6"
        >
          <h2 id="schedule-campaign-list-title" class="text-lg font-semibold text-slate-900">
            Schedule send
          </h2>
          <p class="mt-1 truncate text-sm text-slate-600" :title="campaignToSchedule.name">
            {{ campaignToSchedule.name || 'Untitled' }}
          </p>
          <label class="mt-4 block text-sm font-medium text-slate-700" for="schedule-list-datetime">
            Date &amp; time
          </label>
          <input
            id="schedule-list-datetime"
            v-model="scheduleLocal"
            type="datetime-local"
            class="mt-2 w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          >
          <p v-if="scheduleError" class="mt-3 text-sm text-red-600" role="alert">
            {{ scheduleError }}
          </p>
          <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              class="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 sm:w-auto"
              :disabled="scheduleBusy"
              @click="closeScheduleModal"
            >
              Cancel
            </button>
            <button
              type="button"
              class="w-full rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 disabled:opacity-50 sm:w-auto"
              :disabled="scheduleBusy"
              @click="confirmScheduleFromList"
            >
              {{ scheduleBusy ? 'Saving…' : 'Schedule' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
