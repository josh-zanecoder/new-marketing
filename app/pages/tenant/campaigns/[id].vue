<script setup lang="ts">
import { storeToRefs } from 'pinia'
import type { Campaign } from '~/types/campaign'
import { useCampaignStore } from '~/store/campaignStore'
import type { TenantCampaignDetail } from '~/composables/useTenantMarketingApi'
import type TenantBrevoCampaignSmtpStatsPanel from '~/components/tenant/BrevoCampaignSmtpStatsPanel.vue'
import type TenantBrevoTrackingEventsPanel from '~/components/tenant/BrevoTrackingEventsPanel.vue'
import { mergeMustacheTemplate } from '~~/shared/utils/emailTemplateMerge'
import { campaignSenderDisplayName } from '~~/shared/campaignSenderDisplayName'
import {
  CAMPAIGN_SCHEDULE_ERROR_INVALID,
  validateCampaignScheduleWhen
} from '~~/shared/campaignScheduleTime'
import {
  CAMPAIGN_SCHEDULE_FAIL_RESCHEDULE,
  CAMPAIGN_SCHEDULE_FAIL_SCHEDULE,
  CAMPAIGN_SCHEDULE_SUCCESS
} from '~~/shared/campaignScheduleWizardCopy'
import {
  CAMPAIGN_UNSCHEDULE_ERROR_FALLBACK,
  CAMPAIGN_UNSCHEDULE_SUCCESS
} from '~~/shared/campaignUnscheduleCopy'
import { initialScheduleDatetimeLocal } from '~~/shared/datetimeLocal'

const router = useRouter()
const route = useRoute()
const campaignStore = useCampaignStore()
const { sendingCampaignId, sendError, sendStatus } = storeToRefs(campaignStore)
const marketingApi = useTenantMarketingApi()
const toast = useAppToast()
const {
  sessionUser,
  allowTenantCampaigns,
  allowTenantCtaClickTracking,
  allowTenantAdvancedRecipientFiltering,
  loaded: tenantMeLoaded,
  loadDefaultCampaignSender
} = useDefaultCampaignSender()
const loSignaturePreview = useCampaignLoEmailSignaturePreview()
void loadDefaultCampaignSender()
void loSignaturePreview.ensureLoEmailSignatureConfig()

// Default ON: show while flags load (ref starts true). Redirect only after load says off.
const canUseCampaigns = computed(() => allowTenantCampaigns.value !== false)

watch(
  [tenantMeLoaded, allowTenantCampaigns],
  ([loaded, allowed]) => {
    if (!loaded) return
    if (allowed === false) {
      void router.replace('/tenant/dashboard')
    }
  },
  { immediate: true }
)

const {
  canSendDraft,
  canSendScheduled,
  canSendNow,
  canScheduleDraft,
  canRescheduleScheduled,
  canCancelScheduledSend,
  canStopSend,
  canResumeSend,
  canRestartSend,
  sendProgress,
  buildCampaignSendProgress,
  resolveCampaignSendProgress,
  countCampaignRecipientDeliveryStatuses,
  startSendStatusPolling,
  resumeSendStatusPolling,
  stopSendPolling,
  isSendPolling,
  closeSendModal,
  dismissSendModal,
  openSendModal,
  stopSend,
  resumeSend,
  restartSend
} = useCampaignSendFlow()
const id = route.params.id as string
const sendControlBusy = ref(false)
const resumeConfirmOpen = ref(false)
const restartConfirmOpen = ref(false)

const campaignStatsPanelRef = ref<InstanceType<typeof TenantBrevoCampaignSmtpStatsPanel> | null>(
  null
)
const campaignTrackingPanelRef = ref<InstanceType<typeof TenantBrevoTrackingEventsPanel> | null>(
  null
)

const campaignStatsPending = computed(
  () =>
    unref(campaignStatsPanelRef.value?.pending as boolean | Ref<boolean> | undefined) ?? false
)
const campaignLogsPending = computed(
  () =>
    unref(campaignTrackingPanelRef.value?.pending as boolean | Ref<boolean> | undefined) ?? false
)

function onRefreshCampaignStats() {
  void campaignStatsPanelRef.value?.refresh?.()
}

function onDeepRefreshCampaignStats() {
  void campaignStatsPanelRef.value?.deepRefresh?.()
}

function onRefreshCampaignLogs() {
  void campaignTrackingPanelRef.value?.refresh?.()
}

const cachedDetail = campaignStore.getCampaignDetailCache(id)
const detailAsync = useAsyncData(
  `tenant-campaign-${id}`,
  async () => {
    const res = await marketingApi.fetchCampaignById(id)
    campaignStore.setCampaignDetailCache(id, res.campaign)
    return res
  },
  cachedDetail ? { default: () => ({ campaign: cachedDetail }) } : {}
)
const mergeAsync = useAsyncData(`email-merge-root-${id}`, async () => ({
  mergeRoot: await marketingApi.fetchEmailMergeContextOrEmpty({ campaignId: id })
}))

const { data, error, pending, refresh } = detailAsync
const { data: mergeRootPayload } = mergeAsync

const campaign = computed((): TenantCampaignDetail | null => data.value?.campaign ?? null)

const senderOverviewLabel = computed(() => {
  const c = campaign.value
  if (!c) return ''
  return campaignSenderDisplayName({
    senderMode: c.senderMode,
    sender: c.sender,
    replyTo: c.replyTo,
    mergeUserSnapshot: c.mergeUserSnapshot,
    sessionUser: sessionUser.value
  })
})

const isScheduledCampaign = computed(
  () => campaign.value?.status === 'Scheduled' && !!campaign.value?.scheduledAt
)

const campaignForSend = computed((): Campaign | null => {
  const c = campaign.value
  if (!c) return null
  return {
    id: c.id,
    name: c.name,
    sender: c.sender,
    recipientsType: c.recipientsType,
    recipientsListId: c.recipientsListId,
    subject: c.subject,
    status: c.status,
    recipients: c.recipients ?? [],
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    scheduledAt: c.scheduledAt
  }
})

const sendSuccessSummary = ref<{
  campaignName: string
  sent: number
  failed: number
  campaignStatus: string
} | null>(null)

