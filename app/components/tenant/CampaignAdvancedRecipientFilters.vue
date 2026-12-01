<script setup lang="ts">
/**
 * Advanced Recipient Filtering (campaign create/schedule).
 * Mounted only when the tenant has `allowTenantAdvancedRecipientFiltering` and the
 * campaign recipient mode is "filters". Reuses the recipient-list filter machinery
 * (same registry fields, groups, And/Or joins as the CRM list builder).
 */
import { useRecipientListForm } from '~/composables/useRecipientListForm'
import { useTenantMarketingApi } from '~/composables/useTenantMarketingApi'
import { borrowerStatusLabel } from '~~/shared/utils/borrowerStatusLabel'
import {
  recipientAvatarTone,
  recipientInitials,
  recipientStatusTone
} from '~/utils/recipientDisplay'
import { isBuiltinFilterId } from '~~/shared/campaignBuiltinFilters'
import { categoryTokensFromStatuses } from '~~/shared/marketingStatusCategories'
import { lendingQbStatusTokensFromStatuses } from '~~/shared/lendingQbStatusCategories'
import type { AdvancedRecipientFiltersInitial } from '~~/shared/campaignAdvancedRecipientFilters'

export interface CampaignAdvancedRecipientFiltersPayload {
  /** Body for POST /campaigns `advancedRecipientFilters`. Null until the filter is valid. */
  body: Record<string, unknown> | null
  /** Filter form is valid (audience + complete conditions). */
  ready: boolean
  /** Marketable contacts matching the filter (server count). */
  total: number
}

interface PreviewContact {
  id: string
  email: string
  name: string
  status: string
  city: string
  state: string
}

const props = defineProps<{
  /** Saved values to reopen (editing a filter-built campaign). Applied once, after the form loads. */
  initial?: AdvancedRecipientFiltersInitial | null
}>()

const emit = defineEmits<{
  update: [payload: CampaignAdvancedRecipientFiltersPayload]
}>()

const rl = useRecipientListForm({ mode: 'create' })
const marketingApi = useTenantMarketingApi()

const initials = recipientInitials
const avatarTone = recipientAvatarTone
const statusTone = recipientStatusTone

const {
  form,
  data,
  loadPending,
  loadError,
  audienceFieldSelectOptions,
  audienceOptions,
  canAddFilter,
  submitBlockReasons,
  recipientFilterSelectOptions,
  registryValueSelectOptions,
  onRowFilterChange,
  addFilterRow,
  removeFilterGroup,
  removeFilterRow,
  showPropertyRowFor,
  rowRegistryTokens,
  rowRegistryValueDisplay,
  propertyValuePlaceholderFor,
  showCombineBeforeFormRow,
  joinSlotBeforeFormRow,
  buildSaveBody,
  hydrateFromSaved
} = rl

/** The list name is not asked here; the campaign name labels the auto-created list. */
const CAMPAIGN_IGNORED_REASON = 'Enter a list name.'

const reasons = computed(() =>
  submitBlockReasons.value.filter((r) => r !== CAMPAIGN_IGNORED_REASON)
)
const ready = computed(() => reasons.value.length === 0)

const total = ref(0)
const PREVIEW_PAGE_SIZE = 25

const sample = ref<PreviewContact[]>([])
const page = ref(1)
const previewOpen = ref(false)
const previewPending = ref(false)
const previewError = ref('')
let previewSeq = 0

/**
 * Search box inside the recipients card. It only narrows the names shown below; the headline
 * count (and the recipient total the campaign uses) always stays the full filter result.
 */
const recipientSearch = ref('')
const searchTerm = computed(() => recipientSearch.value.trim())
const searchSample = ref<PreviewContact[]>([])
const searchTotal = ref(0)
const searchPage = ref(1)
const searchPending = ref(false)
let searchSeq = 0
let searchTimer: ReturnType<typeof setTimeout> | null = null
let previewTimer: ReturnType<typeof setTimeout> | null = null

/** Who the campaign is sent on behalf of; empty = every contact the sender can see. */
const selectedLoanOfficers = ref<{ email: string; name: string }[]>([])
/**
 * Borrower statuses to limit to; empty = any status. A whole group is `category:<key>`, one
 * specific LendingQB status inside a group is `loanstatus:<status>`.
 */
