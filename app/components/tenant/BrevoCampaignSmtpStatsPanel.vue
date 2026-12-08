<script setup lang="ts">
import { useBrevoSmtpStatsDashboard } from '~/composables/useBrevoSmtpStatsDashboard'
import {
  BREVO_SMTP_STATS_DATE_PRESET_OPTIONS,
  BREVO_SMTP_STATS_MAX_RANGE_DAYS,
  useBrevoTrackingDateRange
} from '~/composables/useBrevoTrackingDateRange'
import type { BrevoTransactionalStats } from '~/types/brevoSmtpStats'
import {
  brevoSmtpEventBadgeClass,
  formatBrevoSmtpEventLabel,
  formatBrevoSmtpEventTableDate
} from '~/utils/brevoSmtpEventFormat'
import {
  BREVO_SMTP_METRIC_EXPLANATIONS,
  brevoSmtpMetricTooltip
} from '~/utils/brevoSmtpMetricTooltip'

const props = defineProps<{
  campaignId: string
}>()

type TopView = 'metrics' | 'chart'

const EVENT_FILTER_TYPES = [
  'requests',
  'delivered',
  'opened',
  'unique_opened',
  'clicks',
  'bounces',
  'hardBounces',
  'softBounces',
  'deferred',
  'blocked',
  'invalid',
  'spam',
  'unsubscribed',
  'loadedByProxy',
  'error'
] as const

const EMAILS_SENT_EVENT_FILTER = 'requests'

const SELECTED_CARD_CLASS: Record<string, string> = {
  blue: 'ring-sky-400/80 bg-sky-50/90',
  teal: 'ring-teal-500/70 bg-teal-50/80',
  green: 'ring-emerald-500/70 bg-emerald-50/80',
  amber: 'ring-amber-400/80 bg-amber-50/80',
  red: 'ring-red-400/80 bg-red-50/80',
  orange: 'ring-orange-400/80 bg-orange-50/80',
  brown: 'ring-amber-700/50 bg-amber-50/80',
  slate: 'ring-zinc-400/80 bg-zinc-50'
}

const EVENT_FILTER_OPTION_LABELS: Record<string, string> = {
  unique_opened: 'Trackable openers',
  bounces: 'Bounced'
}

const EVENTS_PAGE_SIZE = 10
const eventsPage = ref(1)
const topView = ref<TopView>('metrics')
const showMetricsHelp = ref(false)
/** Empty = all event types. Brevo events API accepts one type at a time. */
const selectedEventType = ref('')
const syncing = ref(false)

const {
  datePreset,
  customDateFrom,
  customDateTo,
  effectiveDateRange,
  dateRangeLabel
} = useBrevoTrackingDateRange({ maxRangeDays: BREVO_SMTP_STATS_MAX_RANGE_DAYS })

watch([effectiveDateRange, selectedEventType], () => {
  eventsPage.value = 1
})

const rangeQueryBase = computed(() => {
  const q: Record<string, string> = {
    campaignId: props.campaignId.trim(),
    tzOffset: String(new Date().getTimezoneOffset())
  }
  const from = effectiveDateRange.value.from?.trim()
  const to = effectiveDateRange.value.to?.trim()
  if (from) q.from = from
  if (to) q.to = to
  return q
})

const rangeCacheKey = computed(
  () =>
    `${props.campaignId.trim()}|${effectiveDateRange.value.from || ''}|${effectiveDateRange.value.to || ''}|${rangeQueryBase.value.tzOffset}`
)

/** Headline metrics + daily chart — independent of Messages event filter. */
const aggregateQuery = computed(() => ({
  ...rangeQueryBase.value,
  parts: 'aggregate'
}))

const {
  data: aggregateData,
  error: aggregateError,
  pending: aggregatePending,
  refresh: refreshAggregate
} = useFetch<{ stats: BrevoTransactionalStats }>(
  '/api/v1/tracking/stats',
  {
    query: aggregateQuery,
    key: computed(() => `campaign-smtp-agg-${rangeCacheKey.value}`),
    watch: [aggregateQuery]
  }
)