async function onSendPollingComplete(res: { sent: number; failed: number; campaignStatus: string }) {
  const name = campaign.value?.name || 'campaign'
  await refresh()
  await campaignStore.fetchCampaigns()
  await nextTick()
  sendSuccessSummary.value = {
    campaignName: name,
    sent: res.sent,
    failed: res.failed,
    campaignStatus: res.campaignStatus
  }
}

/** Refresh detail ledger while Sending so recipient badges/counts catch up without a manual reload. */
let detailSendRefreshTimer: ReturnType<typeof setInterval> | null = null

function stopDetailSendRefresh() {
  if (detailSendRefreshTimer) {
    clearInterval(detailSendRefreshTimer)
    detailSendRefreshTimer = null
  }
}

function startDetailSendRefresh() {
  if (!import.meta.client) return
  stopDetailSendRefresh()
  detailSendRefreshTimer = setInterval(() => {
    if (campaign.value?.status !== 'Sending') {
      stopDetailSendRefresh()
      return
    }
    void refresh()
  }, 5000)
}

const {
  open: testEmailModalOpen,
  recipient: testEmailRecipient,
  sending: testEmailSending,
  error: testEmailError,
  successModalOpen: testEmailSuccessModalOpen,
  sentToRecipient: testEmailSentToRecipient,
  openModal: openTestEmailModal,
  closeModal: closeTestEmailModal,
  closeSuccessModal: closeTestEmailSuccessModal,
  sendForCampaign: sendTestEmailForCampaign
} = useCampaignTestEmail()

const canSendTestEmail = computed(
  () => !!campaign.value?.templateHtml?.trim() && !!campaign.value?.subject?.trim()
)

function handleOpenTestEmailModal() {
  openTestEmailModal(campaign.value?.sender?.email)
}

async function submitTestEmail() {
  if (!campaign.value?.id) return
  await sendTestEmailForCampaign(campaign.value.id)
}

async function handleSend() {
  const c = campaignForSend.value
  if (!c || !canSendNow(c)) return
  const { poll } = await campaignStore.sendCampaign(c)
  if (!poll) return
  startSendStatusPolling(c.id, onSendPollingComplete)
}

/* ---- Confirmation before Send / Schedule (Advanced Recipient Filtering only) ---- */
const sendConfirmOpen = ref(false)
const sendConfirmMode = ref<'send' | 'schedule'>('send')

const sendConfirmScheduledLabel = computed(() => {
  const when = new Date(scheduleLocal.value)
  if (Number.isNaN(when.getTime())) return ''
  return when.toLocaleString([], { dateStyle: 'full', timeStyle: 'short' })
})

/** Recipients of the saved campaign (filter-built audiences are their live list membership). */
async function loadConfirmRecipientsPage(args: { page: number, limit: number, search: string }) {
  const all = (campaign.value?.recipients ?? [])
    .map((r, index) => ({
      id: r.contactId || `${r.email}-${index}`,
      name: r.name?.trim() || r.email,
      email: r.email
    }))
    .filter((r) => !!r.email)
  const q = args.search.toLowerCase()
  const matched = q
    ? all.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
    : all
  const from = (args.page - 1) * args.limit
  return { total: matched.length, contacts: matched.slice(from, from + args.limit) }
}

function handleSendClick() {
  if (!allowTenantAdvancedRecipientFiltering.value) return void handleSend()
  const c = campaignForSend.value
  if (!c || !canSendNow(c)) return
  sendConfirmMode.value = 'send'
  sendConfirmOpen.value = true
}

function handleScheduleClick() {
  if (!allowTenantAdvancedRecipientFiltering.value) return void confirmSchedule()
  const c = campaignForSend.value
  if (!c) return
  const isReschedule = scheduleModalMode.value === 'reschedule'
  if (isReschedule ? !canRescheduleScheduled(c) : !canScheduleDraft(c)) return
  scheduleError.value = ''
  const validated = validateCampaignScheduleWhen(new Date(scheduleLocal.value))
  if (!validated.ok) {
    scheduleError.value =
      validated.message === CAMPAIGN_SCHEDULE_ERROR_INVALID
        ? CAMPAIGN_SCHEDULE_ERROR_INVALID
        : validated.message
    return
  }
  sendConfirmMode.value = 'schedule'
  sendConfirmOpen.value = true
}

async function onSendConfirmed() {
  const mode = sendConfirmMode.value
  sendConfirmOpen.value = false
  if (mode === 'schedule') await confirmSchedule()
  else await handleSend()
}

async function handleStopSend() {
  const c = campaignForSend.value
  if (!c || !canStopSend(c) || sendControlBusy.value) return
  sendControlBusy.value = true
  try {
    const ok = await stopSend(c)
    if (ok) await refresh()
  } finally {
    sendControlBusy.value = false
  }
}

function openResumeConfirm() {
  if (!campaignForSend.value || !canResumeSend(campaignForSend.value) || sendControlBusy.value) return
  resumeConfirmOpen.value = true
}

function openRestartConfirm() {
  if (!campaignForSend.value || !canRestartSend(campaignForSend.value) || sendControlBusy.value) return
  restartConfirmOpen.value = true
}

async function confirmResumeSend() {
  const c = campaignForSend.value
  if (!c || !canResumeSend(c) || sendControlBusy.value) return
  sendControlBusy.value = true
  try {
    const { poll } = await resumeSend(c)
    resumeConfirmOpen.value = false
    if (!poll) return
    startSendStatusPolling(c.id, onSendPollingComplete)
    await refresh()
  } finally {
    sendControlBusy.value = false
  }
}

async function confirmRestartSend() {
  const c = campaignForSend.value
  if (!c || !canRestartSend(c) || sendControlBusy.value) return
  sendControlBusy.value = true
  try {
    const { poll } = await restartSend(c)
    restartConfirmOpen.value = false
    if (!poll) return
    startSendStatusPolling(c.id, onSendPollingComplete)
    await refresh()
  } finally {
    sendControlBusy.value = false
  }
}

async function loadPausedProgress() {
  const c = campaign.value
  if (!c || (c.status !== 'Paused' && c.status !== 'Stopped')) return
  try {
    const res = await marketingApi.fetchSendCampaignStatus(id)
    campaignStore.setSendStatus({ ...res, campaignId: id })
  } catch {
    // ignore
  }
}