const selectedStatuses = ref<string[]>([])

type StatusChoice = {
  value: string
  label: string
  count: number
  /** Specific statuses inside this group (only when the tenant's LendingQB toggle is ON). */
  children?: { value: string; label: string; count: number }[]
}
const statusChoices = ref<StatusChoice[]>([])
/** True when the tenant's LendingQB loan-status toggle drives the category counts and filter. */
const statusFromLendingQb = ref(false)
const hasSpecificStatuses = computed(
  () => statusFromLendingQb.value && statusChoices.value.some((s) => (s.children?.length ?? 0) > 0)
)
const groupsWithStatuses = computed(() =>
  statusChoices.value.filter((group) => (group.children?.length ?? 0) > 0)
)
const loanOfficerChoices = ref<{ email: string; name: string }[]>([])
const loanOfficerSearch = ref('')
/** The loan officer pick-list shows while the search box is focused. */
const loanOfficerOpen = ref(false)
let loanOfficerSearchTimer: ReturnType<typeof setTimeout> | null = null

const availableLoanOfficers = computed(() => {
  const picked = new Set(selectedLoanOfficers.value.map((lo) => lo.email))
  return loanOfficerChoices.value.filter((lo) => !picked.has(lo.email))
})

/** Names seen so far, so chips restored from an email can show the person's name. */
const knownLoanOfficerNames = new Map<string, string>()

function rememberLoanOfficers(list: { email: string; name: string }[]) {
  for (const lo of list) knownLoanOfficerNames.set(lo.email, lo.name)
  selectedLoanOfficers.value = selectedLoanOfficers.value.map((lo) => ({
    email: lo.email,
    name: knownLoanOfficerNames.get(lo.email) ?? lo.name
  }))
}

async function loadAudienceOptions() {
  try {
    const res = await marketingApi.fetchAdvancedAudienceOptions()
    statusChoices.value = res.statuses
    statusFromLendingQb.value = res.source === 'lendingqb'
    loanOfficerChoices.value = res.loanOfficers
    rememberLoanOfficers(res.loanOfficers)
  } catch {
    // Pickers are optional — the field filters below still work without them.
  }
}

/**
 * Standard contact fields (state, city, ZIP, …) are offered next to any admin-registered filters.
 * One request per contact type; reopening a saved audience waits on it so saved rows resolve.
 */
const builtinLoads = new Map<string, Promise<void>>()
function loadBuiltinFilters(audience: string): Promise<void> {
  const aud = audience.trim().toLowerCase()
  if (!aud || !data.value) return Promise.resolve()
  const existing = builtinLoads.get(aud)
  if (existing) return existing
  const load = (async () => {
    try {
      const res = await marketingApi.fetchAdvancedBuiltinFilters(aud)
      if (!data.value) return
      const registry = data.value.recipientFilters.filter((f) => !isBuiltinFilterId(f.id))
      // A field the tenant already registered for this contact type is not offered twice.
      const taken = new Set(
        registry
          .filter((f) => (f.contactType ?? '').trim().toLowerCase() === aud)
          .map((f) => `${f.property}:${f.propertyType}`)
      )
      data.value = {
        ...data.value,
        recipientFilters: [
          ...registry,
          ...res.filters.filter((f) => !taken.has(`${f.property}:${f.propertyType}`))
        ]
      }
    } catch {
      builtinLoads.delete(aud) // registry filters still work; retry on the next change
    }
  })()
  builtinLoads.set(aud, load)
  return load
}

watch(
  [data, () => form.audience],
  ([loaded, audience]) => {
    if (loaded && audience) void loadBuiltinFilters(audience)
  },
  { immediate: true }
)

/** Reopen a saved audience (edit page). Waits for the registry filters so values resolve. */
const initialApplied = ref(false)
async function applyInitial() {
  const init = props.initial
  if (!init || initialApplied.value || !data.value) return
  initialApplied.value = true
  await loadBuiltinFilters(init.audience)
  await hydrateFromSaved({
    audience: init.audience,
    filterMode: init.filterMode,
    criterionJoins: init.criterionJoins,
    filterRows: init.filterRows,
    filterGroups: init.filterGroups,
    groupJoins: init.groupJoins
  })
  selectedStatuses.value = [
    ...categoryTokensFromStatuses(init.audienceStatuses),
    ...lendingQbStatusTokensFromStatuses(init.audienceStatuses)
  ]
  selectedLoanOfficers.value = init.loanOfficerEmails.map((email) => ({
    email,
    name: knownLoanOfficerNames.get(email) ?? email
  }))
}