/** Messages table only — refetching this on metric click avoids re-running the aggregate. */
const eventsQuery = computed(() => {
  const q: Record<string, string> = {
    ...rangeQueryBase.value,
    parts: 'events',
    eventsLimit: String(EVENTS_PAGE_SIZE),
    eventsOffset: String((eventsPage.value - 1) * EVENTS_PAGE_SIZE)
  }
  const eventType = selectedEventType.value.trim()
  if (eventType) q.event = eventType
  return q
})

const {
  data: eventsData,
  error: eventsError,
  pending: eventsPending,
  refresh: refreshEvents
} = useFetch<{ stats: BrevoTransactionalStats }>(
  '/api/v1/tracking/stats',
  {
    query: eventsQuery,
    key: computed(
      () =>
        `campaign-smtp-evt-${rangeCacheKey.value}|${selectedEventType.value}|${eventsPage.value}`
    ),
    watch: [eventsQuery]
  }
)

const isBusy = computed(
  () => aggregatePending.value || eventsPending.value || syncing.value
)
const metricsLoading = computed(() => aggregatePending.value || syncing.value)
const messagesLoading = computed(() => eventsPending.value || syncing.value)

const error = computed(() => aggregateError.value || eventsError.value)

/** Metrics / chart payload — waits for aggregate so filters don’t flash empty totals. */
const stats = computed((): BrevoTransactionalStats | null => {
  const agg = aggregateData.value?.stats
  if (!agg?.aggregated) return null
  const ev = eventsData.value?.stats?.events
  return {
    range: agg.range,
    tag: agg.tag ?? null,
    aggregated: agg.aggregated,
    daily: agg.daily ?? [],
    events: ev ?? {
      items: [],
      limit: EVENTS_PAGE_SIZE,
      offset: 0,
      hasMore: false
    }
  }
})

async function refreshFromProvider(options?: { deepBackfill?: boolean }) {
  if (syncing.value) return
  syncing.value = true
  eventsPage.value = 1
  try {
    const body: Record<string, string | boolean> = {
      campaignId: props.campaignId.trim()
    }
    if (options?.deepBackfill) body.deepBackfill = true
    const from = effectiveDateRange.value.from?.trim()
    const to = effectiveDateRange.value.to?.trim()
    if (from) body.from = from
    if (to) body.to = to
    await $fetch('/api/v1/tracking/sync', {
      method: 'POST',
      body,
      credentials: 'include'
    })
    await Promise.all([refreshAggregate(), refreshEvents()])
  } finally {
    syncing.value = false
  }
}

async function deepRefreshFromProvider() {
  await refreshFromProvider({ deepBackfill: true })
}

const autoSyncedKeys = ref(new Set<string>())

/** When Mongo has nothing for this campaign/range, pull latest from the provider once. */
watch(
  [aggregatePending, eventsPending, aggregateData, eventsData, error, () => props.campaignId, effectiveDateRange],
  () => {
    if (!import.meta.client) return
    if (!props.campaignId?.trim()) return
    if (aggregatePending.value || eventsPending.value || syncing.value) return
    if (error.value) return
    const requests = aggregateData.value?.stats?.aggregated?.requests ?? 0
    const items = eventsData.value?.stats?.events?.items?.length ?? 0
    if (requests > 0 || items > 0) return
    const key = `${props.campaignId.trim()}|${effectiveDateRange.value.from || ''}|${effectiveDateRange.value.to || ''}`
    if (autoSyncedKeys.value.has(key)) return
    const next = new Set(autoSyncedKeys.value)
    next.add(key)
    autoSyncedKeys.value = next
    void refreshFromProvider()
  }
)

const {
  statsRangeTitleLong,
  totalEmailsSent,
  metricsGridCells
} = useBrevoSmtpStatsDashboard(stats)

const eventTypeCounts = computed(() => {
  const a = stats.value?.aggregated
  if (!a) return {} as Record<string, number>
  return {
    requests: a.requests,
    delivered: a.delivered,
    opened: a.opens,
    unique_opened: a.uniqueOpens,
    clicks: a.clicks,
    bounces: (a.hardBounces ?? 0) + (a.softBounces ?? 0),
    hardBounces: a.hardBounces,
    softBounces: a.softBounces,
    blocked: a.blocked,
    invalid: a.invalid,
    spam: a.spamReports,
    unsubscribed: a.unsubscribed
  } as Record<string, number>
})