watch(
  () => campaign.value?.status,
  (status) => {
    if (status === 'Sending') {
      tryResumeSendPolling()
      startDetailSendRefresh()
    } else {
      stopDetailSendRefresh()
      if (status === 'Sent' || status === 'Failed') {
        campaignStore.releaseSendUiIfCampaignComplete(id, status)
      }
    }
    if (status === 'Paused' || status === 'Stopped') void loadPausedProgress()
  }
)

onMounted(() => {
  tryResumeSendPolling()
  void loadPausedProgress()
  if (campaign.value?.status === 'Sending') startDetailSendRefresh()
  if (campaign.value?.status === 'Sent' || campaign.value?.status === 'Failed') {
    campaignStore.releaseSendUiIfCampaignComplete(id, campaign.value.status)
  }
})

onBeforeUnmount(() => {
  stopDetailSendRefresh()
})

const sendProgressModalOpen = computed(() => sendingCampaignId.value === id)

const recipientDeliveryCounts = computed(() =>
  countCampaignRecipientDeliveryStatuses(campaign.value?.recipients)
)

const detailSendProgress = computed(() => {
  const c = campaign.value
  if (!c) return buildCampaignSendProgress(sendStatus.value, id)
  return resolveCampaignSendProgress({
    campaignId: id,
    campaignStatus: c.status,
    recipients: c.recipients,
    poll: sendStatus.value
  })
})

/** Inline live progress when modal is dismissed (send-now or scheduled background send). */
const showDetailSendProgress = computed(() => {
  if (sendProgressModalOpen.value) return false
  const status = campaign.value?.status
  if (status === 'Sending') return true
  if ((status === 'Paused' || status === 'Stopped') && detailSendProgress.value) return true
  return !!detailSendProgress.value && !detailSendProgress.value.done
})

const detailSendProgressLabel = computed(() => {
  const status = campaign.value?.status
  if (status === 'Paused') return 'Send paused'
  if (status === 'Stopped') return 'Send stopped'
  if (isSendPolling(id) || status === 'Sending') return 'Send in progress'
  return 'Scheduled send in progress'
})

function openDetailSendReport() {
  openSendModal(id)
}

async function onSendModalControl(detail: {
  action: 'pause' | 'stop' | 'resume' | 'restart'
  poll?: boolean
}) {
  await refresh()
  if ((detail.action === 'resume' || detail.action === 'restart') && detail.poll) {
    startSendStatusPolling(id, onSendPollingComplete)
  }
  if (detail.action === 'stop' || detail.action === 'pause') {
    void loadPausedProgress()
  }
}

function tryResumeSendPolling() {
  if (!import.meta.client) return
  if (campaign.value?.status !== 'Sending') return
  // Already polling with live status — nothing to resume.
  if (isSendPolling(id) && sendStatus.value?.campaignId === id) return
  // Modal open with hydrated counts — poll loop owns updates.
  if (
    sendingCampaignId.value === id &&
    sendStatus.value?.campaignId === id &&
    isSendPolling(id)
  ) {
    return
  }
  void resumeSendStatusPolling(id, onSendPollingComplete)
}

watch(
  () => data.value?.campaign?.status,
  () => {
    if (!pending.value) tryResumeSendPolling()
  }
)

function closeSendSuccessModal() {
  sendSuccessSummary.value = null
}

const sendModalCampaignName = computed(() =>
  sendingCampaignId.value === id ? campaign.value?.name || 'campaign' : 'campaign'
)

const mergeRoot = computed(() => mergeRootPayload.value?.mergeRoot ?? {})

const previewHtml = computed(() => {
  const raw = campaign.value?.templateHtml
  if (!raw) return ''
  const merged = mergeMustacheTemplate(raw, mergeRoot.value)
  return loSignaturePreview.decoratePreviewHtml(merged, mergeRoot.value, {
    name: campaign.value?.sender?.name,
    email: campaign.value?.sender?.email
  })
})

const previewSubject = computed(() => {
  const sub = campaign.value?.subject
  if (!sub) return ''
  return mergeMustacheTemplate(sub, mergeRoot.value)
})
const previewPreviewText = computed(() => {
  const text = campaign.value?.previewText
  if (!text?.trim()) return ''
  return mergeMustacheTemplate(text, mergeRoot.value)
})
const previewTitle = computed(() => campaign.value?.name?.trim() || 'Campaign')

const showSkeleton = computed(
  () => !error.value && (pending.value || !campaign.value)
)

function formatDate(d: string) {
  if (!d) return '–'
  return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function formatScheduledDateTime(iso: string) {
  if (!iso) return '–'
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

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

const countdownNow = ref(Date.now())
let countdownInterval: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  countdownInterval = setInterval(() => {
    countdownNow.value = Date.now()
  }, 30000)
})

onBeforeUnmount(() => {
  if (!import.meta.client) return
  if (countdownInterval) {
    clearInterval(countdownInterval)
    countdownInterval = null
  }
  if (isSendPolling(id) && sendingCampaignId.value !== id) {
    stopSendPolling()
  }
})

type ScheduleModalMode = 'schedule' | 'reschedule'

const scheduleModalOpen = ref(false)
const scheduleModalMode = ref<ScheduleModalMode>('schedule')
const scheduleLocal = ref('')
const scheduleError = ref('')
const scheduleBusy = ref(false)

useMarketingScrollLock(scheduleModalOpen)

const scheduleModalTitle = computed(() =>
  scheduleModalMode.value === 'reschedule' ? 'Reschedule send' : 'Schedule send'
)
const scheduleModalDescription = computed(() =>
  scheduleModalMode.value === 'reschedule'
    ? 'Choose a new date and time for this campaign (your local time).'
    : 'Choose when this campaign should start sending (your local time).'
)
const scheduleModalConfirmLabel = computed(() =>
  scheduleBusy.value
    ? 'Saving…'
    : scheduleModalMode.value === 'reschedule'
      ? 'Save schedule'
      : 'Schedule'
)

function openScheduleModal() {
  scheduleModalMode.value = 'schedule'
  scheduleError.value = ''
  scheduleLocal.value = initialScheduleDatetimeLocal(campaignForSend.value?.scheduledAt)
  scheduleModalOpen.value = true
}

