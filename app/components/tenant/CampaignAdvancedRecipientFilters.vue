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
import { usStateCode, usStateFilterOptions } from '~~/shared/utils/usStates'
import { sanitizeZipInput, zipFilterValue } from '~~/shared/utils/zipCode'
import { categoryTokensFromStatuses } from '~~/shared/marketingStatusCategories'
import { lendingQbStatusTokensFromStatuses } from '~~/shared/lendingQbStatusCategories'
import type { Ref } from 'vue'
import type { TenantContactLoanFile } from '~/types/tenantContact'
import type { AdvancedRecipientFiltersInitial } from '~~/shared/campaignAdvancedRecipientFilters'
import {
  addDedicatedFilterRow,
  addressDropdownPlaceholder,
  floatingMenuStyle,
  statusTriggerLabel,
  toggleEmailSelection,
  withBuiltinFiltersForAudience
} from '~~/shared/utils/advancedRecipientFilterUi'

export interface CampaignAdvancedRecipientFiltersPayload {
  /** Body for POST /campaigns `advancedRecipientFilters`. Null until the filter is valid. */
  body: Record<string, unknown> | null
  /** Filter form is valid (audience + complete conditions). */
  ready: boolean
  /** Marketable contacts matching the filter (server count). */
  total: number
  /** True while the count for the CURRENT filters is still being fetched (`total` is stale). */
  counting: boolean
}

interface PreviewContact {
  id: string
  email: string
  name: string
  status: string
  city: string
  state: string
  address?: string
  loanNumber?: string
  applicationNumber?: string
  loanFiles?: TenantContactLoanFile[]
}

const props = defineProps<{
  /** Saved values to reopen (editing a filter-built campaign). Applied once, after the form loads. */
  initial?: AdvancedRecipientFiltersInitial | null
}>()

const emit = defineEmits<{
  update: [payload: CampaignAdvancedRecipientFiltersPayload]
}>()

// "All types" is the default contact type here; the classic recipient list pages don't get it.
const rl = useRecipientListForm({ mode: 'create', allowAllTypes: true })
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
/** How many recipients the side list shows at once, so it stays level with the filters. */
const PREVIEW_PAGE_SIZE = 8

const sample = ref<PreviewContact[]>([])
const page = ref(1)
const previewOpen = ref(false)
const previewPending = ref(false)
/**
 * True from the moment the filters change until the count for them arrives. The number shown (and
 * sent to the page) before that belongs to the OLD filters, so the page must not trust it.
 */
const countStale = ref(false)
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
/** Builtin fields already fetched per contact type, so switching back never shows another type's. */
const builtinResults = new Map<
  string,
  Awaited<ReturnType<typeof marketingApi.fetchAdvancedBuiltinFilters>>['filters']
>()
/** The contact type the form most recently asked for; a slower earlier answer must not replace it. */
let latestBuiltinAudience = ''

function applyBuiltinFilters(aud: string) {
  const builtins = builtinResults.get(aud)
  if (!builtins || !data.value || latestBuiltinAudience !== aud) return
  data.value = {
    ...data.value,
    recipientFilters: withBuiltinFiltersForAudience(
      data.value.recipientFilters,
      builtins,
      aud,
      isBuiltinFilterId
    )
  }
}

function loadBuiltinFilters(audience: string): Promise<void> {
  const aud = audience.trim().toLowerCase()
  if (!aud || !data.value) return Promise.resolve()
  latestBuiltinAudience = aud
  if (builtinResults.has(aud)) {
    applyBuiltinFilters(aud)
    return Promise.resolve()
  }
  const existing = builtinLoads.get(aud)
  if (existing) return existing
  const load = (async () => {
    try {
      const res = await marketingApi.fetchAdvancedBuiltinFilters(aud)
      builtinResults.set(aud, res.filters)
      applyBuiltinFilters(aud)
    } catch {
      // registry filters still work; retry on the next change
    } finally {
      builtinLoads.delete(aud)
    }
  })()
  builtinLoads.set(aud, load)
  return load
}

