<script setup lang="ts">
import { applyCampaignCtaLinks, buildCtaClickerCsv } from '~~/shared/campaignCtaLinks'
import { mergeMustacheTemplate } from '~~/shared/utils/emailTemplateMerge'

type LinkRow = {
  id: string
  label: string
  href: string
  totalClicks: number
  uniqueClicks: number
  clickRate: number | null
  groupedByAddress: boolean
}

type Clicker = {
  email: string
  name: string
  ownerEmail: string
  clicks: number
  lastClickedAt: string
}

type Report = {
  buttonsTracked?: boolean
  delivered: number
  selectedId: string
  links: LinkRow[]
  clickersTruncated: boolean
  clickers: Clicker[]
}

const props = defineProps<{
  campaignId: string
  /** The campaign's email design, used to draw click counts on top of it. */
  templateHtml?: string
  mergeRoot?: Record<string, unknown>
}>()

const route = useRoute()
const report = ref<Report | null>(null)
const pending = ref(false)
const syncing = ref(false)
const error = ref('')
const syncError = ref('')
const search = ref('')
const ownerFilter = ref('all')

const selectedId = computed(() => {
  const fromQuery = typeof route.query.link === 'string' ? route.query.link : ''
  if (fromQuery && report.value?.links.some((row) => row.id === fromQuery)) return fromQuery
  return report.value?.selectedId || ''
})

const selectedLink = computed(() =>
  selectedId.value ? report.value?.links.find((row) => row.id === selectedId.value) ?? null : null
)

/** The email as sent: each link tagged the same way as at send time, merge tags filled in. */
const previewHtml = computed(() => {
  const raw = props.templateHtml?.trim()
  if (!raw || !report.value) return ''
  const saved = report.value.links
    .filter((row) => /^c\d+$/.test(row.id))
    .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))
    .map(({ id, label, href }) => ({ id, label, href }))
  return mergeMustacheTemplate(applyCampaignCtaLinks(raw, saved).html, props.mergeRoot ?? {})
})

const maxUnique = computed(() => Math.max(1, ...(report.value?.links.map((row) => row.uniqueClicks) ?? [1])))

const owners = computed(() => {
  const emails = new Set((report.value?.clickers ?? []).map((row) => row.ownerEmail).filter(Boolean))
  return [...emails].sort()
})

const clickers = computed(() => {
  const query = search.value.trim().toLowerCase()
  return (report.value?.clickers ?? []).filter((row) => {
    if (ownerFilter.value !== 'all' && row.ownerEmail !== ownerFilter.value) return false
    if (!query) return true
    return row.email.includes(query) || row.name.toLowerCase().includes(query)
  })
})

async function load() {
  pending.value = true
  error.value = ''
  try {
    const linkId = typeof route.query.link === 'string' ? route.query.link : ''
    report.value = await $fetch<Report>(
      `/api/v1/tenant/campaigns/${encodeURIComponent(props.campaignId)}/cta-clicks`,
      { query: linkId ? { linkId } : {} }
    )
  } catch (e: unknown) {
    report.value = null
    error.value =
      e && typeof e === 'object' && 'data' in e
        ? String((e as { data?: { message?: string } }).data?.message || 'Could not load link clicks')
        : 'Could not load link clicks'
  } finally {
    pending.value = false
  }
}

/**
 * Pull the latest opens and clicks from the email provider, then reload the report.
 * The report only reads stored events, so without this step new clicks never show up.
 */
async function refreshFromProvider() {
  if (syncing.value) return
  syncing.value = true
  syncError.value = ''
  try {
    await $fetch('/api/v1/tracking/sync', {
      method: 'POST',
      body: { campaignId: props.campaignId },
      credentials: 'include'
    })
  } catch (e: unknown) {
    syncError.value =
      e && typeof e === 'object' && 'data' in e
        ? String((e as { data?: { message?: string } }).data?.message || 'Could not update clicks from the email provider')
        : 'Could not update clicks from the email provider'
  } finally {
    syncing.value = false
  }
  await load()
}

function selectLink(id: string) {
  search.value = ''
  ownerFilter.value = 'all'
  const next = selectedId.value === id ? '' : id
  const { link: _prev, ...rest } = route.query
  void navigateTo(
    { query: next ? { ...rest, view: 'links', link: next } : { ...rest, view: 'links' } },
    { replace: true }
  )
}

function clearLinkFilter() {
  if (!selectedId.value) return
  selectLink(selectedId.value)
}

