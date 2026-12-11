<script setup lang="ts">
import { canonicalLendingQbStatusKey } from '~~/shared/lendingQbStatusCategories'
import {
  findStatusRuleConflict,
  STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES
} from '~~/shared/campaignStatusRules'
import {
  isGroupPartiallySelected,
  isStatusSelected,
  toggleGroupSelection,
  toggleStatusSelection
} from '~~/shared/statusRuleSelection'
import type {
  StatusRuleBody,
  StatusRuleRow,
  StatusRulesPayload
} from '~/composables/useStatusRulesApi'

definePageMeta({ layout: 'default' })

const router = useRouter()
const toast = useAppToast()
const api = useStatusRulesApi()
const {
  allowTenantStatusCampaignRules,
  loadDefaultCampaignSender,
  loaded: flagLoaded,
  loadSucceeded: meLoadSucceeded
} = useDefaultCampaignSender()
void loadDefaultCampaignSender()

const canUse = computed(
  () =>
    flagLoaded.value &&
    meLoadSucceeded.value &&
    allowTenantStatusCampaignRules.value === true
)

const pending = ref(false)
const loadError = ref('')
const data = ref<StatusRulesPayload | null>(null)

const rules = computed(() => data.value?.rules ?? [])
const enrollRules = computed(() => rules.value.filter((r) => r.kind === 'enroll'))
const excludeRules = computed(() => rules.value.filter((r) => r.kind === 'exclude'))

const GUIDE_KEY = 'statusAutomationGuideHidden'
const guideOpen = ref(true)
onMounted(() => {
  try {
    guideOpen.value = window.localStorage.getItem(GUIDE_KEY) !== '1'
  } catch {
    guideOpen.value = true
  }
})
function setGuide(open: boolean) {
  guideOpen.value = open
  try {
    if (open) window.localStorage.removeItem(GUIDE_KEY)
    else window.localStorage.setItem(GUIDE_KEY, '1')
  } catch {
    /* private mode: just keep it for this visit */
  }
}
const STATUS_TOKEN_PREFIX = 'status:'
/** `status:lead new` and `status:new lead` are the same status, so look both up by canonical key. */
function labelKey(token: string): string {
  return token.startsWith(STATUS_TOKEN_PREFIX)
    ? `${STATUS_TOKEN_PREFIX}${canonicalLendingQbStatusKey(token.slice(STATUS_TOKEN_PREFIX.length))}`
    : token
}
const statusLabel = computed(() => {
  const map = new Map<string, string>()
  for (const s of data.value?.statuses ?? []) map.set(labelKey(s.value), s.label)
  return map
})
const categoryOptions = computed(() => (data.value?.statuses ?? []).filter((s) => s.kind === 'category'))
const exactStatusOptions = computed(() => (data.value?.statuses ?? []).filter((s) => s.kind === 'status'))
/** Campaigns a rule can feed: drafts only. A rule fills the recipient list; you send the campaign yourself. */
const enrollCampaigns = computed(() =>
  (data.value?.campaigns ?? []).filter((c) => (STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES as readonly string[]).includes(c.status))
)

function errorMessage(e: unknown, fallback: string): string {
  const message = (e as { data?: { message?: string } })?.data?.message
  return message ? String(message) : e instanceof Error && e.message ? e.message : fallback
}

async function load() {
  pending.value = true
  loadError.value = ''
  try {
    data.value = await api.load()
  } catch (e) {
    loadError.value = errorMessage(e, 'Could not load status automation')
  } finally {
    pending.value = false
  }
}

watch(
  [flagLoaded, meLoadSucceeded, allowTenantStatusCampaignRules],
  ([loaded, succeeded, allowed]) => {
    if (!loaded || !succeeded) return
    if (!allowed) {
      void router.replace('/tenant/dashboard')
      return
    }
    void load()
  },
  { immediate: true }
)

function statusChips(row: StatusRuleRow): string[] {
  return row.statuses.map((s) => statusLabel.value.get(labelKey(s)) ?? s.replace(/^(category|status):/, ''))
}

function targetText(row: StatusRuleRow): string {
  if (row.kind === 'enroll') {
    return row.campaignName ? row.campaignName : 'a campaign that no longer exists'
  }
  if (row.campaignScope === 'all') return 'every campaign'
  const names = row.campaignIds
    .map((id) => data.value?.campaigns.find((c) => c.id === id)?.name)
    .filter(Boolean)
  return names.length ? names.join(', ') : `${row.campaignIds.length} selected campaign(s)`
}

async function toggle(row: StatusRuleRow) {
  try {
    const res = await api.update(row.id, { enabled: !row.enabled })
    if (res.warning) toast.error(res.warning)
    else toast.success(row.enabled ? 'Rule paused. Nobody is added or removed until you start it again.' : 'Rule started')
    await load()
  } catch (e) {
    toast.error(errorMessage(e, 'Could not change the rule'))
  }
}

