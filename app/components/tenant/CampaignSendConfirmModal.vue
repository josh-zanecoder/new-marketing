<script setup lang="ts">
/**
 * Last check before a campaign is sent or scheduled (Advanced Recipient Filtering tenants).
 * Landscape, two columns: the email (subject, inbox line, design) on the left, and the sender plus
 * recipients on the right. Nothing is sent until "Confirm" is pressed.
 * Purely presentational: the page supplies the data and runs the real send / schedule on `confirm`.
 */
import { TriangleAlert, CalendarClock, Mail, Send, Users, X } from 'lucide-vue-next'
import { campaignEmailPreviewSrcdoc } from '~/utils/campaignEmailPreviewSrcdoc'
import { recipientAvatarTone, recipientInitials } from '~/utils/recipientDisplay'

interface ConfirmRecipientRow {
  id: string
  name: string
  email: string
  status?: string
}

interface ConfirmRecipientPage {
  total: number
  contacts: ConfirmRecipientRow[]
}

const SAMPLE_SIZE = 6

const props = withDefaults(
  defineProps<{
    open: boolean
    mode: 'send' | 'schedule'
    campaignName?: string
    /** Short description of the audience, e.g. "Filtered audience". */
    audienceLabel?: string
    /** Fetches one page of recipients (same loader the recipient preview uses). */
    load: (args: { page: number, limit: number, search: string }) => Promise<ConfirmRecipientPage>
    /** Change this to reload while open. */
    refreshKey?: string | number
    senderName?: string
    senderEmail?: string
    /** From name changes per contact (their loan officer); the From address stays the same. */
    senderNamePerContact?: boolean
    subject?: string
    previewText?: string
    /** Rendered email (merge tags filled). */
    html?: string
    /** Already formatted date and time, shown when scheduling. */
    scheduledLabel?: string
    busy?: boolean
    error?: string
  }>(),
  {
    campaignName: '',
    audienceLabel: 'Recipients',
    refreshKey: '',
    senderName: '',
    senderEmail: '',
    senderNamePerContact: false,
    subject: '',
    previewText: '',
    html: '',
    scheduledLabel: '',
    busy: false,
    error: ''
  }
)

const emit = defineEmits<{ confirm: [], cancel: [] }>()

const rows = ref<ConfirmRecipientRow[]>([])
const total = ref<number | null>(null)
const pending = ref(false)
const loadError = ref('')
const viewAllOpen = ref(false)
const iframeRef = ref<HTMLIFrameElement | null>(null)
let seq = 0

useMarketingScrollLock(computed(() => props.open))

const isSchedule = computed(() => props.mode === 'schedule')
const hasHtml = computed(() => Boolean(props.html?.trim()))
const srcdoc = computed(() => campaignEmailPreviewSrcdoc(props.html || ''))
const subjectDisplay = computed(() => props.subject?.trim() || 'No subject')
const hasRecipients = computed(() => (total.value ?? 0) > 0)
const remaining = computed(() => Math.max(0, (total.value ?? 0) - rows.value.length))
const senderLine = computed(() => {
  const name = props.senderName?.trim()
  const email = props.senderEmail?.trim()
  if (name && email) return `${name} <${email}>`
  return email || name || 'No sender selected'
})
const confirmLabel = computed(() => {
  if (props.busy) return isSchedule.value ? 'Scheduling…' : 'Sending…'
  return isSchedule.value ? 'Confirm & schedule' : 'Confirm & send'
})
const confirmDisabled = computed(
  () => props.busy || pending.value || !hasRecipients.value || !hasHtml.value || !props.senderEmail?.trim()
)
const blockers = computed(() => {
  const out: string[] = []
  if (!pending.value && !loadError.value && !hasRecipients.value) out.push('No recipients match this audience.')
  if (!hasHtml.value) out.push('The email has no design yet.')
  if (!props.senderEmail?.trim()) out.push('No sender is selected.')
  return out
})