function formatWhen(iso: string): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function exportClickers() {
  const csv = buildCtaClickerCsv(clickers.value)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'link-clicks.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}

watch(() => [props.campaignId, route.query.link], () => void load(), { immediate: true })

</script>

<template>
  <section class="space-y-4" aria-label="Link clicks">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="text-sm font-semibold text-zinc-900">CTA Tracking</h2>
        <p class="mt-0.5 text-xs text-slate-500">
          Total Clicks counts every click. People counts each person once.
          <template v-if="report">{{ report.delivered.toLocaleString() }} delivered.</template>
        </p>
      </div>
      <button
        type="button"
        class="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow-sm hover:bg-zinc-50 disabled:opacity-60"
        :disabled="pending || syncing"
        @click="refreshFromProvider"
      >
        {{ syncing ? 'Updating…' : 'Refresh' }}
      </button>
    </div>

    <p
      v-if="report && report.buttonsTracked === false"
      class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
    >
      This email was sent before button tracking was on, so its clicks can't be matched to a button and show as
      "Clicks with no link recorded". Send the campaign again, or send a test email from it, to track each button.
    </p>
    <p v-if="syncError" class="text-xs text-amber-700">{{ syncError }} Showing the last saved counts.</p>
    <p v-if="pending && !report" class="text-sm text-slate-500">Loading link clicks…</p>
    <p v-else-if="error" class="text-sm text-red-700">{{ error }}</p>
    <p v-else-if="!report?.links.length" class="text-sm text-slate-500">
      No trackable links in this email. Buttons and links need a full web address (https://…).
      Links to a section on the page (#contact), an email address (mailto:) or a phone number are not tracked.
    </p>

    <template v-else>
      <div
        class="grid gap-5"
        :class="previewHtml ? 'lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)] lg:items-start' : ''"
      >
        <div v-if="previewHtml" class="min-w-0 lg:sticky lg:top-4">
          <TenantCampaignCtaHeatPreview
            :html="previewHtml"
            :stats="report.links"
            :selected-id="selectedId"
            @select="selectLink"
          />
        </div>
        <div class="min-w-0 space-y-4">
          <ul class="space-y-2">
            <li v-for="row in report.links" :key="row.id">
              <button
                type="button"
                class="w-full rounded-xl border px-4 py-3 text-left transition-colors"
                :class="
                  row.id === selectedId
                    ? 'border-primary-300 bg-primary-50/60'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                "
                @click="selectLink(row.id)"
              >
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <p class="min-w-0 break-words text-sm font-semibold text-slate-900">{{ row.label }}</p>
                  <p class="shrink-0 text-xs font-medium text-slate-600">
                    {{ row.uniqueClicks.toLocaleString() }} people
                    <span class="text-slate-400">·</span>
                    {{ row.totalClicks.toLocaleString() }} Total Clicks
                    <span v-if="row.clickRate != null" class="text-slate-400">· {{ row.clickRate }}%</span>
                  </p>
                </div>
                <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    class="h-full rounded-full bg-amber-500"
                    :style="{ width: `${Math.round((row.uniqueClicks / maxUnique) * 100)}%` }"
                  />
                </div>
                <p v-if="row.href" class="mt-1.5 truncate text-xs text-slate-500" :title="row.href">{{ row.href }}</p>
                <p v-if="row.groupedByAddress" class="mt-1 text-xs text-slate-500">
                  Another button opens this same address. Clicks without a button tag are counted on the first one.
                </p>
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white">
        <div
          v-if="selectedLink"
          class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2 text-xs text-slate-600"
        >
          <span>
            Showing clicks for <strong class="font-semibold text-slate-900">{{ selectedLink.label }}</strong>
          </span>
          <button
            type="button"
            class="font-medium text-primary-600 hover:text-primary-700"
            @click="clearLinkFilter"
          >
            Show all links
          </button>
        </div>
        <div class="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center">
          <input
            v-model="search"
            type="search"
            placeholder="Search name or email"
            class="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-sm"
          >
          <select v-model="ownerFilter" class="h-9 w-full shrink-0 rounded-lg border border-slate-200 px-2 text-sm sm:w-56">
            <option value="all">All loan officers</option>
            <option v-for="owner in owners" :key="owner" :value="owner">{{ owner }}</option>
          </select>
          <button
            type="button"
            class="h-9 shrink-0 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            :disabled="!clickers.length"
            @click="exportClickers"
          >
            Export
          </button>
        </div>
        <p v-if="report.clickersTruncated" class="px-4 pt-3 text-xs text-slate-500">
          Showing the first {{ report.clickers.length.toLocaleString() }} people.
        </p>
        <p v-if="!clickers.length" class="px-4 py-6 text-sm text-slate-500">No one matched.</p>
        <div v-else class="overflow-x-auto">
          <table class="w-full min-w-[40rem] text-left text-sm">
            <thead class="text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th class="whitespace-nowrap px-4 py-2 font-semibold">Recipient</th>
                <th class="whitespace-nowrap px-4 py-2 font-semibold">Clicks</th>
                <th class="whitespace-nowrap px-4 py-2 font-semibold">Last clicked</th>
                <th class="whitespace-nowrap px-4 py-2 font-semibold">Loan officer</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in clickers" :key="row.email" class="border-t border-slate-100">
                <td class="px-4 py-2.5">
                  <p class="font-medium text-slate-900">{{ row.name || row.email }}</p>
                  <p v-if="row.name" class="text-xs text-slate-500">{{ row.email }}</p>
                </td>
                <td class="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-700">{{ row.clicks }}</td>
                <td class="whitespace-nowrap px-4 py-2.5 text-slate-600">{{ formatWhen(row.lastClickedAt) }}</td>
                <td class="whitespace-nowrap px-4 py-2.5 text-slate-600">{{ row.ownerEmail || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </section>
</template>