function openRescheduleModal() {
  const c = campaignForSend.value
  if (!c || !canRescheduleScheduled(c)) return
  scheduleModalMode.value = 'reschedule'
  scheduleError.value = ''
  scheduleLocal.value = initialScheduleDatetimeLocal(c.scheduledAt)
  scheduleModalOpen.value = true
}

function closeScheduleModal() {
  if (scheduleBusy.value) return
  scheduleModalOpen.value = false
  scheduleError.value = ''
}

async function confirmSchedule() {
  const c = campaignForSend.value
  if (!c) return
  const isReschedule = scheduleModalMode.value === 'reschedule'
  if (isReschedule ? !canRescheduleScheduled(c) : !canScheduleDraft(c)) return
  scheduleError.value = ''
  const parsed = new Date(scheduleLocal.value)
  const validated = validateCampaignScheduleWhen(parsed)
  if (!validated.ok) {
    scheduleError.value =
      validated.message === CAMPAIGN_SCHEDULE_ERROR_INVALID
        ? CAMPAIGN_SCHEDULE_ERROR_INVALID
        : validated.message
    return
  }
  scheduleBusy.value = true
  try {
    const scheduledIso = validated.when.toISOString()
    const res = await marketingApi.scheduleCampaignSend(c.id, scheduledIso)
    scheduleModalOpen.value = false
    const now = new Date().toISOString()
    const nextScheduledAt = res.scheduledAt ?? scheduledIso
    if (data.value?.campaign) {
      data.value = {
        campaign: {
          ...data.value.campaign,
          status: 'Scheduled',
          scheduledAt: nextScheduledAt,
          updatedAt: now
        }
      }
    }
    campaignStore.patchCampaignDetailCache(c.id, {
      status: 'Scheduled',
      scheduledAt: nextScheduledAt,
      updatedAt: now
    })
    const cached = campaignStore.getCampaignDetailCache(c.id)
    if (cached) campaignStore.upsertCampaignInList(campaignStore.listRowFromDetail(cached))
    toast.success(CAMPAIGN_SCHEDULE_SUCCESS)
    await refresh()
    await campaignStore.fetchCampaigns({ force: true })
  } catch (e: unknown) {
    const fallback = isReschedule
      ? CAMPAIGN_SCHEDULE_FAIL_RESCHEDULE
      : CAMPAIGN_SCHEDULE_FAIL_SCHEDULE
    const msg =
      e && typeof e === 'object' && 'data' in e
        ? (e as { data?: { message?: string } }).data?.message
        : e instanceof Error
          ? e.message
          : fallback
    const message = typeof msg === 'string' ? msg : fallback
    scheduleError.value = message
    toast.error(message)
    scheduleModalOpen.value = true
  } finally {
    scheduleBusy.value = false
  }
}

async function handleUnschedule() {
  const c = campaign.value
  if (!c || !canCancelScheduledSend(c)) return
  scheduleBusy.value = true
  scheduleError.value = ''
  try {
    await marketingApi.unscheduleCampaignSend(c.id)
    const now = new Date().toISOString()
    if (data.value?.campaign) {
      data.value = {
        campaign: {
          ...data.value.campaign,
          status: 'Draft',
          scheduledAt: undefined,
          updatedAt: now
        }
      }
    }
    campaignStore.patchCampaignDetailCache(c.id, {
      status: 'Draft',
      scheduledAt: undefined,
      updatedAt: now
    })
    const cached = campaignStore.getCampaignDetailCache(c.id)
    if (cached) campaignStore.upsertCampaignInList(campaignStore.listRowFromDetail(cached))
    toast.success(CAMPAIGN_UNSCHEDULE_SUCCESS)
    await refresh()
    await campaignStore.fetchCampaigns({ force: true })
  } catch (e: unknown) {
    const msg =
      e && typeof e === 'object' && 'data' in e
        ? (e as { data?: { message?: string } }).data?.message
        : e instanceof Error
          ? e.message
          : CAMPAIGN_UNSCHEDULE_ERROR_FALLBACK
    const message = typeof msg === 'string' ? msg : CAMPAIGN_UNSCHEDULE_ERROR_FALLBACK
    scheduleError.value = message
    toast.error(message)
  } finally {
    scheduleBusy.value = false
  }
}

type CampaignViewTab = 'details' | 'tracking' | 'links' | 'logs'

function campaignViewTabFromQuery(view: unknown): CampaignViewTab | null {
  if (view === 'tracking') return 'tracking'
  if (view === 'links') return 'links'
  if (view === 'logs') return 'logs'
  if (view === 'details') return 'details'
  return null
}

const campaignViewTab = ref<CampaignViewTab>(
  campaignViewTabFromQuery(route.query.view) ?? 'details'
)

watch(
  () => route.query.view,
  (view) => {
    const tab = campaignViewTabFromQuery(view)
    if (tab) campaignViewTab.value = tab
  }
)

function setCampaignViewTab(tab: CampaignViewTab) {
  campaignViewTab.value = tab
  void navigateTo({ query: { ...route.query, view: tab } }, { replace: true })
}

watch([tenantMeLoaded, allowTenantCtaClickTracking], () => {
  if (tenantMeLoaded.value && !allowTenantCtaClickTracking.value && campaignViewTab.value === 'links') {
    setCampaignViewTab('details')
  }
})
</script>