// Depends on "data has loaded" (a boolean), not on `data` itself: applying the builtin fields
// replaces `data`, which must not trigger another load.
watch(
  [() => Boolean(data.value), () => form.audience],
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

/** "All Status" in the dropdown: nothing is limited, so the picks are cleared. */
function clearStatuses() {
  selectedStatuses.value = []
  statusMenuOpen.value = false
}

const statusTriggerText = computed(() =>
  statusTriggerLabel(selectedStatuses.value.map((value) => statusChoiceLabel(value)))
)

function statusChoiceLabel(value: string): string {
  for (const group of statusChoices.value) {
    if (group.value === value) return group.label
    const child = group.children?.find((item) => item.value === value)
    if (child) return child.label
  }
  return value.replace(/^(category|loanstatus|special):/, '')
}

/** The filter card starts open. Closing it only hides the fields. */
const filtersOpen = ref(true)

/** Puts the filters back to an empty audience. The contact type stays, because a campaign needs one. */
type AddressFilterField = {
  id: string
  label: string
  placeholder: string
  icon: 'mail' | 'pin'
  /** Typed text (street, email contains) instead of a dropdown of values. */
  text?: boolean
}

const ADDRESS_FILTER_FIELDS: AddressFilterField[] = [
  { id: 'builtin:state', label: 'State', placeholder: 'All states', icon: 'pin' },
  { id: 'builtin:city', label: 'City', placeholder: 'Type a city...', icon: 'pin', text: true },
  { id: 'builtin:zip', label: 'ZIP code', placeholder: 'Type a 5-digit ZIP code...', icon: 'pin', text: true },
  { id: 'builtin:street', label: 'Street address', placeholder: 'Type a street or part of one...', icon: 'pin', text: true },
  { id: 'builtin:county', label: 'County', placeholder: 'Type a county...', icon: 'pin', text: true }
]
const EMAIL_FILTER_ID = 'builtin:email'
const dedicatedAddressIds = new Set([...ADDRESS_FILTER_FIELDS.map((field) => field.id), EMAIL_FILTER_ID])
const TEXT_FILTER_IDS = ADDRESS_FILTER_FIELDS.filter((f) => f.text).map((f) => f.id)

function isDedicatedAddressFilter(id: string): boolean {
  return dedicatedAddressIds.has(id)
}

function groupHasExtraFilters(group: { rows: { recipientFilterId: string }[] }): boolean {
  return group.rows.some((row) => row.recipientFilterId && !isDedicatedAddressFilter(row.recipientFilterId))
}

function addressFilterCurrent(id: string): string {
  for (const group of form.filterGroups) {
    for (const row of group.rows) {
      if (row.recipientFilterId === id) return row.listPropertyValue
    }
  }
  return ''
}

function addressFilterChoices(id: string): { value: string; label: string }[] {
  const filter = data.value?.recipientFilters.find((row) => row.id === id)
  return (filter?.valueOptions ?? [])
    .map((value) => String(value ?? '').trim())
    .filter(Boolean)
    .map((value) => ({ value, label: value }))
}

/** Always shown (disabled with a note when no contact has a value yet), so the fields never vanish. */
const addressFilterFields = ADDRESS_FILTER_FIELDS

const STATE_FILTER_ID = 'builtin:state'
const ZIP_FILTER_ID = 'builtin:zip'

function addressFilterHasValues(id: string): boolean {
  // Every US state is always offered, so State never needs contacts to hold a value first.
  if (id === STATE_FILTER_ID) return true
  return addressFilterChoices(id).length > 0 || Boolean(addressFilterCurrent(id))
}

/** The State dropdown shows a saved "Texas" as its "TX" choice. */
function addressFilterSelected(id: string): string {
  const current = addressFilterCurrent(id)
  return id === STATE_FILTER_ID ? (usStateCode(current) ?? current) : current
}

/** A blank join fails the preview request, so dedicated filters join with And. */
function fillBlankJoins(group: { rows: { recipientFilterId: string }[]; joins: string[] }) {
  const need = Math.max(0, group.rows.filter((row) => row.recipientFilterId.trim()).length - 1)
  while (group.joins.length < need) group.joins.push('and')
  if (group.joins.length > need) group.joins.splice(need)
  for (let index = 0; index < need; index++) {
    if (group.joins[index] !== 'and' && group.joins[index] !== 'or') group.joins[index] = 'and'
  }
}

function fillDedicatedJoins() {
  for (const group of form.filterGroups) {
    const ids = group.rows.map((row) => row.recipientFilterId.trim()).filter(Boolean)
    if (ids.some((id) => !isDedicatedAddressFilter(id))) continue
    fillBlankJoins(group)
  }
}

function dropEmptyFilterGroups() {
  for (let index = form.filterGroups.length - 1; index >= 0; index--) {
    const group = form.filterGroups[index]
    if (group?.rows.some((row) => row.recipientFilterId.trim())) continue
    form.filterGroups.splice(index, 1)
    if (index === 0) form.groupJoins.splice(0, 1)
    else form.groupJoins.splice(index - 1, 1)
  }
}

function setAddressFilter(id: string, value: string) {
  for (const group of form.filterGroups) {
    for (let index = group.rows.length - 1; index >= 0; index--) {
      if (group.rows[index]?.recipientFilterId === id) group.rows.splice(index, 1)
    }
  }
  const trimmed = value.trim()
  if (trimmed) {
    addDedicatedFilterRow(
      form.filterGroups,
      form.groupJoins,
      { recipientFilterId: id, listPropertyValue: trimmed },
      { isDedicated: isDedicatedAddressFilter, emailId: EMAIL_FILTER_ID }
    )
  }
  fillDedicatedJoins()
  dropEmptyFilterGroups()
}

/**
 * Dropdown menus are drawn on top of the page (teleported), because the form card clips anything
 * that sticks out of it. This keeps the menu glued under (or above) its field while it is open.
 */
function useFloatingMenu(isOpen: Ref<boolean>, anchor: Ref<HTMLElement | null>) {
  const style = ref<Record<string, string>>({})
  const update = () => {
    if (!anchor.value || !import.meta.client) return
    style.value = floatingMenuStyle(anchor.value.getBoundingClientRect(), {
      width: window.innerWidth,
      height: window.innerHeight
    })
  }
  const stop = () => {
    window.removeEventListener('scroll', update, true)
    window.removeEventListener('resize', update)
  }
  watch(isOpen, (open) => {
    stop()
    if (!open || !import.meta.client) return
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
  })
  onBeforeUnmount(stop)
  return style
}

const loanOfficerAnchorRef = ref<HTMLElement | null>(null)
const emailAnchorRef = ref<HTMLElement | null>(null)
const loanOfficerMenuStyle = useFloatingMenu(loanOfficerOpen, loanOfficerAnchorRef)

/** Email: "All emails", or one or more specific emails (a contact matches any of them). */
const emailMode = ref<'all' | 'specific'>('all')
const emailSearch = ref('')
const emailChoices = ref<{ email: string; name: string }[]>([])
const emailOpen = ref(false)
const emailMenuStyle = useFloatingMenu(emailOpen, emailAnchorRef)
let emailTimer: ReturnType<typeof setTimeout> | undefined

function selectedEmailValues(): string[] {
  const out: string[] = []
  for (const group of form.filterGroups) {
    for (const row of group.rows) {
      if (row.recipientFilterId !== EMAIL_FILTER_ID) continue
      const value = row.listPropertyValue.trim()
      if (value && !out.some((email) => email.toLowerCase() === value.toLowerCase())) out.push(value)
    }
  }
  return out
}

const selectedEmails = computed(() => selectedEmailValues())

/** The emails offered in the dropdown; the ones already chosen are marked, and picking one again removes it. */
const visibleEmailChoices = computed(() => {
  const picked = new Set(selectedEmails.value.map((email) => email.toLowerCase()))
  return emailChoices.value.map((choice) => ({ ...choice, picked: picked.has(choice.email.toLowerCase()) }))
})

async function loadEmailChoices(q: string) {
  try {
    const res = await marketingApi.fetchAdvancedEmailOptions(form.audience, q)
    if (q === emailSearch.value) emailChoices.value = res.emails
  } catch {
    emailChoices.value = []
  }
}

watch([emailSearch, emailMode, () => form.audience], () => {
  clearTimeout(emailTimer)
  if (emailMode.value !== 'specific') return
  emailTimer = setTimeout(() => void loadEmailChoices(emailSearch.value), 250)
})

watch(emailMode, (mode) => {
  if (mode !== 'all') return
  setSelectedEmails([])
  emailSearch.value = ''
  emailChoices.value = []
})

/** A saved audience with specific emails reopens in "Specific email" mode. */
watch(
  selectedEmails,
  (value) => {
    if (value.length && emailMode.value !== 'specific') emailMode.value = 'specific'
  },
  { immediate: true }
)

/**
 * The picked emails live in their own group, joined with Or, and that group is joined to the
 * other filters with And. A left-to-right chain would turn "state and email or email" into the
 * wrong match.
 */
function setSelectedEmails(emails: string[]) {
  const unique: string[] = []
  for (const raw of emails) {
    const value = raw.trim()
    if (!value || unique.some((email) => email.toLowerCase() === value.toLowerCase())) continue
    unique.push(value)
  }
  for (const group of form.filterGroups) {
    for (let index = group.rows.length - 1; index >= 0; index--) {
      if (group.rows[index]?.recipientFilterId === EMAIL_FILTER_ID) group.rows.splice(index, 1)
    }
  }
  fillDedicatedJoins()
  dropEmptyFilterGroups()
  if (!unique.length) return
  form.filterGroups.push({
    rows: unique.map((email) => ({ recipientFilterId: EMAIL_FILTER_ID, listPropertyValue: email })),
    joins: unique.slice(1).map(() => 'or')
  })
  const slot = form.filterGroups.length - 2
  if (slot >= 0 && form.groupJoins[slot] !== 'and' && form.groupJoins[slot] !== 'or') {
    form.groupJoins[slot] = 'and'
  }
}

function pickEmail(email: string) {
  setSelectedEmails(toggleEmailSelection(selectedEmailValues(), email))
}

/** Typed address/email filters: the box shows what you type, the filter applies after a short pause. */
const textDrafts = reactive<Record<string, string>>({})
const textTimers: Record<string, ReturnType<typeof setTimeout> | undefined> = {}
for (const id of TEXT_FILTER_IDS) {
  watch(
    () => addressFilterCurrent(id),
    (value) => {
      if (value !== (textDrafts[id] ?? '')) textDrafts[id] = value
    }
  )
  watch(
    () => textDrafts[id],
    (value) => {
      clearTimeout(textTimers[id])
      textTimers[id] = setTimeout(() => {
        if (textDrafts[id] !== value) return
        // A ZIP only applies once it is complete (or cleared), never half typed.
        const next = id === ZIP_FILTER_ID ? zipFilterValue(value) : (value ?? '')
        if (next === null) return
        if (next.trim() === addressFilterCurrent(id).trim()) return
        setAddressFilter(id, next)
      }, 300)
    }
  )
}

function resetAudienceFilters() {
  selectedStatuses.value = []
  selectedLoanOfficers.value = []
  loanOfficerSearch.value = ''
  recipientSearch.value = ''
  for (const id of TEXT_FILTER_IDS) {
    clearTimeout(textTimers[id])
    textDrafts[id] = ''
  }
  for (const id of dedicatedAddressIds) setAddressFilter(id, '')
  // "More filters" conditions are part of the audience too: Reset clears them as well.
  form.filterGroups.splice(0, form.filterGroups.length)
  form.groupJoins.splice(0, form.groupJoins.length)
  emailMode.value = 'all'
  emailSearch.value = ''
}

/** A dropdown adds one status, then resets so another can be picked. */
function addStatusFromSelect(value: string) {
  if (!value || selectedStatuses.value.includes(value)) return
  toggleStatus(value)
}

const statusMenuOpen = ref(false)
const statusMenuRef = ref<HTMLElement | null>(null)
const expandedStatusGroups = ref<string[]>([])

function statusGroupChildren(group: StatusChoice) {
  if (isCoveredByGroup(group.value)) return []
  return (group.children ?? []).filter((child) => !selectedStatuses.value.includes(child.value))
}

function toggleStatusGroupOpen(value: string) {
  expandedStatusGroups.value = expandedStatusGroups.value.includes(value)
    ? expandedStatusGroups.value.filter((item) => item !== value)
    : [...expandedStatusGroups.value, value]
}

function pickStatus(value: string) {
  addStatusFromSelect(value)
  statusMenuOpen.value = false
}

function onStatusMenuPointerDown(event: MouseEvent) {
  if (!statusMenuOpen.value) return
  const target = event.target
  if (!(target instanceof Node) || statusMenuRef.value?.contains(target)) return
  statusMenuOpen.value = false
}

const emailModeOptions = [
  { value: 'all', label: 'All emails' },
  { value: 'specific', label: 'Specific email' }
]

function addressSelectOptions(field: AddressFilterField) {
  if (field.id === STATE_FILTER_ID) {
    const options = usStateFilterOptions(addressFilterChoices(field.id).map((c) => c.value))
    const current = addressFilterSelected(field.id)
    if (current && !options.some((o) => o.value === current)) options.push({ value: current, label: current })
    return [{ value: '', label: field.placeholder }, ...options]
  }
  const choices = addressFilterChoices(field.id)
  const current = addressFilterCurrent(field.id)
  if (current && !choices.some((c) => c.value === current)) choices.unshift({ value: current, label: current })
  const hasValues = choices.length > 0
  return [{ value: '', label: addressDropdownPlaceholder(field.placeholder, field.label, hasValues) }, ...choices]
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
  document.addEventListener('mousedown', onStatusMenuPointerDown)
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
/** The count for the current filters has not arrived yet (the old number must not be shown). */
const countLoading = computed(() => ready.value && countStale.value)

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
    if (seq === previewSeq) {
      previewPending.value = false
      countStale.value = false
    }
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
      countStale.value = false
      return
    }
    countStale.value = true
    previewTimer = setTimeout(() => {
      void runPreview(JSON.parse(bodyKey.value) as Record<string, unknown>)
    }, 350)
  },
  { immediate: true }
)