function eventFilterOptionLabel(type: string): string {
  return EVENT_FILTER_OPTION_LABELS[type] || formatBrevoSmtpEventLabel(type)
}

const eventFilterOptions = computed(() => {
  const counts = eventTypeCounts.value
  const selected = selectedEventType.value.trim()
  const types = EVENT_FILTER_TYPES.filter((t) => (counts[t] ?? 0) > 0 || t === selected)
  return [
    { value: '', label: 'All events' },
    ...types.map((t) => ({
      value: t,
      label: `${eventFilterOptionLabel(t)}${(counts[t] ?? 0) > 0 ? ` (${counts[t]})` : ''}`
    }))
  ]
})

function isMetricSelected(eventFilter: string): boolean {
  return selectedEventType.value.trim() === eventFilter
}

function toggleMetricFilter(eventFilter: string) {
  const next = eventFilter.trim()
  if (!next) return
  // Avoid duplicate fetch while the same filter is already loading.
  if (messagesLoading.value && isMetricSelected(next)) return
  selectedEventType.value = isMetricSelected(next) ? '' : next
}

function metricCardClass(variant: string, selected: boolean): string {
  const base =
    'w-full min-w-0 rounded-xl px-2.5 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400 disabled:cursor-wait disabled:opacity-70'
  if (selected) return `${base} ring-2 ${SELECTED_CARD_CLASS[variant] || 'ring-zinc-400/80 bg-zinc-50'}`
  return `${base} ring-1 ring-transparent hover:bg-zinc-50 hover:ring-zinc-200/90`
}

const chartSelectedEventTypes = computed(() => {
  const t = selectedEventType.value.trim()
  return t ? [t] : []
})

const eventItems = computed(() => eventsData.value?.stats?.events?.items ?? [])
const eventsHasMore = computed(() => eventsData.value?.stats?.events?.hasMore === true)

function goEventsPage(page: number) {
  if (page < 1 || page === eventsPage.value) return
  if (page > eventsPage.value && !eventsHasMore.value) return
  eventsPage.value = page
}

const FILL_CLASS: Record<string, string> = {
  blue: 'bg-blue-500',
  teal: 'bg-teal-600',
  green: 'bg-green-500',
  amber: 'bg-amber-400',
  red: 'bg-red-500',
  orange: 'bg-orange-500',
  brown: 'bg-amber-700',
  slate: 'bg-slate-500'
}

defineExpose({
  refresh: refreshFromProvider,
  deepRefresh: deepRefreshFromProvider,
  pending: isBusy
})
</script>