/** The rule waiting for the user to confirm its deletion (null = modal closed). */
const ruleToDelete = ref<StatusRuleRow | null>(null)
const deleting = ref(false)
const deleteMessage = computed(
  () =>
    `"${ruleToDelete.value?.name ?? ''}" will stop running. People already added to a campaign stay there, and emails already sent stay sent.`
)

function askRemove(row: StatusRuleRow) {
  ruleToDelete.value = row
}

function cancelRemove() {
  if (deleting.value) return
  ruleToDelete.value = null
}

async function confirmRemove() {
  const row = ruleToDelete.value
  if (!row || deleting.value) return
  deleting.value = true
  try {
    await api.remove(row.id)
    ruleToDelete.value = null
    toast.success('Rule deleted')
    await load()
  } catch (e) {
    toast.error(errorMessage(e, 'Could not delete the rule'))
  } finally {
    deleting.value = false
  }
}

// ----- create / edit -----
/**
 * New "add to campaign" rules also pick up people who are already in the status (for example the
 * leads you already have), so the campaign is not empty until the next status change.
 */
const INCLUDE_EXISTING_BY_DEFAULT = true
const modalOpen = ref(false)
const saving = ref(false)
const formError = ref('')
const editingId = ref<string | null>(null)
const statusSearch = ref('')
const form = reactive({
  name: '',
  kind: 'enroll' as 'enroll' | 'exclude',
  statuses: [] as string[],
  campaignId: '',
  campaignScope: 'all' as 'all' | 'selected',
  campaignIds: [] as string[],
  includeExisting: INCLUDE_EXISTING_BY_DEFAULT,
  enabled: true
})

function openCreate(kind: 'enroll' | 'exclude') {
  editingId.value = null
  formError.value = ''
  statusSearch.value = ''
  showExactStatuses.value = false
  Object.assign(form, {
    name: '',
    kind,
    statuses: [],
    campaignId: '',
    campaignScope: 'all',
    campaignIds: [],
    includeExisting: INCLUDE_EXISTING_BY_DEFAULT,
    enabled: true
  })
  modalOpen.value = true
}

function openEdit(row: StatusRuleRow) {
  editingId.value = row.id
  formError.value = ''
  statusSearch.value = ''
  showExactStatuses.value = row.statuses.some((t) => t.startsWith('status:'))
  Object.assign(form, {
    name: row.name,
    kind: row.kind,
    statuses: [...row.statuses],
    campaignId: row.campaignId,
    campaignScope: row.campaignScope,
    campaignIds: [...row.campaignIds],
    includeExisting: row.includeExisting,
    enabled: row.enabled
  })
  modalOpen.value = true
}

function toggleIn(list: string[], value: string) {
  const i = list.indexOf(value)
  if (i >= 0) list.splice(i, 1)
  else list.push(value)
}

/** The group checkbox (`category:<key>`) a specific status belongs to, if it has one. */
function groupTokenOf(opt: { category?: string | null }): string | null {
  if (!opt.category) return null
  return categoryOptions.value.find((c) => c.category === opt.category)?.value ?? null
}

const groupTokensOf = (category?: string | null) => statusesInGroup(category).map((o) => o.value)

function isStatusChecked(opt: { value: string, category?: string | null }): boolean {
  return isStatusSelected(form.statuses, opt.value, groupTokenOf(opt))
}

/** The specific statuses that sit inside one group. */
function statusesInGroup(category?: string | null) {
  return category ? exactStatusOptions.value.filter((o) => o.category === category) : []
}

/** Some, but not all, of a group's statuses are picked (the group box shows a dash). */
function isGroupPartial(opt: { value: string, category?: string | null }): boolean {
  return isGroupPartiallySelected(form.statuses, opt.value, groupTokensOf(opt.category))
}

/** Ticking a group picks every status in it; the separately picked ones are folded into the group. */
function toggleGroup(opt: { value: string, category?: string | null }) {
  form.statuses = toggleGroupSelection(form.statuses, opt.value, groupTokensOf(opt.category))
}

/** Tick or untick one specific status (see `toggleStatusSelection` for how groups react). */
function toggleStatusOption(opt: { value: string, category?: string | null }) {
  form.statuses = toggleStatusSelection(
    form.statuses,
    opt.value,
    groupTokenOf(opt),
    groupTokensOf(opt.category)
  )
}

const matchesSearch = (label: string) =>
  !statusSearch.value.trim() || label.toLowerCase().includes(statusSearch.value.trim().toLowerCase())
const shownExactStatuses = computed(() => exactStatusOptions.value.filter((o) => matchesSearch(o.label)))
/** Whether the dropdown of specific statuses is open. Opens by itself when a rule already uses specific statuses. */
const showExactStatuses = ref(false)
function onExactStatusesToggle(event: Event) {
  showExactStatuses.value = (event.target as HTMLDetailsElement).open
}