async function fetchSample() {
  const mine = ++seq
  pending.value = true
  loadError.value = ''
  try {
    const res = await props.load({ page: 1, limit: SAMPLE_SIZE, search: '' })
    if (mine !== seq) return
    rows.value = res.contacts
    total.value = res.total
  } catch (e: unknown) {
    if (mine !== seq) return
    loadError.value =
      e && typeof e === 'object' && 'data' in e
        ? String((e as { data?: { message?: string } }).data?.message ?? 'Could not load recipients')
        : 'Could not load recipients'
    rows.value = []
    total.value = null
  } finally {
    if (mine === seq) pending.value = false
  }
}

function measureIframe() {
  const iframe = iframeRef.value
  const doc = iframe?.contentDocument
  if (!iframe || !doc?.documentElement) return
  const wrap = doc.getElementById('preview-wrap')
  const heights = [wrap?.scrollHeight, doc.body?.scrollHeight, doc.documentElement.scrollHeight].filter(
    (h): h is number => typeof h === 'number' && h > 0
  )
  const pane = iframe.parentElement?.clientHeight ?? 0
  iframe.style.height = `${Math.max(...heights, pane, 320)}px`
}

function onCancel() {
  if (props.busy) return
  emit('cancel')
}

let escListener: ((e: KeyboardEvent) => void) | null = null
function detachEsc() {
  if (escListener) {
    window.removeEventListener('keydown', escListener)
    escListener = null
  }
}

watch(
  () => props.open,
  (open) => {
    if (!import.meta.client) return
    detachEsc()
    if (!open) {
      seq += 1
      rows.value = []
      total.value = null
      loadError.value = ''
      viewAllOpen.value = false
      return
    }
    escListener = (e: KeyboardEvent) => {
      // The full recipient list handles its own Escape; this one only closes the confirmation.
      if (e.key === 'Escape' && !viewAllOpen.value) onCancel()
    }
    window.addEventListener('keydown', escListener)
    void fetchSample()
  },
  { immediate: true }
)

watch(
  () => props.refreshKey,
  () => {
    if (props.open) void fetchSample()
  }
)