<template>
  <div class="space-y-3 sm:space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div
        class="inline-flex w-fit rounded-full border border-zinc-200/90 bg-zinc-100/80 p-0.5 shadow-sm shadow-zinc-950/[0.03]"
        role="tablist"
        aria-label="Statistics view"
      >
        <button
          type="button"
          role="tab"
          class="rounded-full px-3.5 py-1.5 text-sm font-medium transition"
          :class="
            topView === 'metrics'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          "
          :aria-selected="topView === 'metrics'"
          @click="topView = 'metrics'"
        >
          Metrics
        </button>
        <button
          type="button"
          role="tab"
          class="rounded-full px-3.5 py-1.5 text-sm font-medium transition"
          :class="
            topView === 'chart'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          "
          :aria-selected="topView === 'chart'"
          @click="topView = 'chart'"
        >
          Daily activity
        </button>
      </div>

      <div class="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-end sm:gap-3">
        <div class="w-full shrink-0 sm:w-56">
          <span class="mb-1.5 block text-xs font-medium text-zinc-500">Event type</span>
          <TenantFilterSelect
            id="campaign-tracking-event-filter"
            v-model="selectedEventType"
            label="Filter by event type"
            variant="tracking"
            :options="eventFilterOptions"
            :disabled="messagesLoading && !stats"
          />
        </div>
        <TenantBrevoTrackingDateRangePicker
          v-model:preset="datePreset"
          v-model:custom-from="customDateFrom"
          v-model:custom-to="customDateTo"
          :label="dateRangeLabel"
          :preset-options="BREVO_SMTP_STATS_DATE_PRESET_OPTIONS"
          :max-range-days="BREVO_SMTP_STATS_MAX_RANGE_DAYS"
          class="shrink-0"
        />
      </div>
    </div>

    <p v-if="statsRangeTitleLong" class="text-xs text-zinc-500">
      {{ statsRangeTitleLong }}
    </p>

    <div
      v-if="error"
      class="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      role="alert"
    >
      <span>{{ error.message || 'Failed to load campaign statistics.' }}</span>
    </div>

    <div
      v-if="topView === 'metrics'"
      class="relative overflow-hidden rounded-2xl border border-zinc-200/90 bg-white px-5 py-5 shadow-sm shadow-zinc-950/[0.04] sm:px-6 sm:py-6"
      :aria-busy="metricsLoading"
    >
      <template v-if="metricsLoading && !aggregateData?.stats?.aggregated">
        <div class="animate-pulse space-y-6" aria-hidden="true">
          <div class="h-9 w-48 rounded bg-zinc-100" />
          <div class="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
            <div v-for="n in 8" :key="n" class="space-y-2">
              <div class="h-4 w-full rounded bg-zinc-100" />
              <div class="h-1.5 w-full rounded-full bg-zinc-100" />
            </div>
          </div>
        </div>
        <p class="sr-only">Loading metrics…</p>
      </template>

      <template v-else-if="stats">
        <div
          class="relative"
          :class="metricsLoading ? 'pointer-events-none opacity-60' : ''"
        >
          <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <button
              type="button"
              class="-ml-1 rounded-xl px-1.5 py-1 text-left leading-none text-zinc-900 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400 disabled:cursor-wait"
              :class="
                isMetricSelected(EMAILS_SENT_EVENT_FILTER)
                  ? 'ring-2 ring-sky-400/80 bg-sky-50/90'
                  : 'ring-1 ring-transparent hover:bg-zinc-50 hover:ring-zinc-200/90'
              "
              :aria-pressed="isMetricSelected(EMAILS_SENT_EVENT_FILTER)"
              :aria-label="
                isMetricSelected(EMAILS_SENT_EVENT_FILTER)
                  ? 'Clear emails sent filter'
                  : 'Filter messages to emails sent'
              "
              :disabled="messagesLoading && isMetricSelected(EMAILS_SENT_EVENT_FILTER)"
              @click="toggleMetricFilter(EMAILS_SENT_EVENT_FILTER)"
            >
              <span class="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.15rem]">
                {{ totalEmailsSent.toLocaleString() }}
              </span>
              <span class="ml-1.5 text-base font-normal text-zinc-500 sm:text-lg">
                emails sent
              </span>
            </button>
            <button
              type="button"
              class="shrink-0 text-sm font-medium text-zinc-600 hover:text-zinc-900 hover:underline"
              :aria-expanded="showMetricsHelp"
              @click="showMetricsHelp = !showMetricsHelp"
            >
              {{ showMetricsHelp ? 'Hide metric explanations' : 'Explain these metrics' }}
            </button>
          </div>

          <div
            v-if="showMetricsHelp"
            class="mt-4 rounded-xl border border-zinc-200 bg-zinc-50/80 px-4 py-3 sm:px-5"
          >
            <p class="text-sm font-medium text-zinc-800">What these metrics mean</p>
            <dl class="mt-3 space-y-2.5">
              <div
                v-for="row in BREVO_SMTP_METRIC_EXPLANATIONS"
                :key="row.label"
                class="grid gap-0.5 sm:grid-cols-[11rem_1fr] sm:gap-3"
              >
                <dt class="text-sm font-medium text-zinc-700">{{ row.label }}</dt>
                <dd class="text-sm text-zinc-600">{{ row.description }}</dd>
              </div>
            </dl>
          </div>

          <div
            class="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-4 md:gap-x-8 md:gap-y-5"
          >
            <div
              v-for="(cell, idx) in metricsGridCells"
              :key="'gc-' + idx"
              class="min-w-0"
            >
              <button
                v-if="cell"
                type="button"
                :class="metricCardClass(cell.variant, isMetricSelected(cell.eventFilter))"
                :aria-pressed="isMetricSelected(cell.eventFilter)"
                :aria-label="
                  isMetricSelected(cell.eventFilter)
                    ? `Clear ${cell.label} filter`
                    : `Filter messages by ${cell.label}`
                "
                :disabled="messagesLoading && isMetricSelected(cell.eventFilter)"
                @click="toggleMetricFilter(cell.eventFilter)"
              >
                <div class="flex items-baseline justify-between gap-2 text-sm">
                  <UiHoverTip :text="brevoSmtpMetricTooltip(cell.label)" placement="bottom">
                    <span class="text-zinc-600 underline decoration-zinc-300 decoration-dotted underline-offset-2">
                      {{ cell.label }}
                    </span>
                  </UiHoverTip>
                  <span
                    v-if="cell.valueDisplay === 'count'"
                    class="font-semibold tabular-nums text-zinc-900"
                  >
                    {{ cell.countValue ?? 0 }}
                  </span>
                  <span v-else class="font-semibold tabular-nums text-zinc-900">
                    {{ cell.pct.toFixed(2) }}%
                  </span>
                </div>
                <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100" role="presentation">
                  <div
                    class="h-full min-w-0 rounded-full transition-[width] duration-300 ease-out"
                    :class="FILL_CLASS[cell.variant] || 'bg-zinc-400'"
                    :style="{ width: Math.min(100, cell.pct) + '%' }"
                  />
                </div>
              </button>
              <div v-else class="min-h-[3.25rem]" aria-hidden="true" />
            </div>
          </div>
        </div>
      </template>

      <p v-else class="text-sm text-zinc-500">
        No statistics for this campaign in the selected date range.
      </p>
    </div>

    <TenantBrevoSmtpDailyChart
      v-else
      :daily="stats?.daily ?? []"
      :date-range="effectiveDateRange"
      :selected-event-types="chartSelectedEventTypes"
      :loading="metricsLoading && !stats"
    />

    <div
      class="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm shadow-zinc-950/[0.04]"
      :aria-busy="messagesLoading"
    >
      <div class="border-b border-zinc-100 px-4 py-3 sm:px-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-sm font-semibold text-zinc-800">Messages</p>
            <p class="mt-0.5 text-xs text-zinc-500">
              Latest events ({{ EVENTS_PAGE_SIZE }} per page)
              <span v-if="selectedEventType" class="text-zinc-600">
                · {{ eventFilterOptionLabel(selectedEventType) }}
              </span>
              <span v-if="messagesLoading" class="ml-1 font-medium text-primary-700">
                · Loading…
              </span>
            </p>
          </div>
          <button
            v-if="selectedEventType"
            type="button"
            class="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50"
            :disabled="messagesLoading"
            @click="selectedEventType = ''"
          >
            Clear filter
          </button>
        </div>
      </div>

      <div class="relative min-h-[12rem]">
        <div
          v-if="messagesLoading"
          class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white/80 px-4 backdrop-blur-[1px]"
          role="status"
          aria-live="polite"
        >
          <svg
            class="h-7 w-7 animate-spin text-primary-600"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path
              class="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          <p class="text-sm font-medium text-zinc-700">
            {{
              selectedEventType
                ? `Loading ${eventFilterOptionLabel(selectedEventType)} events…`
                : 'Loading messages…'
            }}
          </p>
        </div>

        <div :class="messagesLoading ? 'opacity-40' : ''">
          <ul
            v-if="eventItems.length"
            class="divide-y divide-zinc-100 lg:hidden"
            aria-label="Messages"
          >
            <li
              v-for="(ev, idx) in eventItems"
              :key="`mobile-${(ev.messageId || 'm') + (ev.date || '') + idx}`"
              class="min-w-0 space-y-2.5 px-4 py-3.5"
            >
              <div class="flex min-w-0 flex-wrap items-center gap-2">
                <span
                  class="inline-flex max-w-full shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset"
                  :class="brevoSmtpEventBadgeClass(ev.event)"
                >
                  {{ formatBrevoSmtpEventLabel(ev.event) }}
                </span>
                <span class="text-xs tabular-nums text-zinc-500">
                  {{ formatBrevoSmtpEventTableDate(ev.date) }}
                </span>
              </div>
              <div class="min-w-0">
                <p class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Subject</p>
                <p
                  class="mt-0.5 break-words text-sm leading-snug"
                  :class="ev.subject ? 'text-zinc-900' : 'text-zinc-400'"
                  :title="ev.subject || undefined"
                >
                  {{ ev.subject || '—' }}
                </p>
              </div>
              <div class="grid min-w-0 gap-2 sm:grid-cols-2">
                <div class="min-w-0">
                  <p class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">From</p>
                  <p class="mt-0.5 break-all text-xs text-zinc-600">{{ ev.from || '—' }}</p>
                </div>
                <div class="min-w-0">
                  <p class="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">To</p>
                  <p class="mt-0.5 break-all text-xs text-zinc-600">{{ ev.email || '—' }}</p>
                </div>
              </div>
            </li>
          </ul>

          <div
            v-if="eventItems.length"
            class="hidden min-w-0 overflow-x-auto overscroll-x-contain lg:block"
          >
            <table class="w-full min-w-[40rem] text-left text-sm lg:min-w-0">
              <thead>
                <tr class="border-b border-zinc-100 text-xs uppercase tracking-wide text-zinc-500">
                  <th class="px-4 py-3 font-semibold sm:px-5">Event</th>
                  <th class="px-4 py-3 font-semibold sm:px-5">Date</th>
                  <th class="px-4 py-3 font-semibold sm:px-5">Subject</th>
                  <th class="px-4 py-3 font-semibold sm:px-5">From</th>
                  <th class="px-4 py-3 font-semibold sm:px-5">To</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(ev, idx) in eventItems"
                  :key="(ev.messageId || 'm') + (ev.date || '') + idx"
                  class="border-t border-zinc-100 hover:bg-zinc-50/80"
                >
                  <td class="whitespace-nowrap px-4 py-3 sm:px-5">
                    <span
                      class="inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset"
                      :class="brevoSmtpEventBadgeClass(ev.event)"
                    >
                      {{ formatBrevoSmtpEventLabel(ev.event) }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 tabular-nums text-zinc-700 sm:px-5">
                    {{ formatBrevoSmtpEventTableDate(ev.date) }}
                  </td>
                  <td class="max-w-[14rem] truncate px-4 py-3 text-zinc-800 sm:px-5" :title="ev.subject || undefined">
                    {{ ev.subject || '—' }}
                  </td>
                  <td class="max-w-[12rem] truncate px-4 py-3 text-zinc-600 sm:px-5" :title="ev.from || undefined">
                    {{ ev.from || '—' }}
                  </td>
                  <td class="max-w-[12rem] truncate px-4 py-3 text-zinc-600 sm:px-5" :title="ev.email || undefined">
                    {{ ev.email || '—' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div
          v-if="!messagesLoading && !eventItems.length"
          class="px-5 py-12 text-center text-sm text-zinc-500"
        >
          {{
            selectedEventType
              ? `No ${eventFilterOptionLabel(selectedEventType)} events in this range.`
              : 'No events in this range.'
          }}
        </div>
      </div>

      <div
        v-if="!messagesLoading && eventItems.length"
        class="flex min-w-0 flex-col gap-3 border-t border-zinc-100 bg-zinc-50/60 px-4 py-3 text-sm text-zinc-600 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:px-5"
      >
        <p class="shrink-0 tabular-nums">Page {{ eventsPage }}</p>
        <div class="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            class="inline-flex h-9 min-w-[4.5rem] flex-1 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 disabled:opacity-40 sm:h-8 sm:flex-none"
            :disabled="eventsPage <= 1 || messagesLoading"
            @click="goEventsPage(eventsPage - 1)"
          >
            Prev
          </button>
          <button
            type="button"
            class="inline-flex h-9 min-w-[4.5rem] flex-1 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 disabled:opacity-40 sm:h-8 sm:flex-none"
            :disabled="!eventsHasMore || messagesLoading"
            @click="goEventsPage(eventsPage + 1)"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