const selectedLabels = computed(() =>
  form.statuses.map((s) => statusLabel.value.get(s) ?? s.replace(/^(category|status):/, ''))
)
/** People already in the picked statuses (a status inside a picked group is not counted twice). */
const existingPeopleCount = computed(() => {
  const picked = (data.value?.statuses ?? []).filter((o) => form.statuses.includes(o.value))
  const pickedGroups = new Set(picked.filter((o) => o.kind === 'category').map((o) => o.category))
  return picked
    .filter((o) => o.kind === 'category' || !o.category || !pickedGroups.has(o.category))
    .reduce((sum, o) => sum + (o.count ?? 0), 0)
})
const campaignNameById = (id: string) => data.value?.campaigns.find((c) => c.id === id)?.name ?? ''

const missing = computed(() => {
  const list: string[] = []
  if (!form.statuses.length) list.push('pick at least one status')
  if (form.kind === 'enroll' && !form.campaignId) list.push('choose a campaign')
  if (form.kind === 'exclude' && form.campaignScope === 'selected' && !form.campaignIds.length) {
    list.push('choose at least one campaign')
  }
  return list
})

/**
 * Live check while the form is open: the rule being built contradicts a running rule (for example
 * "remove from every campaign" for a status an enroll rule already fills). Shown in the modal and
 * blocks saving; the server checks again on save. A paused rule never conflicts.
 */
const formConflict = computed(() => {
  if (!modalOpen.value || !form.enabled || !form.statuses.length) return ''
  if (form.kind === 'enroll' && !form.campaignId) return ''
  const hit = findStatusRuleConflict(
    {
      id: editingId.value ?? '',
      kind: form.kind,
      enabled: true,
      statuses: form.statuses,
      campaignId: form.campaignId,
      campaignScope: form.campaignScope,
      campaignIds: form.campaignIds
    },
    rules.value
  )
  return hit?.message ?? ''
})

function autoName(): string {
  const first = selectedLabels.value[0] ?? 'Status'
  const more = selectedLabels.value.length > 1 ? ` +${selectedLabels.value.length - 1}` : ''
  if (form.kind === 'enroll') {
    return `${first}${more} \u2192 ${campaignNameById(form.campaignId) || 'campaign'}`.slice(0, 120)
  }
  return `${first}${more} \u2192 stop campaigns`.slice(0, 120)
}

async function save() {
  formError.value = ''
  if (missing.value.length) {
    formError.value = `Please ${missing.value.join(' and ')}.`
    return
  }
  if (formConflict.value) {
    formError.value = formConflict.value
    return
  }
  const body: StatusRuleBody = {
    name: form.name.trim() || autoName(),
    kind: form.kind,
    statuses: [...form.statuses],
    enabled: form.enabled,
    campaignId: form.kind === 'enroll' ? form.campaignId : '',
    campaignScope: form.campaignScope,
    campaignIds: form.campaignScope === 'selected' ? [...form.campaignIds] : [],
    includeExisting: form.kind === 'enroll' && form.includeExisting
  }
  saving.value = true
  try {
    const wasEditing = Boolean(editingId.value)
    const res = editingId.value ? await api.update(editingId.value, body) : await api.create(body)
    modalOpen.value = false
    if (res.warning) {
      // Saved, but the first run hit a problem: say so instead of claiming success.
      toast.error(res.warning)
    } else {
      toast.success(
        wasEditing
          ? 'Rule saved.'
          : `Rule created. You can see it in the "${form.kind === 'enroll' ? 'Auto Enroll Campaign' : 'Auto Remove Campaign'}" list below.`
      )
    }
    await load()
  } catch (e) {
    formError.value = errorMessage(e, 'Could not save the rule')
  } finally {
    saving.value = false
  }
}

function fmt(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : 'not checked yet'
}

const sections = computed(() => [
  {
    kind: 'enroll' as const,
    title: 'Auto Enroll Campaign',
    help: 'Automatically add people to a campaign when their loan status changes.',
    empty: 'No rules yet. Click "New enroll rule" above to create your first one.',
    rows: enrollRules.value
  },
  {
    kind: 'exclude' as const,
    title: 'Auto Remove Campaign',
    help: 'Automatically take people out of a campaign\u2019s recipients while they are in a status.',
    empty: 'No rules yet. Click "New remove rule" above to create one.',
    rows: excludeRules.value
  }
])
</script>