watch(
  [ready, bodyKey, total, countStale],
  () => {
    emit('update', {
      body: ready.value ? (JSON.parse(bodyKey.value) as Record<string, unknown>) : null,
      ready: ready.value,
      total: total.value,
      counting: ready.value && countStale.value
    })
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onStatusMenuPointerDown)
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

    <TenantCampaignAdvancedRecipientFiltersSkeleton v-if="loadPending" />

    <template v-else-if="data">
      <div class="grid items-start gap-8 lg:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)]">
        <div class="min-w-0 space-y-6">
        <div class="relative z-30">
          <div class="mb-4 flex items-center gap-3">
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold text-slate-900">Filters</span>
              <span class="block text-xs text-slate-500">Narrow who receives this campaign.</span>
            </span>
            <button
              type="button"
              class="text-sm font-medium text-slate-500 hover:text-slate-900"
              @click="resetAudienceFilters"
            >
              Reset
            </button>
            <button
              type="button"
              class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              :aria-expanded="filtersOpen"
              aria-label="Show or hide filters"
              @click="filtersOpen = !filtersOpen"
            >
              <svg class="h-4 w-4 transition" :class="filtersOpen ? 'rotate-180' : ''" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M5 8l5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
          <div v-if="selectedStatuses.length" class="mb-5 rounded-xl bg-primary-50/70 px-3 py-3">
            <div class="mb-2 flex items-center justify-between gap-2">
              <p class="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary-800">
                Selected
                <span class="ml-1 tabular-nums text-primary-600">{{ selectedStatuses.length }}</span>
              </p>
              <button
                type="button"
                class="text-xs font-medium text-primary-700 hover:text-primary-900"
                @click="selectedStatuses.splice(0, selectedStatuses.length)"
              >
                Clear
              </button>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="value in selectedStatuses"
                :key="value"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-full bg-white py-1.5 pl-3 pr-2 text-xs font-semibold text-slate-900 shadow-sm shadow-slate-900/5 hover:bg-slate-50"
                @click="toggleStatus(value)"
              >
                {{ statusChoiceLabel(value) }}
                <span class="sr-only">Remove</span>
                <span aria-hidden="true" class="flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700">×</span>
              </button>
            </div>
          </div>
          <div v-show="filtersOpen" class="space-y-4">
            <div class="flex flex-col gap-4">
              <div class="flex min-w-0 flex-col gap-1.5">
                <label for="campaign-filter-contact-type" class="flex items-center gap-2 text-xs font-medium text-slate-500">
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
                class="flex min-w-0 flex-col gap-1.5"
              >
                <label for="campaign-filter-loan-officer" class="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <TenantCampaignFilterIcon name="shield" class="h-4 w-4 text-slate-500" />
                  Loan officer
                </label>
                <div class="min-w-0 flex-1">
                  <div v-if="selectedLoanOfficers.length" class="mb-2 flex flex-wrap gap-1.5">
                    <span
                      v-for="lo in selectedLoanOfficers"
                      :key="lo.email"
                      class="inline-flex items-center gap-1.5 rounded-full bg-sky-50 py-1 pl-1 pr-1.5 text-xs font-semibold text-sky-900"
                    >
                      <span class="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold" :class="avatarTone(lo.email)">{{ initials(lo.name) }}</span>
                      {{ lo.name }}
                      <button type="button" class="flex h-5 w-5 items-center justify-center rounded-full text-sky-700 hover:bg-sky-100" :aria-label="`Remove ${lo.name}`" @click="removeLoanOfficer(lo.email)">×</button>
                    </span>
                  </div>
                  <div ref="loanOfficerAnchorRef" class="relative">
                    <TenantCampaignFilterIcon name="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="campaign-filter-loan-officer"
                      v-model="loanOfficerSearch"
                      type="search"
                      autocomplete="off"
                      placeholder="Search loan officers..."
                      class="h-10 w-full rounded-lg bg-slate-100/80 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-100"
                      @focus="loanOfficerOpen = true"
                      @blur="loanOfficerOpen = false"
                      @keydown.esc="loanOfficerOpen = false"
                    >
                    <Teleport
                      v-if="loanOfficerOpen && availableLoanOfficers.length"
                      to="body"
                    >
                    <ul
                      class="fixed z-[200] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg"
                      :style="loanOfficerMenuStyle"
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
                    </Teleport>
                  </div>
                  <p v-if="loanOfficerSearch && !availableLoanOfficers.length" class="mt-2 text-sm text-slate-500">
                    No loan officers match “{{ loanOfficerSearch }}”.
                  </p>
                </div>
              </div>

              <div v-if="statusChoices.length" class="flex min-w-0 flex-col gap-1.5">
                <label class="flex items-center gap-2 text-xs font-medium text-slate-500" for="status-group-filter">
                  <TenantCampaignFilterIcon name="users" class="h-4 w-4 text-slate-500" />
                  Status
                </label>
                <div ref="statusMenuRef" class="relative min-w-0" data-testid="status-group-filter">
                  <button
                    id="status-group-filter"
                    type="button"
                    class="relative flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg bg-slate-100/80 px-3 text-left text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-100"
                    :aria-expanded="statusMenuOpen"
                    aria-haspopup="listbox"
                    @click="statusMenuOpen = !statusMenuOpen"
                  >
                    <span class="min-w-0 truncate">{{ statusTriggerText }}</span>
                    <svg class="h-4 w-4 shrink-0 text-slate-400 transition-transform" :class="statusMenuOpen ? 'rotate-180' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  <div
                    v-if="statusMenuOpen"
                    class="absolute left-0 right-0 top-full z-50 mt-1 max-h-80 overflow-y-auto rounded-xl border border-slate-200/90 bg-white py-1 shadow-lg shadow-slate-900/10"
                    role="listbox"
                    aria-label="Status"
                  >
                    <button
                      type="button"
                      class="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-sm font-semibold text-primary-900"
                      :class="selectedStatuses.length === 0 ? 'bg-primary-50/80' : 'hover:bg-slate-50'"
                      @click="clearStatuses"
                    >
                      <span class="min-w-0 truncate">All Status</span>
                      <svg v-if="selectedStatuses.length === 0" class="h-4 w-4 shrink-0 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                      </svg>
                    </button>
                    <div v-for="group in statusChoices" :key="group.value">
                      <div v-if="!selectedStatuses.includes(group.value)" class="flex items-stretch">
                        <button
                          type="button"
                          class="min-w-0 flex-1 px-4 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
                          @click="pickStatus(group.value)"
                        >
                          <span class="block truncate">{{ group.label }} ({{ group.count.toLocaleString() }})</span>
                        </button>
                        <button
                          v-if="statusGroupChildren(group).length"
                          type="button"
                          class="flex w-9 shrink-0 items-center justify-center text-slate-400 hover:bg-slate-50"
                          :aria-expanded="expandedStatusGroups.includes(group.value)"
                          :aria-label="`Show statuses in ${group.label}`"
                          @click="toggleStatusGroupOpen(group.value)"
                        >
                          <svg class="h-4 w-4 transition-transform" :class="expandedStatusGroups.includes(group.value) ? 'rotate-180' : ''" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                          </svg>
                        </button>
                      </div>
                      <div v-if="expandedStatusGroups.includes(group.value) && !selectedStatuses.includes(group.value)">
                        <button
                          v-for="child in statusGroupChildren(group)"
                          :key="child.value"
                          type="button"
                          class="flex w-full items-center px-4 py-2 pl-8 text-left text-sm text-slate-700 hover:bg-slate-50"
                          @click="pickStatus(child.value)"
                        >
                          <span class="min-w-0 truncate">{{ child.label }} ({{ child.count.toLocaleString() }})</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                v-for="field in addressFilterFields"
                :key="field.id"
                class="flex min-w-0 flex-col gap-1.5"
              >
                <label
                  class="flex items-center gap-2 text-xs font-medium text-slate-500"
                  :for="`address-filter-${field.id}`"
                >
                  <TenantCampaignFilterIcon :name="field.icon" class="h-4 w-4 text-slate-500" />
                  {{ field.label }}
                </label>
                <div class="relative min-w-0">
                  <input
                    v-if="field.text"
                    :id="`address-filter-${field.id}`"
                    v-model="textDrafts[field.id]"
                    type="search"
                    :maxlength="field.id === ZIP_FILTER_ID ? 5 : 200"
                    :inputmode="field.id === ZIP_FILTER_ID ? 'numeric' : undefined"
                    :placeholder="field.placeholder"
                    class="h-10 w-full rounded-lg bg-slate-100/80 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-100"
                    @input="field.id === ZIP_FILTER_ID && (textDrafts[field.id] = sanitizeZipInput(textDrafts[field.id]))"
                  >
                  <template v-else>
                    <TenantFilterSelect
                      :id="`address-filter-${field.id}`"
                      :model-value="addressFilterSelected(field.id)"
                      :label="field.label"
                      variant="plain"
                      :disabled="!addressFilterHasValues(field.id)"
                      :options="addressSelectOptions(field)"
                      @update:model-value="setAddressFilter(field.id, $event)"
                    />
                  </template>
                </div>
              </div>
              <div class="flex min-w-0 flex-col gap-4">
              <div class="flex min-w-0 flex-col gap-1.5">
                <label class="flex items-center gap-2 text-xs font-medium text-slate-500" for="email-mode-filter">
                  <TenantCampaignFilterIcon name="mail" class="h-4 w-4 text-slate-500" />
                  Email availability
                </label>
                <div class="min-w-0" data-testid="email-mode-filter">
                  <TenantFilterSelect
                    id="email-mode-filter"
                    v-model="emailMode"
                    label="Email availability"
                    variant="plain"
                    :options="emailModeOptions"
                  />
                </div>
              </div>
              <div
                v-if="emailMode === 'specific'"
                class="flex min-w-0 flex-col gap-1.5"
              >
                <label class="flex items-center gap-2 text-xs font-medium text-slate-500" for="specific-email-filter">
                  <TenantCampaignFilterIcon name="mail" class="h-4 w-4 text-slate-500" />
                  Select emails
                </label>
                <div class="min-w-0 space-y-2">
                  <div ref="emailAnchorRef" class="relative">
                    <TenantCampaignFilterIcon name="search" class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="specific-email-filter"
                      v-model="emailSearch"
                      type="search"
                      autocomplete="off"
                      placeholder="Search and select emails..."
                      class="h-10 w-full rounded-lg bg-slate-100/80 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-100"
                      @focus="emailOpen = true"
                      @blur="emailOpen = false"
                      @keydown.esc="emailOpen = false"
                    >
                    <Teleport
                      v-if="emailOpen && visibleEmailChoices.length"
                      to="body"
                    >
                    <ul
                      class="fixed z-[200] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg"
                      :style="emailMenuStyle"
                    >
                      <li v-for="choice in visibleEmailChoices" :key="choice.email">
                        <button
                          type="button"
                          class="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-slate-50"
                          :class="choice.picked ? 'bg-primary-50/60' : ''"
                          :aria-pressed="choice.picked"
                          @mousedown.prevent
                          @click="pickEmail(choice.email)"
                        >
                          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold" :class="avatarTone(choice.email)">{{ initials(choice.name) }}</span>
                          <span class="min-w-0 flex-1">
                            <span class="block truncate font-medium text-slate-900">{{ choice.name }}</span>
                            <span class="block truncate text-xs text-slate-500">{{ choice.email }}</span>
                          </span>
                          <svg v-if="choice.picked" class="h-4 w-4 shrink-0 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                          </svg>
                        </button>
                      </li>
                    </ul>
                    </Teleport>
                    <p v-else-if="emailOpen && emailSearch && !visibleEmailChoices.length" class="mt-2 text-sm text-slate-500">
                      No emails match “{{ emailSearch }}”.
                    </p>
                  </div>
                </div>
              </div>
              </div>
            </div>
          </div>
        </div>

      <div
        v-if="form.filterGroups.some((group) => groupHasExtraFilters(group))"
        class="space-y-5"
      >
      <div>
        <p class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <TenantCampaignFilterIcon name="filter" class="h-4 w-4 text-slate-400" />
          More filters
        </p>
      </div>

      <template v-for="(group, gIdx) in form.filterGroups" :key="gIdx">
        <template v-if="groupHasExtraFilters(group)">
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
            <template v-if="!isDedicatedAddressFilter(row.recipientFilterId)">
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
            </template>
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
      </template>
      </div>
        </div>

      <div
        class="min-w-0 overflow-hidden rounded-2xl bg-slate-50/80 lg:sticky lg:top-4"
        aria-live="polite"
        :aria-busy="countLoading || shownPending"
      >
        <div class="flex items-center gap-3 px-4 py-4 sm:px-5">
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
          <div
            v-else-if="countLoading"
            class="min-w-0 animate-pulse space-y-1.5"
            aria-hidden="true"
            data-testid="recipient-count-skeleton"
          >
            <div class="h-5 w-32 rounded bg-slate-200/80" />
            <div class="h-3 w-44 rounded bg-slate-200/60" />
          </div>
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
            class="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!ready || countLoading || previewPending || !!previewError || total === 0"
            @click="previewOpen = true"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" stroke-linejoin="round" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
            Preview
          </button>
        </div>
        <div
          v-if="ready && countLoading && !previewError"
          class="animate-pulse"
          aria-hidden="true"
        >
          <div class="px-4 py-3 sm:px-5">
            <div class="h-10 w-full rounded-lg bg-white" />
          </div>
          <TenantRecipientRowsSkeleton :rows="5" />
        </div>
        <template v-else-if="ready && !previewError">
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
              class="h-10 w-full rounded-lg bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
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
          <TenantRecipientRowsSkeleton
            v-if="shownPending"
            :rows="5"
          />
          <p
            v-else-if="searchTerm && !shownSample.length"
            class="px-4 py-4 text-sm text-slate-500"
            data-testid="recipient-search-empty"
          >
            No recipients match "{{ searchTerm }}".
          </p>
          <ul v-else-if="shownSample.length" class="space-y-0.5 px-2 pb-2">
            <li
              v-for="c in shownSample"
              :key="c.id"
              class="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-white"
            >
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                :class="avatarTone(c.email || c.name)"
              >{{ initials(c.name) }}</span>
              <span class="min-w-0 flex-1">
                <span class="block truncate font-medium text-slate-900">{{ c.name }}</span>
                <span class="block truncate text-xs text-slate-500">{{ c.email }}</span>
                <span v-if="c.loanNumber || c.loanFiles?.length" class="block text-xs text-slate-500">
                  <TenantContactLoanNumber :loan-number="c.loanNumber" :loan-files="c.loanFiles" />
                </span>
                <span v-if="c.applicationNumber" class="block truncate text-xs text-slate-500">
                  {{ c.applicationNumber }}
                </span>
                <span v-if="c.address" class="block truncate text-xs text-slate-400">{{ c.address }}</span>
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
            class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
          >
            <p class="text-xs text-slate-500">
              Showing {{ rangeFrom.toLocaleString() }}–{{ rangeTo.toLocaleString() }} of {{ shownTotal.toLocaleString() }} results
            </p>
            <div v-if="pageCount > 1" class="flex items-center gap-1">
              <button
                type="button"
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white disabled:opacity-40"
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
                class="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white disabled:opacity-40"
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