watch([() => props.initial, data], () => void applyInitial(), { immediate: true })

function addLoanOfficer(lo: { email: string; name: string }) {
  if (selectedLoanOfficers.value.some((x) => x.email === lo.email)) return
  selectedLoanOfficers.value = [...selectedLoanOfficers.value, lo]
}

function removeLoanOfficer(email: string) {
  selectedLoanOfficers.value = selectedLoanOfficers.value.filter((x) => x.email !== email)
}

function toggleStatus(value: string) {
  if (selectedStatuses.value.includes(value)) {
    selectedStatuses.value = selectedStatuses.value.filter((s) => s !== value)
    return
  }
  // Picking a whole group covers every status in it, so its separately picked statuses are dropped.
  const group = statusChoices.value.find((s) => s.value === value)
  const covered = new Set((group?.children ?? []).map((c) => c.value))
  selectedStatuses.value = [...selectedStatuses.value.filter((s) => !covered.has(s)), value]
}

/** A specific status is already covered while its whole group is selected. */
function isCoveredByGroup(groupValue: string) {
  return selectedStatuses.value.includes(groupValue)
}

function statusChoiceLabel(value: string): string {
  for (const group of statusChoices.value) {
    if (group.value === value) return group.label
    const child = group.children?.find((item) => item.value === value)
    if (child) return child.label
  }
  return value.replace(/^(category|loanstatus):/, '')
}

/** The filter card starts open. Closing it only hides the fields. */
const filtersOpen = ref(true)

/** Puts the filters back to an empty audience. The contact type stays, because a campaign needs one. */
function resetAudienceFilters() {
  selectedStatuses.value = []
  selectedLoanOfficers.value = []
  loanOfficerSearch.value = ''
  recipientSearch.value = ''
}

/** A dropdown adds one status, then resets so another can be picked. */
function addStatusFromSelect(event: Event) {
  const select = event.target as HTMLSelectElement
  const value = select.value
  select.value = ''
  if (!value || selectedStatuses.value.includes(value)) return
  toggleStatus(value)
}

watch(loanOfficerSearch, (q) => {
  if (loanOfficerSearchTimer) clearTimeout(loanOfficerSearchTimer)
  loanOfficerSearchTimer = setTimeout(async () => {
    try {
      const res = await marketingApi.fetchAdvancedAudienceOptions(q)
      if (q === loanOfficerSearch.value) loanOfficerChoices.value = res.loanOfficers
      rememberLoanOfficers(res.loanOfficers)
    } catch {
      /* keep the previous choices */
    }
  }, 250)
})

onMounted(() => {
  void loadAudienceOptions()
})

const bodyKey = computed(() =>
  JSON.stringify({
    ...buildSaveBody(),
    loanOfficerEmails: selectedLoanOfficers.value.map((lo) => lo.email),
    audienceStatuses: selectedStatuses.value
  })
)

/** What the recipients card lists: the search results while searching, else the filter result. */
const shownSample = computed(() => (searchTerm.value ? searchSample.value : sample.value))
const shownTotal = computed(() => (searchTerm.value ? searchTotal.value : total.value))
const shownPage = computed(() => (searchTerm.value ? searchPage.value : page.value))
const shownPending = computed(() => (searchTerm.value ? searchPending.value : previewPending.value))

const pageCount = computed(() => Math.max(1, Math.ceil(shownTotal.value / PREVIEW_PAGE_SIZE)))
const rangeFrom = computed(() =>
  shownTotal.value === 0 ? 0 : (shownPage.value - 1) * PREVIEW_PAGE_SIZE + 1
)
const rangeTo = computed(() => Math.min(shownTotal.value, shownPage.value * PREVIEW_PAGE_SIZE))
const visiblePages = computed(() => {
  const count = pageCount.value
  const current = shownPage.value
  const windowSize = 5
  const end = Math.min(count, Math.max(current + 2, windowSize))
  const start = Math.max(1, end - windowSize + 1)
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
})