<template>
  <div v-if="canUseCampaigns" class="mx-auto w-full min-w-0 max-w-6xl overflow-x-hidden antialiased">
    <div class="w-full min-w-0 space-y-6 sm:space-y-8">
      <NuxtLink
        to="/tenant/campaigns"
        class="group inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-primary-700"
        @click="campaignStore.fetchCampaigns()"
      >
        <span class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-500 shadow-sm shadow-slate-900/[0.04] transition group-hover:border-primary-200 group-hover:bg-primary-50/80 group-hover:text-primary-700">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
          </svg>
        </span>
        Back to campaigns
      </NuxtLink>

      <div
        v-if="error"
        class="mt-8 flex gap-3.5 rounded-2xl border border-red-200/90 bg-red-50 px-5 py-4 text-sm text-red-900 shadow-sm"
        role="alert"
      >
        <svg class="mt-0.5 h-5 w-5 shrink-0 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
        </svg>
        Campaign not found
      </div>

      <!-- Loading skeleton -->
      <div
        v-else-if="showSkeleton"
        class="mt-8 space-y-8 animate-pulse sm:space-y-10"
        aria-busy="true"
        aria-label="Loading campaign"
      >
        <header class="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0 flex-1 space-y-4">
            <div class="flex gap-2">
              <div class="h-4 w-24 rounded-md bg-slate-200/90" />
              <div class="h-4 w-4 rounded bg-slate-200/90" />
              <div class="h-4 w-32 rounded-md bg-slate-200/90" />
            </div>
            <div class="h-9 max-w-xl rounded-xl bg-slate-200/90" />
            <div class="h-4 w-56 rounded-md bg-slate-200/90" />
          </div>
          <div class="flex shrink-0 gap-3">
            <div class="h-10 w-24 rounded-xl bg-slate-200/90" />
            <div class="h-10 w-28 rounded-full bg-slate-200/90" />
          </div>
        </header>

        <div class="flex flex-col gap-8 xl:grid xl:grid-cols-12 xl:items-start xl:gap-10 2xl:gap-12">
          <div class="min-w-0 space-y-8 xl:col-span-5 2xl:col-span-4">
            <div class="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-10 xl:grid-cols-1 xl:gap-8">
              <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02]">
                <div class="border-b border-slate-100 px-5 py-4 sm:px-6">
                  <div class="h-3.5 w-24 rounded bg-slate-200/90" />
                </div>
                <div class="divide-y divide-slate-100 space-y-6 px-5 py-4 sm:px-6 sm:py-5">
                  <div v-for="n in 4" :key="n" class="grid gap-3 sm:grid-cols-3">
                    <div class="h-4 w-20 rounded bg-slate-200/90" />
                    <div class="h-4 rounded-lg bg-slate-200/90 sm:col-span-2" />
                  </div>
                </div>
              </div>
              <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02]">
                <div class="border-b border-slate-100 px-5 py-4 sm:px-6">
                  <div class="h-3.5 w-40 rounded bg-slate-200/90" />
                </div>
                <ul class="divide-y divide-slate-100 px-5 py-1 sm:px-6">
                  <li v-for="n in 5" :key="n" class="flex items-center justify-between gap-4 py-3.5">
                    <div class="h-4 max-w-[280px] flex-1 rounded bg-slate-200/90" />
                    <div class="h-6 w-14 shrink-0 rounded-full bg-slate-200/90" />
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div class="min-w-0 xl:col-span-7 2xl:col-span-8 xl:sticky xl:top-6 xl:self-start">
            <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02]">
              <div class="border-b border-slate-100 px-5 py-4 sm:px-6">
                <div class="h-3.5 w-32 rounded bg-slate-200/90" />
              </div>
              <div class="min-h-[400px] bg-slate-100/80 p-4 sm:p-6 xl:min-h-[min(55vh,480px)] 2xl:min-h-[min(60vh,560px)]">
                <div class="mx-auto h-full min-h-[360px] max-w-3xl rounded-xl bg-slate-200/90 2xl:max-w-none" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="campaign" class="mt-8 space-y-8 sm:space-y-10">
        <div
          v-if="scheduleError && !scheduleModalOpen"
          class="flex items-start gap-3.5 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-5 py-4 text-sm text-amber-950 shadow-sm"
          role="alert"
        >
          <span class="min-w-0 flex-1 leading-relaxed">{{ scheduleError }}</span>
          <button
            type="button"
            class="shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100/90"
            @click="scheduleError = ''"
          >
            Dismiss
          </button>
        </div>

        <div
          v-if="sendError && !sendingCampaignId"
          class="flex items-start gap-3.5 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-5 py-4 text-sm text-amber-950 shadow-sm"
          role="alert"
        >
          <div class="mt-0.5 shrink-0 text-amber-600">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <span class="min-w-0 flex-1 leading-relaxed">{{ sendError }}</span>
          <button
            type="button"
            class="shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100/90"
            @click="closeSendModal()"
          >
            Dismiss
          </button>
        </div>

        <header class="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <nav class="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
              <NuxtLink
                to="/tenant/campaigns"
                class="font-semibold text-primary-600 transition-colors hover:text-primary-700"
                @click="campaignStore.fetchCampaigns()"
              >
                Campaigns
              </NuxtLink>
              <span class="text-slate-300" aria-hidden="true">/</span>
              <span class="truncate font-medium text-slate-700">{{ campaign.name }}</span>
            </nav>
            <h1 class="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {{ campaign.name }}
            </h1>
            <p class="mt-2 text-sm text-slate-500 sm:text-[0.9375rem]">
              Created {{ formatDate(campaign.createdAt) }}
            </p>
            <div
              v-if="isScheduledCampaign && campaign.scheduledAt"
              class="mt-3 flex flex-col gap-2 rounded-xl border border-sky-200/80 bg-sky-50/90 px-3 py-2.5 text-sm text-sky-950 shadow-sm ring-1 ring-sky-100/80 sm:flex-row sm:items-center sm:gap-4 sm:py-3 sm:pl-4"
            >
              <span class="flex min-w-0 items-center gap-2 font-medium">
                <svg class="h-4 w-4 shrink-0 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span class="tabular-nums">{{ formatScheduledDateTime(campaign.scheduledAt) }}</span>
              </span>
              <span class="shrink-0 text-sm font-semibold tabular-nums text-sky-800 sm:ml-auto">
                {{ scheduleRemainingUntil(campaign.scheduledAt, countdownNow) }}
              </span>
            </div>
            <ClientCampaignSendProgressBanner
              v-else-if="showDetailSendProgress && detailSendProgress"
              :progress="detailSendProgress"
              :label="detailSendProgressLabel"
              :status="campaign.status"
              clickable
              @open="openDetailSendReport"
            />
            <div
              v-else-if="showDetailSendProgress && campaign.status === 'Sending' && !detailSendProgress"
              class="mt-3 flex items-center gap-2 rounded-xl border border-primary-200/80 bg-primary-50/90 px-4 py-3 text-sm font-medium text-primary-950 shadow-sm ring-1 ring-primary-100/80"
              role="status"
              aria-live="polite"
            >
              <svg class="h-4 w-4 shrink-0 animate-spin text-primary-600" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" />
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Sending in progress — loading delivery stats…
            </div>
            <p
              v-if="sendError && campaign.status === 'Sending' && !sendProgressModalOpen"
              class="mt-2 text-sm font-medium text-amber-800"
              role="alert"
            >
              {{ sendError }}
            </p>
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">
            <button
              v-if="campaignForSend && canStopSend(campaignForSend)"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl border border-red-200/90 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-950 shadow-sm transition-colors hover:bg-red-100/90 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
              :disabled="sendControlBusy"
              @click="handleStopSend"
            >
              Stop
            </button>
            <button
              v-if="campaignForSend && canResumeSend(campaignForSend)"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
              :disabled="sendControlBusy || !!sendingCampaignId"
              @click="openResumeConfirm"
            >
              Resume
            </button>
            <button
              v-if="campaignForSend && canRestartSend(campaignForSend)"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
              :disabled="sendControlBusy || !!sendingCampaignId"
              @click="openRestartConfirm"
            >
              Send again
            </button>
            <button
              v-if="campaignForSend && canRescheduleScheduled(campaignForSend)"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
              :disabled="!!sendingCampaignId || scheduleBusy"
              title="Change the scheduled send date and time"
              @click="openRescheduleModal"
            >
              <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Reschedule
            </button>
            <button
              v-if="campaignForSend && canSendScheduled(campaignForSend)"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
              :disabled="!!sendingCampaignId || scheduleBusy"
              @click="handleSendClick"
            >
              <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
              Send now
            </button>
            <button
              v-if="campaignForSend && canSendDraft(campaignForSend)"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
              :disabled="!!sendingCampaignId || scheduleBusy"
              @click="handleSendClick"
            >
              <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
              Send campaign
            </button>
            <button
              v-if="campaignForSend && canScheduleDraft(campaignForSend)"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
              :disabled="!!sendingCampaignId || scheduleBusy"
              @click="openScheduleModal"
            >
              <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Schedule send
            </button>
            <button
              v-if="campaignForSend && canCancelScheduledSend(campaignForSend)"
              type="button"
              class="inline-flex items-center gap-2 rounded-xl border border-amber-200/90 bg-amber-50/90 px-4 py-2.5 text-sm font-semibold text-amber-950 shadow-sm transition-colors hover:bg-amber-100/90 disabled:cursor-not-allowed disabled:opacity-40 sm:text-[15px]"
              :disabled="scheduleBusy"
              title="Cancel scheduled send and return to draft"
              @click="handleUnschedule"
            >
              Cancel
            </button>
            <NuxtLink
              v-if="campaign.status === 'Draft' || campaign.status === 'Failed' || campaign.status === 'Scheduled'"
              :to="`/tenant/campaigns/edit/${campaign.id}`"
              class="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-colors hover:border-primary-200 hover:bg-primary-50/80 hover:text-primary-800 sm:text-[15px]"
            >
              <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
              Edit
            </NuxtLink>
            <span
              class="inline-flex rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ring-inset sm:px-4 sm:py-2 sm:text-[15px]"
              :class="{
                'bg-amber-50 text-amber-800 ring-amber-200/80': campaign.status === 'Draft',
                'bg-sky-50 text-sky-800 ring-sky-200/80': campaign.status === 'Scheduled' || campaign.status === 'Sending',
                'bg-violet-50 text-violet-800 ring-violet-200/80': campaign.status === 'Paused',
                'bg-orange-50 text-orange-800 ring-orange-200/80': campaign.status === 'Stopped',
                'bg-emerald-50 text-emerald-800 ring-emerald-200/80': campaign.status === 'Sent',
                'bg-red-50 text-red-800 ring-red-200/80': campaign.status === 'Failed',
                'bg-slate-100 text-slate-700 ring-slate-200/80': !['Draft','Scheduled','Sending','Sent','Failed'].includes(campaign.status)
              }"
            >
              {{ campaign.status }}
            </span>
          </div>
        </header>

        <nav
          class="flex gap-1 border-b border-slate-200/90"
          aria-label="Campaign views"
        >
          <button
            type="button"
            class="-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors sm:px-4 sm:text-[15px]"
            :class="
              campaignViewTab === 'details'
                ? 'border-primary-600 text-primary-900'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
            "
            :aria-current="campaignViewTab === 'details' ? 'page' : undefined"
            @click="setCampaignViewTab('details')"
          >
            Details
          </button>
          <button
            type="button"
            class="-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors sm:px-4 sm:text-[15px]"
            :class="
              campaignViewTab === 'tracking'
                ? 'border-primary-600 text-primary-900'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
            "
            :aria-current="campaignViewTab === 'tracking' ? 'page' : undefined"
            @click="setCampaignViewTab('tracking')"
          >
            Statistics
          </button>
          <button
            v-if="allowTenantCtaClickTracking"
            type="button"
            class="-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors sm:px-4 sm:text-[15px]"
            :class="
              campaignViewTab === 'links'
                ? 'border-primary-600 text-primary-900'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
            "
            :aria-current="campaignViewTab === 'links' ? 'page' : undefined"
            @click="setCampaignViewTab('links')"
          >
            CTA Tracking
          </button>
          <button
            type="button"
            class="-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors sm:px-4 sm:text-[15px]"
            :class="
              campaignViewTab === 'logs'
                ? 'border-primary-600 text-primary-900'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
            "
            :aria-current="campaignViewTab === 'logs' ? 'page' : undefined"
            @click="setCampaignViewTab('logs')"
          >
            Tracking
          </button>
        </nav>

        <div
          v-if="campaignViewTab === 'details'"
          class="flex flex-col gap-6 sm:gap-8 xl:grid xl:grid-cols-12 xl:items-start xl:gap-10 2xl:gap-12"
        >
          <div class="min-w-0 space-y-8 xl:col-span-5 2xl:col-span-4 xl:space-y-8">
            <div
              class="grid grid-cols-1 gap-8 lg:gap-10 xl:gap-8"
              :class="{
                'lg:grid-cols-2 xl:grid-cols-1':
                  campaign.recipients?.length &&
                  (campaign.recipientsType === 'manual' || campaign.recipientsType === 'list')
              }"
            >
              <div class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02]">
                <div class="border-b border-slate-100 px-5 py-4 sm:px-6">
                  <h2 class="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Overview
                  </h2>
                </div>
                <dl class="divide-y divide-slate-100">
                  <div class="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-3 sm:gap-4 sm:px-6 sm:py-5">
                    <dt class="text-sm font-medium text-slate-500 sm:text-[15px]">Sender</dt>
                    <dd class="break-words text-sm text-slate-900 sm:col-span-2 sm:text-[15px]">
                      {{ senderOverviewLabel }} &lt;{{ campaign.sender?.email }}&gt;
                    </dd>
                  </div>
                  <div class="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-3 sm:gap-4 sm:px-6 sm:py-5">
                    <dt class="text-sm font-medium text-slate-500 sm:text-[15px]">Subject</dt>
                    <dd class="break-words text-sm text-slate-900 sm:col-span-2 sm:text-[15px]">
                      {{ previewSubject || '–' }}
                    </dd>
                  </div>
                  <div v-if="previewPreviewText" class="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-3 sm:gap-4 sm:px-6 sm:py-5">
                    <dt class="text-sm font-medium text-slate-500 sm:text-[15px]">Preview text</dt>
                    <dd class="break-words text-sm text-slate-900 sm:col-span-2 sm:text-[15px]">
                      {{ previewPreviewText }}
                    </dd>
                  </div>
                  <div class="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-3 sm:gap-4 sm:px-6 sm:py-5">
                    <dt class="text-sm font-medium text-slate-500 sm:text-[15px]">Recipients</dt>
                    <dd class="text-sm text-slate-900 sm:col-span-2 sm:text-[15px]">
                      <span v-if="campaign.recipientsType === 'manual'">
                        {{ campaign.recipients?.length ?? 0 }} manual recipient{{ (campaign.recipients?.length ?? 0) === 1 ? '' : 's' }}
                      </span>
                      <span v-else-if="campaign.recipientsType === 'list'">
                        {{ campaign.recipients?.length ?? 0 }} recipient{{ (campaign.recipients?.length ?? 0) === 1 ? '' : 's' }} from list
                      </span>
                      <span v-else>–</span>
                    </dd>
                  </div>
                  <div class="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-3 sm:gap-4 sm:px-6 sm:py-5">
                    <dt class="text-sm font-medium text-slate-500 sm:text-[15px]">Updated</dt>
                    <dd class="text-sm text-slate-900 sm:col-span-2 sm:text-[15px]">
                      {{ formatDate(campaign.updatedAt) }}
                    </dd>
                  </div>
                  <div
                    v-if="isScheduledCampaign && campaign.scheduledAt"
                    class="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-3 sm:gap-4 sm:px-6 sm:py-5"
                  >
                    <dt class="text-sm font-medium text-slate-500 sm:text-[15px]">Scheduled send</dt>
                    <dd class="space-y-1 text-sm sm:col-span-2 sm:text-[15px]">
                      <div class="font-medium tabular-nums text-slate-900">
                        {{ formatScheduledDateTime(campaign.scheduledAt) }}
                      </div>
                      <div class="font-semibold tabular-nums text-sky-800">
                        {{ scheduleRemainingUntil(campaign.scheduledAt, countdownNow) }}
                      </div>
                    </dd>
                  </div>
                </dl>
              </div>

              <div
                v-if="
                  campaign.recipients?.length &&
                  (campaign.recipientsType === 'manual' || campaign.recipientsType === 'list')
                "
                class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02]"
              >
                <div class="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <h2 class="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                    Recipients ({{ campaign.recipients.length }})
                  </h2>
                  <div
                    v-if="campaign.recipients.some(r => r.status)"
                    class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 sm:text-sm"
                  >
                    <span class="text-amber-700">Pending: {{ recipientDeliveryCounts.pending }}</span>
                    <span
                      v-if="recipientDeliveryCounts.sending > 0"
                      class="text-sky-700"
                    >Sending: {{ recipientDeliveryCounts.sending }}</span>
                    <span class="text-emerald-700">Sent: {{ recipientDeliveryCounts.sent }}</span>
                    <span class="text-red-700">Failed: {{ recipientDeliveryCounts.failed }}</span>
                  </div>
                </div>
                <ul class="max-h-80 divide-y divide-slate-100 overflow-y-auto xl:max-h-[min(52vh,28rem)]">
                  <li
                    v-for="(r, i) in campaign.recipients"
                    :key="i"
                    class="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:px-6"
                  >
                    <div class="min-w-0 flex-1">
                      <span class="text-sm text-slate-900 sm:text-[15px]">{{ r.email }}</span>
                      <p
                        v-if="r.status === 'failed' && r.error"
                        class="mt-1 truncate text-sm text-red-600"
                        :title="r.error"
                      >
                        {{ r.error }}
                      </p>
                    </div>
                    <span
                      v-if="r.status"
                      class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 sm:px-3 sm:py-1 sm:text-sm"
                      :class="{
                        'bg-amber-50 text-amber-800 ring-amber-200/70': r.status === 'pending',
                        'bg-sky-50 text-sky-800 ring-sky-200/70': r.status === 'sending',
                        'bg-emerald-50 text-emerald-800 ring-emerald-200/70': r.status === 'sent',
                        'bg-red-50 text-red-800 ring-red-200/70': r.status === 'failed'
                      }"
                    >
                      {{ r.status }}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div class="min-w-0 xl:col-span-7 2xl:col-span-8">
            <TenantCampaignEmailPreview
              v-if="campaign.templateHtml"
              :html="previewHtml"
              :thumbnail-html="campaign.templateHtml"
              :title="previewTitle"
              :subject="previewSubject"
              :preview-text="previewPreviewText"
              summary="Preview with merge tags applied from your recipients."
            >
              <template #actions>
                <button
                  v-if="canSendTestEmail"
                  type="button"
                  class="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-violet-200/90 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-900 shadow-sm shadow-violet-900/[0.04] ring-1 ring-violet-100/80 transition-colors hover:bg-violet-100/90 sm:w-auto"
                  @click="handleOpenTestEmailModal"
                >
                  <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  Send test email
                </button>
              </template>
            </TenantCampaignEmailPreview>

            <div
              v-else
              class="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center shadow-sm shadow-slate-900/[0.02] sm:px-8 sm:py-12"
            >
              <p class="text-sm text-slate-500 sm:text-[0.9375rem]">No email template</p>
            </div>
          </div>
        </div>

        <section
          v-if="campaignViewTab === 'tracking'"
          class="min-w-0 space-y-3 sm:space-y-4"
          aria-label="Campaign statistics"
        >
          <div class="flex items-center justify-between gap-3">
            <h2 class="text-sm font-semibold text-zinc-900">Statistics</h2>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow-sm hover:bg-zinc-50 disabled:opacity-60"
                :disabled="campaignStatsPending"
                title="Gap-fill opens and delivery for large campaigns (slower)"
                @click="onDeepRefreshCampaignStats"
              >
                Deep refresh
              </button>
              <TenantRefreshIconButton
                label="Refresh campaign statistics"
                :pending="campaignStatsPending"
                @click="onRefreshCampaignStats"
              />
            </div>
          </div>

          <TenantTrackingWebhookHealthBanner class="mb-3" :campaign-id="id" />

          <TenantBrevoCampaignSmtpStatsPanel
            ref="campaignStatsPanelRef"
            :key="`campaign-stats-${id}`"
            :campaign-id="id"
          />
        </section>

        <section
          v-if="campaignViewTab === 'links' && allowTenantCtaClickTracking"
          class="min-w-0"
          aria-label="Campaign link clicks"
        >
          <TenantCampaignCtaClicksPanel
            :campaign-id="id"
            :template-html="campaign?.templateHtml"
            :merge-root="mergeRoot"
          />
        </section>

        <section
          v-if="campaignViewTab === 'logs'"
          class="min-w-0"
          aria-label="Campaign tracking"
        >
          <TenantBrevoTrackingEventsPanel
            ref="campaignTrackingPanelRef"
            :key="`campaign-tracking-${id}`"
            :campaign-id="id"
            hide-campaign-column
          >
            <template #toolbar-actions>
              <TenantRefreshIconButton
                label="Refresh campaign tracking"
                :pending="campaignLogsPending"
                @click="onRefreshCampaignLogs"
              />
            </template>
          </TenantBrevoTrackingEventsPanel>
        </section>
      </div>
    </div>

    <ClientSendProgressModal
      :open="sendProgressModalOpen"
      :campaign-id="id"
      :campaign-name="sendModalCampaignName"
      :send-error="sendError"
      :send-progress="detailSendProgress ?? sendProgress"
      @close="dismissSendModal"
      @send-control="onSendModalControl"
    />

    <ClientConfirmationModal
      :open="resumeConfirmOpen"
      title="Resume send?"
      message="Continue sending only to remaining pending recipients. People who already received this campaign will not be emailed again."
      confirm-text="Resume"
      variant="primary"
      :confirm-loading="sendControlBusy"
      @confirm="confirmResumeSend"
      @cancel="resumeConfirmOpen = false"
    />

    <ClientConfirmationModal
      :open="restartConfirmOpen"
      title="Send again?"
      message="Start over and send this campaign again to everyone, including recipients who already received it."
      confirm-text="Send again"
      variant="primary"
      :confirm-loading="sendControlBusy"
      @confirm="confirmRestartSend"
      @cancel="restartConfirmOpen = false"
    />

    <ClientSendSuccessModal
      :open="!!sendSuccessSummary"
      :campaign-name="sendSuccessSummary?.campaignName ?? ''"
      :sent="sendSuccessSummary?.sent ?? 0"
      :failed="sendSuccessSummary?.failed ?? 0"
      :campaign-status="sendSuccessSummary?.campaignStatus ?? ''"
      @close="closeSendSuccessModal"
    />

    <Teleport to="body">
      <div
        v-if="scheduleModalOpen"
        class="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-send-title"
      >
        <div
          class="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          aria-hidden="true"
          @click="closeScheduleModal"
        />
        <div
          class="relative w-full max-w-md rounded-t-2xl border border-slate-200/80 bg-white p-5 shadow-2xl shadow-slate-900/20 ring-1 ring-slate-900/[0.04] sm:rounded-2xl sm:p-6"
        >
          <h2 id="schedule-send-title" class="text-lg font-semibold text-slate-900">
            {{ scheduleModalTitle }}
          </h2>
          <p class="mt-1 text-sm text-slate-500">
            {{ scheduleModalDescription }}
          </p>
          <label class="mt-4 block text-sm font-medium text-slate-700" for="schedule-datetime">
            Date &amp; time
          </label>
          <input
            id="schedule-datetime"
            v-model="scheduleLocal"
            type="datetime-local"
            class="mt-2 w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
          >
          <p
            v-if="scheduleError"
            class="mt-3 text-sm text-red-600"
            role="alert"
          >
            {{ scheduleError }}
          </p>
          <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50"
              :disabled="scheduleBusy"
              @click="closeScheduleModal"
            >
              Cancel
            </button>
            <button
              type="button"
              class="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 disabled:opacity-50"
              :disabled="scheduleBusy"
              @click="handleScheduleClick"
            >
              {{ scheduleModalConfirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Advanced Recipient Filtering: last look at recipients, sender and email before Send / Schedule. -->
    <!-- Declared after the schedule dialog so it opens on top of it. -->
    <TenantCampaignSendConfirmModal
      v-if="allowTenantAdvancedRecipientFiltering && campaign"
      :open="sendConfirmOpen"
      :mode="sendConfirmMode"
      :campaign-name="campaign.name"
      :audience-label="campaign.liveListAudience ? 'Filtered audience' : 'Recipients'"
      :load="loadConfirmRecipientsPage"
      :sender-name="senderOverviewLabel"
      :sender-email="campaign.sender?.email ?? ''"
      :sender-name-per-contact="campaign.senderMode !== 'selected'"
      :subject="previewSubject"
      :preview-text="previewPreviewText"
      :html="previewHtml"
      :scheduled-label="sendConfirmScheduledLabel"
      :busy="scheduleBusy || !!sendingCampaignId"
      :error="scheduleError"
      @confirm="onSendConfirmed"
      @cancel="sendConfirmOpen = false"
    />

    <ClientTestEmailModal
      :open="testEmailModalOpen"
      :recipient="testEmailRecipient"
      :sending="testEmailSending"
      :error="testEmailError"
      @update:recipient="testEmailRecipient = $event"
      @close="closeTestEmailModal()"
      @send="submitTestEmail()"
    />

    <ClientTestEmailSuccessModal
      :open="testEmailSuccessModalOpen"
      :recipient="testEmailSentToRecipient"
      @close="closeTestEmailSuccessModal()"
    />
  </div>
</template>