onBeforeUnmount(() => {
  seq += 1
  if (import.meta.client) detachEsc()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[100] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="campaign-send-confirm-title"
      data-testid="campaign-send-confirm"
      @click.self="onCancel"
    >
      <div class="flex h-[min(40rem,90vh)] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div class="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700">
            <CalendarClock v-if="isSchedule" class="h-5 w-5" />
            <Send v-else class="h-5 w-5" />
          </span>
          <div class="min-w-0 flex-1">
            <h2 id="campaign-send-confirm-title" class="text-base font-semibold text-slate-900">
              {{ isSchedule ? 'Review before scheduling' : 'Review before sending' }}
            </h2>
            <p class="mt-0.5 truncate text-sm text-slate-500">
              {{ campaignName || 'Untitled campaign' }}
            </p>
          </div>
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
            aria-label="Close"
            :disabled="busy"
            @click="onCancel"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <div
          v-if="isSchedule"
          class="flex items-center gap-3 border-b border-sky-100 bg-sky-50/80 px-5 py-2.5 text-sm text-sky-950"
          data-testid="confirm-when"
        >
          <CalendarClock class="h-4 w-4 shrink-0" />
          <span>
            Will be sent on <strong class="font-semibold">{{ scheduledLabel || '—' }}</strong> (your local time).
            The audience is re-checked right before it goes out.
          </span>
        </div>

        <div class="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-2 lg:overflow-hidden">
          <section
            class="flex min-h-0 flex-col overflow-hidden border-b border-slate-100 lg:border-b-0 lg:border-r"
            data-testid="confirm-email"
          >
            <div class="shrink-0 border-b border-slate-100 px-5 py-3">
              <h3 class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Mail class="h-4 w-4" />
                Email
              </h3>
              <p class="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Subject</p>
              <p class="mt-0.5 break-words text-sm font-medium text-slate-900">{{ subjectDisplay }}</p>
              <template v-if="previewText?.trim()">
                <p class="mt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Inbox preview line</p>
                <p class="mt-0.5 break-words text-sm text-slate-600">{{ previewText.trim() }}</p>
              </template>
            </div>
            <div class="min-h-[20rem] flex-1 overflow-y-auto overflow-x-hidden bg-[#f8f4ef] lg:min-h-0">
              <iframe
                v-if="hasHtml"
                ref="iframeRef"
                :key="html"
                :srcdoc="srcdoc"
                class="block w-full border-0"
                style="height: 100%"
                sandbox="allow-same-origin"
                scrolling="no"
                title="Email preview"
                @load="measureIframe"
              />
              <p v-else class="px-4 py-10 text-center text-sm text-slate-500">No email design selected yet.</p>
            </div>
          </section>

          <div class="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain bg-slate-50/50 px-5 py-4">
            <section data-testid="confirm-sender">
              <h3 class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Mail class="h-4 w-4" />
                Sent from
              </h3>
              <div class="rounded-xl border border-slate-200/90 bg-white px-4 py-3">
                <p class="break-words text-sm font-medium text-slate-900">{{ senderLine }}</p>
                <p v-if="senderNamePerContact" class="mt-1 text-xs text-slate-500">
                  The From address stays the same. The display name shows each contact's loan officer when we know it.
                </p>
              </div>
            </section>

            <section class="flex min-h-0 flex-1 flex-col" data-testid="confirm-recipients">
              <div class="mb-2 flex items-center justify-between gap-3">
                <h3 class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Users class="h-4 w-4" />
                  {{ audienceLabel }}
                </h3>
                <button
                  v-if="hasRecipients"
                  type="button"
                  class="text-sm font-semibold text-primary-600 hover:text-primary-700"
                  @click="viewAllOpen = true"
                >
                  View all recipients
                </button>
              </div>
              <div class="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
                <div class="border-b border-slate-100 bg-slate-50/60 px-4 py-3">
                  <span
                    v-if="total === null && pending"
                    class="inline-block h-5 w-40 animate-pulse rounded bg-slate-200/80 align-middle"
                    aria-hidden="true"
                  />
                  <p v-else-if="loadError" class="text-sm text-red-700">{{ loadError }}</p>
                  <p v-else class="text-sm text-slate-700">
                    <strong class="text-lg font-semibold tabular-nums text-slate-900" data-testid="confirm-total">{{ (total ?? 0).toLocaleString() }}</strong>
                    recipient{{ total === 1 ? '' : 's' }} will receive this email
                  </p>
                </div>
                <ul v-if="rows.length" class="divide-y divide-slate-100">
                  <li v-for="r in rows" :key="r.id" class="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span
                      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                      :class="recipientAvatarTone(r.email || r.name)"
                    >{{ recipientInitials(r.name || r.email) }}</span>
                    <span class="min-w-0 flex-1">
                      <span class="block truncate font-medium text-slate-900">{{ r.name || r.email }}</span>
                      <span v-if="r.name && r.name !== r.email" class="block truncate text-xs text-slate-500">{{ r.email }}</span>
                    </span>
                    <span v-if="r.status" class="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">{{ r.status }}</span>
                  </li>
                </ul>
                <p v-if="remaining > 0" class="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
                  and {{ remaining.toLocaleString() }} more
                </p>
              </div>
            </section>

            <div
              v-if="blockers.length"
              class="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
              role="alert"
            >
              <TriangleAlert class="mt-0.5 h-4 w-4 shrink-0" />
              <ul class="space-y-0.5">
                <li v-for="b in blockers" :key="b">{{ b }}</li>
              </ul>
            </div>
            <p v-if="error" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
              {{ error }}
            </p>
          </div>
        </div>

        <div class="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p class="text-xs text-slate-500">
            {{ isSchedule ? 'Nothing is scheduled until you confirm.' : 'Nothing is sent until you confirm.' }}
          </p>
          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:gap-3">
            <button
              type="button"
              class="w-full rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
              :disabled="busy"
              data-testid="confirm-back"
              @click="onCancel"
            >
              Back to edit
            </button>
            <button
              type="button"
              class="w-full rounded-xl bg-primary-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              :disabled="confirmDisabled"
              data-testid="confirm-submit"
              @click="emit('confirm')"
            >
              {{ confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>

  <!-- Mounted only when asked for, so it opens on top of this confirmation. -->
  <TenantCampaignRecipientPreviewModal
    v-if="viewAllOpen"
    :open="viewAllOpen"
    title="All recipients"
    :load="load"
    :refresh-key="refreshKey"
    @close="viewAllOpen = false"
  />
</template>