/** One page of the full recipient list for the Preview pop-up, always for the current filters. */
function loadPreviewPage(args: { page: number, limit: number, search: string }) {
  return marketingApi.previewRecipientFilters({
    ...(JSON.parse(bodyKey.value) as Record<string, unknown>),
    page: args.page,
    limit: args.limit,
    search: args.search
  })
}

async function runPreview(body: Record<string, unknown>) {
  const seq = ++previewSeq
  previewPending.value = true
  previewError.value = ''
  try {
    const res = await marketingApi.previewRecipientFilters({
      ...body,
      page: page.value,
      limit: PREVIEW_PAGE_SIZE
    })
    if (seq !== previewSeq) return
    total.value = res.total
    sample.value = res.contacts
  } catch (e: unknown) {
    if (seq !== previewSeq) return
    previewError.value =
      e && typeof e === 'object' && 'data' in e
        ? String((e as { data?: { message?: string } }).data?.message ?? 'Could not count contacts')
        : 'Could not count contacts'
    total.value = 0
    sample.value = []
  } finally {
    if (seq === previewSeq) previewPending.value = false
  }
}

async function runSearch() {
  const seq = ++searchSeq
  searchPending.value = true
  try {
    const res = await marketingApi.previewRecipientFilters({
      ...(JSON.parse(bodyKey.value) as Record<string, unknown>),
      page: searchPage.value,
      limit: PREVIEW_PAGE_SIZE,
      search: searchTerm.value
    })
    if (seq !== searchSeq) return
    searchTotal.value = res.total
    searchSample.value = res.contacts
  } catch {
    if (seq !== searchSeq) return
    searchTotal.value = 0
    searchSample.value = []
  } finally {
    if (seq === searchSeq) searchPending.value = false
  }
}

/** Move through the matching contacts (or the search results); the filter itself is unchanged. */
function goToPage(next: number) {
  const clamped = Math.min(pageCount.value, Math.max(1, next))
  if (clamped === shownPage.value || !ready.value) return
  if (searchTerm.value) {
    searchPage.value = clamped
    void runSearch()
    return
  }
  page.value = clamped
  void runPreview(JSON.parse(bodyKey.value) as Record<string, unknown>)
}

function clearRecipientSearch() {
  recipientSearch.value = ''
}

// Re-run the search when the text or the filters change (always from the first page).
watch([recipientSearch, bodyKey, ready], () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchSeq += 1
  searchPage.value = 1
  if (!searchTerm.value || !ready.value) {
    searchSample.value = []
    searchTotal.value = 0
    searchPending.value = false
    return
  }
  searchPending.value = true
  searchTimer = setTimeout(() => void runSearch(), 350)
})

watch(
  [ready, bodyKey],
  ([isReady]) => {
    if (previewTimer) clearTimeout(previewTimer)
    page.value = 1
    if (!isReady) {
      previewSeq += 1
      total.value = 0
      sample.value = []
      previewOpen.value = false
      previewPending.value = false
      return
    }
    previewTimer = setTimeout(() => {
      void runPreview(JSON.parse(bodyKey.value) as Record<string, unknown>)
    }, 350)
  },
  { immediate: true }
)

watch(
  [ready, bodyKey, total],
  () => {
    emit('update', {
      body: ready.value ? (JSON.parse(bodyKey.value) as Record<string, unknown>) : null,
      ready: ready.value,
      total: total.value
    })
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  if (previewTimer) clearTimeout(previewTimer)
  if (searchTimer) clearTimeout(searchTimer)
  if (loanOfficerSearchTimer) clearTimeout(loanOfficerSearchTimer)
})
</script>