<template>
  <div
    v-if="canUse"
    class="mx-auto w-full min-w-0 max-w-7xl space-y-6"
  >
    <header class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div class="min-w-0 space-y-1">
        <p class="text-xs font-semibold uppercase tracking-wider text-primary-600">Campaigns</p>
        <h1 class="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl lg:text-3xl">
          Status Automation
        </h1>
        <p class="max-w-2xl text-sm text-zinc-500 sm:text-[15px]">
          Automatically add people to a campaign, and take them out again, based on where their loan is in
          LendingQB. No manual list building. You review the recipients and send the campaign yourself.
        </p>
      </div>
      <div class="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
        <div class="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <!-- Beginner guide toggle -->
          <button
            type="button"
            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition"
            :class="
              guideOpen
                ? 'border-primary-300 bg-primary-50 text-primary-700'
                : 'border-zinc-300 bg-white text-zinc-500 hover:bg-zinc-50 hover:text-zinc-800'
            "
            :title="guideOpen ? 'Hide the beginner guide' : 'Show the beginner guide'"
            :aria-label="guideOpen ? 'Hide the beginner guide' : 'Show the beginner guide'"
            :aria-pressed="guideOpen"
            @click="setGuide(!guideOpen)"
          >
            <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
              />
            </svg>
          </button>
        </div>
        <p class="text-xs text-zinc-400">Rules also re-check automatically every few minutes.</p>
      </div>
    </header>

    <div
      v-if="data && !data.feature.lendingQbStatusOn"
      class="rounded-sm border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
      role="alert"
    >
      <strong>Rules are paused.</strong> LendingQB loan status is not turned on for this account, so no
      rule will run. Ask a superadmin to turn on "LendingQB loan status".
    </div>
    <div
      v-if="loadError"
      class="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
      role="alert"
    >
      {{ loadError }}
    </div>

    <TenantStatusRulesSkeleton v-if="pending && !data" />

    <!-- Rules list -->
    <template v-else>
      <!-- Beginner guide -->
      <section
        v-if="guideOpen"
        class="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6"
        aria-label="How to use Status Automation"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-base font-semibold text-zinc-900">New here? Start in 3 steps</h2>
            <p class="mt-1 text-sm text-zinc-500">
              A rule is simply <em>if this, then that</em>: if a contact's loan status is X, automatically
              enroll them in or remove them from a campaign.
            </p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800"
            @click="setGuide(false)"
          >
            Hide guide
          </button>
        </div>
        <ol class="mt-5 grid gap-4 sm:grid-cols-3">
          <li class="flex gap-3">
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 ring-1 ring-primary-100">1</span>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-zinc-900">Make a campaign first</p>
              <p class="mt-1 text-xs leading-relaxed text-zinc-500">
                Create the email campaign and leave it as a draft. Rules fill its recipients; you send it
                yourself when you are ready.
                <NuxtLink to="/tenant/campaigns/add" class="font-medium text-primary-700 underline-offset-2 hover:underline">
                  Create a campaign
                </NuxtLink>
              </p>
            </div>
          </li>
          <li class="flex gap-3">
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 ring-1 ring-primary-100">2</span>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-zinc-900">Create a rule</p>
              <p class="mt-1 text-xs leading-relaxed text-zinc-500">
                Use <strong class="font-semibold text-zinc-700">Auto Enroll Campaign</strong> to collect the
                people in a status, or <strong class="font-semibold text-zinc-700">Auto Remove Campaign</strong>
                to take out people who should not get promotions.
              </p>
            </div>
          </li>
          <li class="flex gap-3">
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 ring-1 ring-primary-100">3</span>
            <div class="min-w-0">
              <p class="text-sm font-semibold text-zinc-900">Let it run</p>
              <p class="mt-1 text-xs leading-relaxed text-zinc-500">
                When a loan status changes in LendingQB, the rule acts by itself. Use the toggle to pause or
                start a rule, and the bin icon to delete it.
              </p>
            </div>
          </li>
        </ol>
        <div class="mt-5 rounded-lg bg-zinc-50 p-4 text-sm text-zinc-700">
          <p class="text-xs font-semibold uppercase tracking-wide text-zinc-400">Example setup</p>
          <ul class="mt-2 space-y-1.5 text-xs text-zinc-600">
            <li>
              <strong class="font-semibold text-emerald-700">Auto Enroll Campaign:</strong> when status becomes
              <em>New Lead</em> → add to the "Lead nurturing" campaign.
            </li>
            <li>
              <strong class="font-semibold text-rose-700">Auto Remove Campaign:</strong> while status is
              <em>LQB Processing</em> → take out of every draft campaign.
            </li>
          </ul>
          <p class="mt-3 text-xs text-zinc-500">
            Good to know: each person is added to a campaign only once, a new rule also adds people who are
            already in the status (you can switch that off in the rule), and nothing is ever sent
            automatically. Only Draft campaigns can receive people.
          </p>
        </div>
      </section>

    <!-- What do you want to do? -->
    <section class="grid gap-4 sm:grid-cols-2" aria-label="Create a rule">
      <div class="flex flex-col justify-between gap-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div class="flex items-start gap-3.5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM3 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 019.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
            </svg>
          </span>
          <div class="min-w-0">
            <h2 class="text-base font-semibold text-zinc-900">Auto Enroll Campaign</h2>
            <p class="mt-1 text-sm leading-relaxed text-zinc-500">
              When someone's status changes (for example to <em>New Lead</em>), add them to a campaign
              automatically.
            </p>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 sm:w-fit"
          @click="openCreate('enroll')"
        >
          <span aria-hidden="true">+</span> New enroll rule
        </button>
      </div>
      <div class="flex flex-col justify-between gap-5 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div class="flex items-start gap-3.5">
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
            <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M22 10.5h-6m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
            </svg>
          </span>
          <div class="min-w-0">
            <h2 class="text-base font-semibold text-zinc-900">Auto Remove Campaign</h2>
            <p class="mt-1 text-sm leading-relaxed text-zinc-500">
              While someone is in a status (for example <em>LQB Processing</em>), take them out of a
              campaign's recipients so they don't get the wrong message.
            </p>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-700 shadow-sm transition hover:bg-zinc-50 sm:w-fit"
          @click="openCreate('exclude')"
        >
          <span aria-hidden="true">+</span> New remove rule
        </button>
      </div>
    </section>

    <!-- Your rules -->
      <section
        v-for="section in sections"
        :key="section.kind"
        class="space-y-3"
        :aria-label="`${section.title} rules`"
      >
        <div class="flex items-start gap-3 border-b border-zinc-200 pb-3">
          <span
            class="mt-0.5 h-8 w-1 shrink-0 rounded-full"
            :class="section.kind === 'enroll' ? 'bg-emerald-500' : 'bg-rose-500'"
            aria-hidden="true"
          />
          <div class="min-w-0 flex-1">
            <h2 class="flex items-center gap-2 text-base font-semibold text-zinc-900">
              {{ section.title }}
              <span class="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium tabular-nums text-zinc-600">
                {{ section.rows.length }}
              </span>
            </h2>
            <p class="text-sm text-zinc-500">{{ section.help }}</p>
          </div>
        </div>

        <div
          v-if="!section.rows.length"
          class="rounded-xl border border-dashed border-zinc-300 bg-white/60 px-5 py-8 text-center text-sm text-zinc-500"
        >
          {{ section.empty }}
        </div>

        <ul v-else class="space-y-3">
          <li
            v-for="row in section.rows"
            :key="row.id"
            class="rounded-xl border bg-white p-4 shadow-sm transition-colors sm:p-5"
            :class="row.enabled ? 'border-zinc-200' : 'border-zinc-200 bg-zinc-50/60 opacity-75'"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0 flex-1 space-y-2.5">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-sm font-semibold text-zinc-900">{{ row.name }}</h3>
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                    :class="row.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-600'"
                  >
                    <span
                      class="h-1.5 w-1.5 rounded-full"
                      :class="row.enabled ? 'bg-emerald-500' : 'bg-zinc-400'"
                      aria-hidden="true"
                    />
                    {{ row.enabled ? 'Running' : 'Paused' }}
                  </span>
                </div>

                <p class="rounded-lg bg-zinc-50 px-3 py-2.5 text-sm leading-7 text-zinc-700">
                  <template v-if="row.kind === 'enroll'">
                    When a contact's status becomes
                  </template>
                  <template v-else>While a contact's status is</template>
                  <span
                    v-for="chip in statusChips(row)"
                    :key="chip"
                    class="mx-0.5 inline-block rounded-md bg-white px-2 py-0.5 text-xs font-medium text-zinc-800 ring-1 ring-inset ring-zinc-200"
                  >
                    {{ chip }}
                  </span>
                  <template v-if="row.kind === 'enroll'">
                    <span class="mx-0.5 text-zinc-400" aria-hidden="true">→</span> enroll them in
                    <strong class="text-zinc-900">{{ targetText(row) }}</strong>
                    <span v-if="row.campaignName" class="text-xs text-zinc-500">({{ row.campaignStatus }})</span>
                  </template>
                  <template v-else>
                    <span class="mx-0.5 text-zinc-400" aria-hidden="true">→</span> keep them out of
                    <strong class="text-zinc-900">{{ targetText(row) }}</strong>
                  </template>
                </p>

                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                  <span v-if="row.kind === 'enroll'">
                    <strong class="font-semibold tabular-nums text-zinc-800">{{ row.enrolledCount }}</strong> in the campaign
                  </span>
                  <span v-if="row.kind === 'enroll'">
                    <strong class="font-semibold tabular-nums text-zinc-800">{{ row.totalEnrolled }}</strong> added by this rule so far
                  </span>
                  <span v-else>
                    <strong class="font-semibold tabular-nums text-zinc-800">{{ row.totalRemoved }}</strong> taken out by this rule so far
                  </span>
                  <span v-if="row.kind === 'enroll' && row.includeExisting">
                    Includes contacts already in this status
                  </span>
                  <span class="text-zinc-400">Last checked: {{ fmt(row.lastRunAt) }}</span>
                </div>
                <p
                  v-if="row.kind === 'enroll' && row.campaignStatus && row.campaignStatus !== 'Draft'"
                  class="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800"
                >
                  This campaign is {{ row.campaignStatus }}, so no new people are added. Rules only add people to a Draft campaign.
                </p>
                <p v-if="row.kind === 'exclude'" class="text-xs text-zinc-500">
                  Draft and sending campaigns are updated right away. Scheduled campaigns and campaigns that use a
                  contact list are checked again right before they send.
                </p>
                <p
                  v-if="row.lastError"
                  class="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800"
                >
                  Needs attention: {{ row.lastError }}
                </p>
              </div>

              <div class="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  role="switch"
                  :aria-checked="row.enabled"
                  :aria-label="row.enabled ? 'Pause rule' : 'Start rule'"
                  :title="row.enabled ? 'Click to pause this rule' : 'Click to start this rule'"
                  class="relative mr-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
                  :class="row.enabled ? 'bg-emerald-500' : 'bg-zinc-300'"
                  @click="toggle(row)"
                >
                  <span
                    class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform"
                    :class="row.enabled ? 'translate-x-5' : 'translate-x-0.5'"
                  />
                </button>
                <button
                  type="button"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900"
                  title="Edit rule"
                  aria-label="Edit rule"
                  @click="openEdit(row)"
                >
                  <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                  title="Delete rule (people already added stay in the campaign)"
                  aria-label="Delete rule"
                  @click="askRemove(row)"
                >
                  <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <!-- Create / edit -->
    <div
      v-if="modalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-rule-modal-title"
      @keydown.escape="modalOpen = false"
    >
      <div class="flex max-h-[94vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5">
        <!-- Header -->
        <header
          class="flex items-start gap-3 border-b px-5 py-3"
          :class="form.kind === 'enroll' ? 'border-emerald-100 bg-emerald-50/70' : 'border-rose-100 bg-rose-50/70'"
        >
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
            :class="form.kind === 'enroll' ? 'bg-emerald-600' : 'bg-rose-600'"
          >
            <svg v-if="form.kind === 'enroll'" class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
            </svg>
            <svg v-else class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M22 10.5h-6m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
            </svg>
          </span>
          <div class="min-w-0 flex-1">
            <h2 id="status-rule-modal-title" class="text-lg font-semibold text-zinc-900">
              {{
                editingId
                  ? 'Edit rule'
                  : form.kind === 'enroll'
                    ? 'Auto Enroll Campaign'
                    : 'Auto Remove Campaign'
              }}
            </h2>
            <p class="mt-0.5 text-sm text-zinc-600">
              {{
                form.kind === 'enroll'
                  ? 'People are added to the campaign\u2019s recipients automatically. Nothing is sent \u2014 you send the campaign yourself.'
                  : 'People are taken out of the campaign\u2019s recipients. Emails already sent stay sent.'
              }}
            </p>
          </div>
          <button
            type="button"
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/80 hover:text-zinc-800"
            aria-label="Close"
            :disabled="saving"
            @click="modalOpen = false"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <!-- Body: two columns on wide screens so nothing needs scrolling -->
        <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p
            v-if="formConflict"
            data-testid="status-rule-conflict"
            class="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
            role="alert"
          >
            <svg class="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" />
            </svg>
            <span><strong class="font-semibold">Conflict.</strong> {{ formConflict }}</span>
          </p>
          <div class="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
            <!-- Step 1: status -->
            <section class="rounded-xl border border-zinc-200 p-3.5">
              <h3 class="flex items-center gap-2.5 text-sm font-semibold text-zinc-900">
                <span class="flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">1</span>
                <svg class="h-4 w-4 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
                  <path d="M6 6h.008v.008H6V6z" />
                </svg>
                {{ form.kind === 'enroll' ? 'Which loan status should trigger this?' : 'Which loan statuses should be protected?' }}
              </h3>
              <p class="mt-1 text-xs text-zinc-500">
                Pick one or more. The number is how many contacts are in that status right now.
              </p>

              <!-- Groups: the main choice -->
              <div class="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-2">
                <label
                  v-for="opt in categoryOptions"
                  :key="opt.value"
                  class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition"
                  :class="form.statuses.includes(opt.value) ? 'border-primary-500 bg-primary-50 text-primary-900' : isGroupPartial(opt) ? 'border-primary-300 bg-primary-50/40' : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50'"
                >
                  <input
                    type="checkbox"
                    class="h-4 w-4 rounded border-zinc-300 text-primary-600"
                    :checked="form.statuses.includes(opt.value)"
                    :indeterminate="isGroupPartial(opt)"
                    @change="toggleGroup(opt)"
                  >
                  <span class="min-w-0 flex-1 truncate font-medium" :title="opt.label">{{ opt.label }}</span>
                  <span class="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-500">{{ opt.count }}</span>
                </label>
              </div>
              <p class="mt-2 flex items-center gap-1.5 text-xs text-zinc-500">
                <svg class="h-3.5 w-3.5 shrink-0 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" />
                </svg>
                A group covers every status that fits it, including statuses added later.
              </p>

              <!-- Specific statuses -->
              <details
                class="mt-2.5 rounded-lg border border-zinc-200 bg-zinc-50/60 px-3 py-2 text-sm"
                :open="showExactStatuses || !!statusSearch"
                @toggle="onExactStatusesToggle"
              >
                <summary class="cursor-pointer text-xs font-semibold text-primary-700">
                  Or pick specific statuses
                </summary>
                <div class="relative mt-2">
                  <svg class="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" />
                  </svg>
                  <input
                    v-model="statusSearch"
                    type="search"
                    placeholder="Search statuses…"
                    class="w-full rounded-lg border border-zinc-300 bg-white py-1.5 pl-8 pr-3 text-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
                  >
                </div>
                <div class="mt-2 max-h-32 overflow-y-auto">
                  <p v-if="!exactStatusOptions.length" class="px-1 py-2 text-xs text-zinc-500">
                    No loan statuses have come in from LendingQB yet. You can still use the groups above.
                  </p>
                  <div class="flex flex-wrap gap-1.5">
                    <label
                      v-for="opt in shownExactStatuses"
                      :key="opt.value"
                      class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition"
                      :class="isStatusChecked(opt) ? 'border-primary-500 bg-primary-50 text-primary-900' : 'border-zinc-200 bg-white hover:border-zinc-300'"
                    >
                      <input
                        type="checkbox"
                        class="h-3.5 w-3.5 rounded border-zinc-300 text-primary-600"
                        :checked="isStatusChecked(opt)"
                        @change="toggleStatusOption(opt)"
                      >
                      {{ opt.label }} <span class="text-zinc-400">{{ opt.count }}</span>
                    </label>
                  </div>
                </div>
              </details>

              <!-- What is picked -->
              <div v-if="form.statuses.length" class="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-zinc-100 pt-2.5">
                <span class="text-xs font-medium text-zinc-500">Picked:</span>
                <button
                  v-for="(label, i) in selectedLabels"
                  :key="form.statuses[i]"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full bg-primary-600 px-2.5 py-0.5 text-xs font-medium text-white hover:bg-primary-700"
                  :title="`Remove ${label}`"
                  @click="toggleIn(form.statuses, form.statuses[i]!)"
                >
                  {{ label }} <span aria-hidden="true">×</span>
                </button>
              </div>
            </section>

            <div class="space-y-4">
              <!-- Step 2: campaign (enroll) -->
              <section v-if="form.kind === 'enroll'" class="rounded-xl border border-zinc-200 p-3.5">
                <h3 class="flex items-center gap-2.5 text-sm font-semibold text-zinc-900">
                  <span class="flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">2</span>
                  <svg class="h-4 w-4 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                  </svg>
                  Which campaign should they be added to?
                </h3>
                <select
                  v-model="form.campaignId"
                  class="mt-2.5 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
                >
                  <option value="">Choose a campaign…</option>
                  <option v-for="c in enrollCampaigns" :key="c.id" :value="c.id">{{ c.name }} ({{ c.status }})</option>
                </select>
                <p v-if="!enrollCampaigns.length" class="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  You don't have a campaign to pick yet.
                  <NuxtLink to="/tenant/campaigns/add" class="font-semibold underline">Create a campaign first</NuxtLink>,
                  then come back.
                </p>
                <p v-else class="mt-1.5 text-xs text-zinc-500">
                  Only Draft campaigns are listed.
                </p>
              </section>

              <!-- Step 2: campaigns (exclude) -->
              <section v-else class="rounded-xl border border-zinc-200 p-3.5">
                <h3 class="flex items-center gap-2.5 text-sm font-semibold text-zinc-900">
                  <span class="flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">2</span>
                  <svg class="h-4 w-4 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                  </svg>
                  Which campaigns should they be removed from?
                </h3>
                <div class="mt-2.5 grid gap-2 sm:grid-cols-2">
                  <label
                    class="flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm transition"
                    :class="form.campaignScope === 'all' ? 'border-primary-500 bg-primary-50' : 'border-zinc-200 hover:bg-zinc-50'"
                  >
                    <input v-model="form.campaignScope" type="radio" value="all" class="mt-1">
                    <span>
                      <span class="font-medium text-zinc-900">All campaigns</span>
                      <span class="block text-xs text-zinc-500">Recommended. Includes ones you create later.</span>
                    </span>
                  </label>
                  <label
                    class="flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm transition"
                    :class="form.campaignScope === 'selected' ? 'border-primary-500 bg-primary-50' : 'border-zinc-200 hover:bg-zinc-50'"
                  >
                    <input v-model="form.campaignScope" type="radio" value="selected" class="mt-1">
                    <span>
                      <span class="font-medium text-zinc-900">Only the ones I choose</span>
                      <span class="block text-xs text-zinc-500">Pick campaigns below.</span>
                    </span>
                  </label>
                </div>
                <div
                  v-if="form.campaignScope === 'selected'"
                  class="mt-2 max-h-28 space-y-1 overflow-y-auto rounded-lg border border-zinc-200 p-2 text-sm"
                >
                  <p v-if="!(data?.campaigns ?? []).length" class="text-xs text-zinc-500">No campaigns yet.</p>
                  <label v-for="c in data?.campaigns ?? []" :key="c.id" class="flex items-center gap-2">
                    <input
                      type="checkbox"
                      class="h-4 w-4 rounded border-zinc-300 text-primary-600"
                      :checked="form.campaignIds.includes(c.id)"
                      @change="toggleIn(form.campaignIds, c.id)"
                    >
                    {{ c.name }} <span class="text-xs text-zinc-400">({{ c.status }})</span>
                  </label>
                </div>
                <p class="mt-2 text-xs text-zinc-500">
                  If an Auto Enroll rule already fills a campaign for the same status, you can't use "All
                  campaigns": choose the campaigns yourself and leave that one out. A specific status (like
                  In Underwriting) can still be taken out of a campaign fed by a broad group (like Active
                  Borrowers).
                </p>
              </section>

              <!-- Step 3: who (enroll only) -->
              <section v-if="form.kind === 'enroll'" class="rounded-xl border border-zinc-200 p-3.5">
                <h3 class="flex items-center gap-2.5 text-sm font-semibold text-zinc-900">
                  <span class="flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">3</span>
                  <svg class="h-4 w-4 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0z" />
                  </svg>
                  Who should be included?
                </h3>
                <div class="mt-2.5 grid gap-2 sm:grid-cols-2">
                  <label
                    class="flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm transition"
                    :class="form.includeExisting ? 'border-primary-500 bg-primary-50' : 'border-zinc-200 hover:bg-zinc-50'"
                  >
                    <input v-model="form.includeExisting" type="radio" :value="true" class="mt-1">
                    <span>
                      <span class="font-medium text-zinc-900">Everyone in this status, and anyone who changes later</span>
                      <span class="block text-xs text-zinc-500">Recommended.</span>
                      <span v-if="existingPeopleCount > 0" class="mt-1 block text-xs font-medium text-amber-700">
                        {{ existingPeopleCount }} {{ existingPeopleCount === 1 ? 'person is' : 'people are' }}
                        already in this status. They are added to the campaign's recipients as soon as the rule is on.
                      </span>
                      <span v-else class="block text-xs text-zinc-500">
                        Anyone already in this status is added as soon as the rule is on.
                      </span>
                    </span>
                  </label>
                  <label
                    class="flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm transition"
                    :class="!form.includeExisting ? 'border-primary-500 bg-primary-50' : 'border-zinc-200 hover:bg-zinc-50'"
                  >
                    <input v-model="form.includeExisting" type="radio" :value="false" class="mt-1">
                    <span>
                      <span class="font-medium text-zinc-900">Only contacts whose status changes from now on</span>
                      <span class="block text-xs text-zinc-500">Nobody already in the status is added.</span>
                    </span>
                  </label>
                </div>
              </section>

              <!-- Name + on -->
              <section class="rounded-xl border border-zinc-200 p-3.5">
                <h3 class="flex items-center gap-2.5 text-sm font-semibold text-zinc-900">
                  <span class="flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">{{ form.kind === 'enroll' ? 4 : 3 }}</span>
                  <svg class="h-4 w-4 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
                  </svg>
                  Name it
                  <span class="text-xs font-normal text-zinc-400">(optional)</span>
                </h3>
                <input
                  v-model="form.name"
                  type="text"
                  maxlength="120"
                  class="mt-2.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-100"
                  placeholder="Leave empty and we'll name it for you"
                >
                <div class="mt-2.5 flex items-center justify-between gap-3 rounded-lg bg-zinc-50 px-3 py-2">
                  <span>
                    <span class="block text-sm font-medium text-zinc-900">Turn this rule on right away</span>
                    <span class="block text-xs text-zinc-500">You can pause it any time from the list.</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    :aria-checked="form.enabled"
                    aria-label="Turn this rule on right away"
                    class="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition"
                    :class="form.enabled ? 'bg-emerald-500' : 'bg-zinc-300'"
                    @click="form.enabled = !form.enabled"
                  >
                    <span
                      class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition"
                      :class="form.enabled ? 'translate-x-5' : 'translate-x-0.5'"
                    />
                  </button>
                </div>
              </section>
            </div>
          </div>
        </div>

        <!-- Footer: what it does + actions -->
        <footer class="border-t border-zinc-200 bg-zinc-50/80 px-5 py-3">
          <p v-if="formError" class="mb-2 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" />
            </svg>
            {{ formError }}
          </p>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs text-zinc-500">
              <template v-if="missing.length">To save, {{ missing.join(' and ') }}.</template>
              <template v-else-if="formConflict">Fix the conflict above to save.</template>
            </p>
            <div class="flex gap-2">
              <button
                type="button"
                class="h-10 rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
                :disabled="saving"
                @click="modalOpen = false"
              >
                Cancel
              </button>
              <button
                type="button"
                class="inline-flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:opacity-60"
                :disabled="saving || missing.length > 0 || !!formConflict"
                @click="save"
              >
                <svg v-if="!saving" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4.5 12.75l6 6 9-13.5" />
                </svg>
                <span
                  v-if="saving"
                  class="h-3.5 w-24 animate-pulse rounded bg-white/40"
                  aria-hidden="true"
                />
                <template v-else>
                  {{ editingId ? 'Save changes' : 'Create rule' }}
                </template>
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>

    <!-- Delete confirmation -->
    <ClientConfirmationModal
      :open="!!ruleToDelete"
      title="Delete this rule?"
      :message="deleteMessage"
      confirm-text="Delete rule"
      variant="danger"
      :confirm-loading="deleting"
      @confirm="confirmRemove"
      @cancel="cancelRemove"
    />
  </div>
  <TenantStatusRulesSkeleton
    v-else-if="!flagLoaded"
    with-header
    class="mx-auto w-full min-w-0 max-w-7xl"
  />
</template>