<template>
  <div class="space-y-5">
    <div
      v-if="loadError"
      class="rounded-xl border border-red-200/90 bg-red-50 px-4 py-3 text-sm text-red-800"
      role="alert"
    >
      {{ loadError }}
    </div>

    <div
      v-if="loadPending"
      class="h-24 animate-pulse rounded-xl bg-slate-100"
      aria-hidden="true"
    />

    <template v-else-if="data">
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
            @click="resetAudienceFilters"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M4 4v6h6" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M20 20v-6h-6" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M20 10a8 8 0 00-14.9-3M4 14a8 8 0 0014.9 3" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            Reset
          </button>
        </div>
        <div class="relative z-30 overflow-visible rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div class="flex items-center gap-3 px-4 py-4 sm:px-5">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
              <TenantCampaignFilterIcon name="filter" class="h-4 w-4" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold text-slate-900">Set your filters</span>
              <span class="block text-xs text-slate-500">Narrow down your recipients with precise filters.</span>
            </span>
            <button
              type="button"
              class="inline-flex h-9 items-center justify-center rounded-lg px-2 text-slate-400 hover:bg-slate-50 hover:text-slate-700"
              :aria-expanded="filtersOpen"
              aria-label="Show or hide filters"
              @click="filtersOpen = !filtersOpen"
            >
              <svg class="h-4 w-4 transition" :class="filtersOpen ? 'rotate-180' : ''" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M5 8l5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
          <div v-show="filtersOpen" class="space-y-4 border-t border-slate-100 px-4 py-4 sm:px-5">
            <div class="grid grid-cols-1 gap-x-8 gap-y-4 xl:grid-cols-2">
              <div class="grid min-w-0 grid-cols-[10.5rem_minmax(0,1fr)] items-center gap-3">
                <label for="campaign-filter-contact-type" class="flex items-center gap-2 whitespace-nowrap text-sm font-medium text-slate-700">
                  <TenantCampaignFilterIcon name="person" class="h-4 w-4 text-slate-500" />
                  Contact type
                </label>
                <div class="min-w-0 flex-1">
                  <TenantFilterSelect
                    id="campaign-filter-contact-type"
                    v-model="form.audience"
                    label="Contact type"
                    variant="plain"
                    :options="audienceFieldSelectOptions"
                    :disabled="!audienceOptions.length"
                  />
                  <p v-if="!audienceOptions.length" class="mt-2 text-sm text-slate-500">
                    Add at least one enabled contact type under tenant contact types (Admin).
                  </p>
                </div>
              </div>

              <div
                v-if="loanOfficerChoices.length || loanOfficerSearch || selectedLoanOfficers.length"
                class="grid min-w-0 grid-cols-[10.5rem_minmax(0,1fr)] items-start gap-3"
              >
                <label for="campaign-filter-loan-officer" class="flex items-center gap-2 whitespace-nowrap pt-2.5 text-sm font-medium text-slate-700">
                  <TenantCampaignFilterIcon name="shield" class="h-4 w-4 text-slate-500" />
                  Loan officer
                </label>
                <div class="min-w-0 flex-1">
                  <div v-if="selectedLoanOfficers.length" class="mb-2 flex flex-wrap gap-1.5">
                    <span
                      v-for="lo in selectedLoanOfficers"
                      :key="lo.email"
                      class="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white py-1 pl-1 pr-1.5 text-xs font-semibold text-sky-900"
                    >
                      <span class="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold" :class="avatarTone(lo.email)">{{ initials(lo.name) }}</span>
                      {{ lo.name }}
                      <button type="button" class="flex h-5 w-5 items-center justify-center rounded-full text-sky-700 hover:bg-sky-100" :aria-label="`Remove ${lo.name}`" @click="removeLoanOfficer(lo.email)">×</button>
                    </span>
                  </div>
                  <div class="relative">
                    <TenantCampaignFilterIcon name="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="campaign-filter-loan-officer"
                      v-model="loanOfficerSearch"
                      type="search"
                      autocomplete="off"
                      placeholder="Search loan officers..."
                      class="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
                      @focus="loanOfficerOpen = true"
                      @blur="loanOfficerOpen = false"
                      @keydown.esc="loanOfficerOpen = false"
                    >
                    <ul
                      v-if="loanOfficerOpen && availableLoanOfficers.length"
                      class="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg"
                    >
                      <li v-for="lo in availableLoanOfficers" :key="lo.email">
                        <button type="button" class="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-slate-50" @mousedown.prevent @click="addLoanOfficer(lo)">
                          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold" :class="avatarTone(lo.email)">{{ initials(lo.name) }}</span>
                          <span class="min-w-0 flex-1">
                            <span class="block truncate font-medium text-slate-900">{{ lo.name }}</span>
                            <span class="block truncate text-xs text-slate-500">{{ lo.email }}</span>
                          </span>
                        </button>
                      </li>
                    </ul>
                  </div>
                  <p v-if="loanOfficerSearch && !availableLoanOfficers.length" class="mt-2 text-sm text-slate-500">
                    No loan officers match “{{ loanOfficerSearch }}”.
                  </p>
                </div>
              </div>

              <div v-if="statusChoices.length" class="grid min-w-0 grid-cols-[10.5rem_minmax(0,1fr)] items-center gap-3">
                <label class="flex items-center gap-2 whitespace-nowrap text-sm font-medium text-slate-700" for="status-group-filter">
                  <TenantCampaignFilterIcon name="users" class="h-4 w-4 text-slate-500" />
                  Status group
                </label>
                <div class="relative min-w-0">
                <select
                  id="status-group-filter"
                  class="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-9 text-sm text-slate-800 focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
                  aria-label="Status group"
                  data-testid="status-group-filter"
                  @change="addStatusFromSelect"
                >
                  <option value="">Any group</option>
                  <option v-for="s in statusChoices" :key="s.value" :value="s.value" :disabled="selectedStatuses.includes(s.value)">
                    {{ s.label }} ({{ s.count.toLocaleString() }})
                  </option>
                </select>
                <svg class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path d="M5 8l5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                </div>
              </div>

              <div v-if="hasSpecificStatuses" class="grid min-w-0 grid-cols-[10.5rem_minmax(0,1fr)] items-center gap-3">
                <label class="flex items-center gap-2 whitespace-nowrap text-sm font-medium text-slate-700" for="specific-status-filter">
                  <TenantCampaignFilterIcon name="pulse" class="h-4 w-4 text-slate-500" />
                  Specific status
                </label>
                <div class="relative min-w-0">
                <select
                  id="specific-status-filter"
                  class="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-9 text-sm text-slate-800 focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
                  aria-label="Specific status"
                  data-testid="specific-status-filter"
                  @change="addStatusFromSelect"
                >
                  <option value="">Any specific status</option>
                  <optgroup v-for="s in groupsWithStatuses" :key="`group-${s.value}`" :label="s.label">
                    <option
                      v-for="c in s.children"
                      :key="c.value"
                      :value="c.value"
                      :disabled="isCoveredByGroup(s.value) || selectedStatuses.includes(c.value)"
                    >
                      {{ c.label }} ({{ c.count.toLocaleString() }})
                    </option>
                  </optgroup>
                </select>
                <svg class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <path d="M5 8l5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                </div>
              </div>
            </div>

            <div v-if="selectedStatuses.length" class="flex flex-wrap items-center gap-1.5">
              <span class="mr-1 text-xs font-medium text-slate-500">Selected</span>
              <button
                v-for="value in selectedStatuses"
                :key="value"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-1 pl-2.5 pr-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200"
                @click="toggleStatus(value)"
              >
                {{ statusChoiceLabel(value) }}
                <span class="sr-only">Remove</span>
                <span aria-hidden="true" class="text-slate-500">×</span>
              </button>
            </div>
          </div>
        </div>

      <div
        v-if="form.filterGroups.length"
        class="space-y-5 border-t border-slate-100 pt-6"
      >
      <div>
        <p class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <TenantCampaignFilterIcon name="filter" class="h-4 w-4 text-slate-400" />
          More filters
        </p>
      </div>

      <template v-for="(group, gIdx) in form.filterGroups" :key="gIdx">
        <div
          v-if="gIdx > 0"
          class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"
        >
          <div class="h-px flex-1 bg-slate-200" aria-hidden="true" />
          <div class="flex rounded-full border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              class="rounded-full px-3 py-1"
              :class="form.groupJoins[gIdx - 1] === 'and' ? 'bg-slate-900 text-white' : 'text-slate-600'"
              @click="form.groupJoins[gIdx - 1] = 'and'"
            >
              And
            </button>
            <button
              type="button"
              class="rounded-full px-3 py-1"
              :class="form.groupJoins[gIdx - 1] === 'or' ? 'bg-amber-500 text-white' : 'text-slate-600'"
              @click="form.groupJoins[gIdx - 1] = 'or'"
            >
              Or
            </button>
          </div>
          <div class="h-px flex-1 bg-slate-200" aria-hidden="true" />
        </div>

        <div class="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 sm:p-4">
          <div class="mb-3 flex items-center justify-between gap-3">
            <p class="text-sm font-semibold text-slate-900">Group {{ gIdx + 1 }}</p>
            <button
              type="button"
              class="text-xs font-semibold text-red-700 hover:underline"
              @click="removeFilterGroup(gIdx)"
            >
              Remove group
            </button>
          </div>

          <div
            v-for="(row, idx) in group.rows"
            :key="idx"
            class="mb-3 last:mb-0"
          >
            <div
              v-if="showCombineBeforeFormRow(group, idx)"
              class="mb-3 flex justify-center"
            >
              <div class="flex rounded-full border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  class="rounded-full px-3 py-1 text-xs font-semibold"
                  :class="group.joins[joinSlotBeforeFormRow(group, idx)] === 'and' ? 'bg-slate-900 text-white' : 'text-slate-500'"
                  @click="group.joins[joinSlotBeforeFormRow(group, idx)] = 'and'"
                >
                  And
                </button>
                <button
                  type="button"
                  class="rounded-full px-3 py-1 text-xs font-semibold"
                  :class="group.joins[joinSlotBeforeFormRow(group, idx)] === 'or' ? 'bg-amber-500 text-white' : 'text-slate-500'"
                  @click="group.joins[joinSlotBeforeFormRow(group, idx)] = 'or'"
                >
                  Or
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 rounded-xl border border-white bg-white p-3 shadow-sm">
              <div>
                <label
                  :for="`campaign-filter-${gIdx}-${idx}`"
                  class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-sky-800"
                >
                  Field
                </label>
                <TenantFilterSelect
                  :id="`campaign-filter-${gIdx}-${idx}`"
                  v-model="row.recipientFilterId"
                  label="Field"
                  variant="field"
                  :options="recipientFilterSelectOptions(idx)"
                  @change="onRowFilterChange(row)"
                />
              </div>
              <div
                v-if="row.recipientFilterId"
              >
                <label
                  :for="`campaign-filter-value-${gIdx}-${idx}`"
                  class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-emerald-800"
                >
                  Value
                </label>
                <template v-if="showPropertyRowFor(row) && rowRegistryTokens(row).length > 1">
                  <TenantFilterSelect
                    :id="`campaign-filter-value-${gIdx}-${idx}`"
                    v-model="row.listPropertyValue"
                    label="Value"
                    variant="field"
                    :options="registryValueSelectOptions(row)"
                  />
                </template>
                <p
                  v-else-if="showPropertyRowFor(row) && rowRegistryTokens(row).length === 1"
                  class="break-words rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 text-sm text-slate-900"
                >
                  {{ rowRegistryValueDisplay(row) }}
                </p>
                <input
                  v-else-if="showPropertyRowFor(row)"
                  :id="`campaign-filter-value-${gIdx}-${idx}`"
                  v-model="row.listPropertyValue"
                  type="text"
                  maxlength="2000"
                  class="w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
                  :placeholder="propertyValuePlaceholderFor(row)"
                >
              </div>
              <div class="flex justify-end">
                <button
                  type="button"
                  class="text-xs font-semibold text-red-700 hover:underline"
                  @click="removeFilterRow(gIdx, idx)"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>

          <button
            v-if="canAddFilter"
            type="button"
            class="mt-3 w-full rounded-xl border border-dashed border-slate-300 bg-white/70 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-primary-300 hover:text-primary-800"
            @click="addFilterRow(gIdx)"
          >
            Add a condition to this group
          </button>
        </div>
      </template>
      </div>

      <div
        class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        aria-live="polite"
      >
        <div class="flex items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600">
            <TenantCampaignFilterIcon
              name="users"
              class="h-5 w-5"
            />
          </span>
          <p
            v-if="!ready"
            class="text-sm text-slate-600"
          >
            <span v-if="reasons.length">{{ reasons[0] }}</span>
            <span v-else>Complete the filter to see who matches.</span>
          </p>
          <p
            v-else-if="previewPending"
            class="text-sm text-slate-500"
          >
            Counting contacts…
          </p>
          <p
            v-else-if="previewError"
            class="text-sm text-red-700"
          >
            {{ previewError }}
          </p>
          <div v-else class="min-w-0">
            <p class="text-lg font-semibold leading-tight text-slate-900">
              {{ total.toLocaleString() }} Recipient{{ total === 1 ? '' : 's' }}
            </p>
            <p class="text-xs text-slate-500">Matching your selected filters</p>
          </div>
          <button
            type="button"
            class="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!ready || previewPending || !!previewError || total === 0"
            @click="previewOpen = true"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" stroke-linejoin="round" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
            Preview
          </button>
        </div>
        <template v-if="ready && !previewPending && !previewError">
          <div
            v-if="total > 0"
            class="relative px-4 py-3 sm:px-5"
          >
            <svg
              class="pointer-events-none absolute left-8 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 sm:left-8"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              aria-hidden="true"
            >
              <circle cx="9" cy="9" r="5.5" />
              <path d="m13.5 13.5 3.5 3.5" stroke-linecap="round" />
            </svg>
            <input
              v-model="recipientSearch"
              type="search"
              class="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
              placeholder="Search recipients by name or email..."
              aria-label="Search recipients"
              data-testid="recipient-search"
              autocomplete="off"
            >
            <button
              v-if="recipientSearch"
              type="button"
              class="absolute right-7 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-700 sm:right-8"
              aria-label="Clear search"
              @click="clearRecipientSearch"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M5 5l10 10M15 5L5 15" stroke-linecap="round" />
              </svg>
            </button>
          </div>
          <p
            v-if="searchTerm && searchPending"
            class="px-4 py-4 text-sm text-slate-500"
          >
            Searching…
          </p>
          <p
            v-else-if="searchTerm && !shownSample.length"
            class="px-4 py-4 text-sm text-slate-500"
            data-testid="recipient-search-empty"
          >
            No recipients match "{{ searchTerm }}".
          </p>
          <ul v-else-if="shownSample.length" class="divide-y divide-slate-100">
            <li
              v-for="c in shownSample"
              :key="c.id"
              class="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-5"
            >
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                :class="avatarTone(c.email || c.name)"
              >{{ initials(c.name) }}</span>
              <span class="min-w-0 flex-1">
                <span class="block truncate font-medium text-slate-900">{{ c.name }}</span>
                <span class="block truncate text-xs text-slate-500">{{ c.email }}</span>
              </span>
              <span
                v-if="c.status"
                class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                :class="statusTone(c.status).badge"
              >
                <span class="h-1.5 w-1.5 rounded-full" :class="statusTone(c.status).dot" />
                {{ borrowerStatusLabel(c.status) }}
              </span>
            </li>
          </ul>
          <div
            v-if="shownTotal > 0 && !(searchTerm && !shownSample.length)"
            class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:px-5"
          >
            <p class="text-xs text-slate-500">
              Showing {{ rangeFrom.toLocaleString() }}–{{ rangeTo.toLocaleString() }} of {{ shownTotal.toLocaleString() }} results
            </p>
            <div v-if="pageCount > 1" class="flex items-center gap-1">
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                :disabled="shownPage <= 1 || shownPending"
                aria-label="Previous page"
                @click="goToPage(shownPage - 1)"
              >
                ‹
              </button>
              <button
                v-for="n in visiblePages"
                :key="n"
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold"
                :class="n === shownPage ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
                @click="goToPage(n)"
              >
                {{ n }}
              </button>
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                :disabled="shownPage >= pageCount || shownPending"
                aria-label="Next page"
                @click="goToPage(shownPage + 1)"
              >
                ›
              </button>
            </div>
          </div>
        </template>
      </div>
      </div>
    </template>

    <TenantCampaignRecipientPreviewModal
      :open="previewOpen"
      title="Recipients matching your filters"
      :load="loadPreviewPage"
      :refresh-key="bodyKey"
      @close="previewOpen = false"
    />
  </div>
</template>
