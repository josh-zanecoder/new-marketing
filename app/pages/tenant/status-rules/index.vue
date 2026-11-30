<script setup lang="ts">
import StatusRulesWorkflowCanvas, {
  type WorkflowConnectPayload
} from '~/components/tenant/StatusRulesWorkflowCanvas.vue'
import { canonicalLendingQbStatusKey } from '~~/shared/lendingQbStatusCategories'
import { STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES } from '~~/shared/campaignStatusRules'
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
  loaded: flagLoaded
} = useDefaultCampaignSender()
void loadDefaultCampaignSender()

const canUse = computed(() => flagLoaded.value && allowTenantStatusCampaignRules.value === true)

const pending = ref(false)
const syncing = ref(false)
const loadError = ref('')
const data = ref<StatusRulesPayload | null>(null)

const rules = computed(() => data.value?.rules ?? [])
const enrollRules = computed(() => rules.value.filter((r) => r.kind === 'enroll'))
const excludeRules = computed(() => rules.value.filter((r) => r.kind === 'exclude'))

const GUIDE_KEY = 'statusAutomationGuideHidden'
const guideOpen = ref(true)
/** The page always opens in Form (the simple view); Workflow is opt-in for the current visit. */
const viewMode = ref<'form' | 'workflow'>('form')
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
function setViewMode(mode: 'form' | 'workflow') {
  viewMode.value = mode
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
  [flagLoaded, allowTenantStatusCampaignRules],
  ([loaded, allowed]) => {
    if (!loaded) return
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
    await api.update(row.id, { enabled: !row.enabled })
    toast.success(row.enabled ? 'Rule paused. Nobody is added or removed until you start it again.' : 'Rule started')
    await load()
  } catch (e) {
    toast.error(errorMessage(e, 'Could not change the rule'))
  }
}

async function remove(row: StatusRuleRow) {
  if (!window.confirm(`Delete the rule "${row.name}"? People already added to a campaign stay there.`)) return
  try {
    await api.remove(row.id)
    toast.success('Rule deleted')
    await load()
  } catch (e) {
    toast.error(errorMessage(e, 'Could not delete the rule'))
  }
}

async function removeMany(rows: StatusRuleRow[]) {
  if (!rows.length) return
  const what = rows.length === 1 ? `the connection "${rows[0]!.name}"` : `${rows.length} connections`
  if (!window.confirm(`Delete ${what}? People already added to a campaign stay there.`)) return
  try {
    for (const row of rows) await api.remove(row.id)
    toast.success(rows.length === 1 ? 'Rule deleted' : `${rows.length} rules deleted`)
  } catch (e) {
    toast.error(errorMessage(e, 'Could not delete the rule'))
  }
  await load()
}

async function syncNow() {
  syncing.value = true
  try {
    const r = await api.syncNow()
    toast.success(
      `Synced: ${r.enrolled} added to campaigns, ${r.removed} removed from campaigns`
    )
    await load()
  } catch (e) {
    toast.error(errorMessage(e, 'Sync failed'))
  } finally {
    syncing.value = false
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

function openDuplicate(row: StatusRuleRow) {
  editingId.value = null
  formError.value = ''
  statusSearch.value = ''
  Object.assign(form, {
    name: `${row.name} (copy)`.slice(0, 120),
    kind: row.kind,
    statuses: [...row.statuses],
    campaignId: row.campaignId,
    campaignScope: row.campaignScope,
    campaignIds: [...row.campaignIds],
    includeExisting: row.includeExisting,
    enabled: false
  })
  modalOpen.value = true
}

function toggleIn(list: string[], value: string) {
  const i = list.indexOf(value)
  if (i >= 0) list.splice(i, 1)
  else list.push(value)
}

const matchesSearch = (label: string) =>
  !statusSearch.value.trim() || label.toLowerCase().includes(statusSearch.value.trim().toLowerCase())
const shownExactStatuses = computed(() => exactStatusOptions.value.filter((o) => matchesSearch(o.label)))
const shownCategories = computed(() => categoryOptions.value.filter((o) => matchesSearch(o.label)))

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

/** Plain-language sentence shown above the Save button so people can check what the rule does. */
const summary = computed(() => {
  const when = selectedLabels.value.length ? selectedLabels.value.join(' or ') : '(pick a status)'
  if (form.kind === 'enroll') {
    const name = campaignNameById(form.campaignId) || '(pick a campaign)'
    const lead = form.includeExisting
      ? `Everyone who is already ${when}, and anyone who becomes ${when} later, is`
      : `Whenever a contact\u2019s status becomes ${when}, they are`
    return `${lead} added to the recipients of "${name}". You send the campaign yourself.`
  }
  const scope =
    form.campaignScope === 'all'
      ? 'every campaign'
      : form.campaignIds.map(campaignNameById).filter(Boolean).join(', ') || '(pick campaigns)'
  return `While a contact\u2019s status is ${when}, they are taken out of the recipients of ${scope}. When their status changes, they can be added again.`
})

const missing = computed(() => {
  const list: string[] = []
  if (!form.statuses.length) list.push('pick at least one status')
  if (form.kind === 'enroll' && !form.campaignId) list.push('choose a campaign')
  if (form.kind === 'exclude' && form.campaignScope === 'selected' && !form.campaignIds.length) {
    list.push('choose at least one campaign')
  }
  return list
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
    if (editingId.value) await api.update(editingId.value, body)
    else await api.create(body)
    modalOpen.value = false
    toast.success(
      wasEditing
        ? 'Rule saved.'
        : `Rule created. You can see it in the "${form.kind === 'enroll' ? 'Add to campaign' : 'Remove from campaign'}" list below.`
    )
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

const connecting = ref(false)
async function handleWorkflowConnect(payload: WorkflowConnectPayload) {
  const name =
    payload.kind === 'enroll'
      ? `${payload.statusLabel} → ${payload.campaignName || 'campaign'}`.slice(0, 120)
      : `${payload.statusLabel} → ${payload.campaignName ? `stop ${payload.campaignName}` : 'stop all campaigns'}`.slice(0, 120)
  const body: StatusRuleBody = {
    name,
    kind: payload.kind,
    statuses: [payload.statusValue],
    enabled: true,
    campaignId: payload.kind === 'enroll' ? payload.campaignId ?? '' : '',
    campaignScope: payload.kind === 'exclude' && payload.campaignId ? 'selected' : 'all',
    campaignIds: payload.kind === 'exclude' && payload.campaignId ? [payload.campaignId] : [],
    includeExisting: payload.kind === 'enroll' && INCLUDE_EXISTING_BY_DEFAULT
  }
  connecting.value = true
  try {
    await api.create(body)
    toast.success(`Connected: ${name}`)
    await load()
  } catch (e) {
    const msg = errorMessage(e, 'Could not connect these nodes')
    toast.error(msg)
    editingId.value = null
    formError.value = msg
    Object.assign(form, {
      name,
      kind: payload.kind,
      statuses: [payload.statusValue],
      campaignId: body.campaignId ?? '',
      campaignScope: body.campaignScope ?? 'all',
      campaignIds: [...(body.campaignIds ?? [])],
      includeExisting: body.includeExisting === true,
      enabled: true
    })
    modalOpen.value = true
  } finally {
    connecting.value = false
  }
}

const sections = computed(() => [
  {
    kind: 'enroll' as const,
    title: 'Add to campaign',
    help: 'These rules put people into a campaign automatically when their status changes.',
    empty: 'No rules yet. Click "Add to a campaign" above to create your first one.',
    rows: enrollRules.value
  },
  {
    kind: 'exclude' as const,
    title: 'Remove from campaign',
    help: 'These rules take people out of a campaign\u2019s recipients while they are in a status.',
    empty: 'No rules yet. Click "Remove from campaigns" above to create one.',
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
          <!-- Form / Workflow view: segmented control -->
          <div
            class="inline-flex h-9 shrink-0 items-stretch rounded-sm border border-zinc-300 bg-zinc-100 p-0.5 text-xs font-semibold"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              class="whitespace-nowrap rounded-sm px-3 transition"
              :class="viewMode === 'form' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'"
              :aria-pressed="viewMode === 'form'"
              @click="setViewMode('form')"
            >
              Form
            </button>
            <button
              type="button"
              class="whitespace-nowrap rounded-sm px-3 transition"
              :class="viewMode === 'workflow' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-800'"
              :aria-pressed="viewMode === 'workflow'"
              @click="setViewMode('workflow')"
            >
              Workflow
            </button>
          </div>

          <button
            type="button"
            class="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border border-zinc-300 bg-white px-3.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
            :disabled="syncing || pending"
            @click="syncNow"
          >
            <svg
              class="h-4 w-4 text-zinc-500"
              :class="{ 'animate-spin': syncing }"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {{ syncing ? 'Checking everyone…' : 'Check everyone now' }}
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

    <div v-if="pending && !data" class="text-sm text-zinc-500">Loading…</div>

    <!-- Workflow view -->
    <StatusRulesWorkflowCanvas
      v-else-if="viewMode === 'workflow'"
      :rules="rules"
      :statuses="data?.statuses ?? []"
      :campaigns="data?.campaigns ?? []"
      :status-chips="statusChips"
      :target-text="targetText"
      :lending-qb-status-on="data?.feature.lendingQbStatusOn ?? false"
      :connecting="connecting"
      @connect="handleWorkflowConnect"
      @create="openCreate"
      @edit="openEdit"
      @duplicate="openDuplicate"
      @toggle="toggle"
      @remove="remove"
      @remove-many="removeMany"
    />

    <!-- Form / List view -->
    <template v-else>
      <!-- Beginner guide -->
      <section
        v-if="guideOpen"
      class="rounded border border-primary-100 bg-primary-50/40 p-5"
      aria-label="How to use Status Automation"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold text-zinc-900">New here? Start in 3 steps</h2>
          <p class="mt-0.5 text-sm text-zinc-600">
            A "rule" is just an <em>if this, then that</em>: if a contact's loan status is X, then add or
            remove them from a campaign.
          </p>
        </div>
        <button
          type="button"
          class="shrink-0 rounded-sm px-2 py-1 text-xs font-medium text-primary-700 hover:bg-primary-50"
          @click="setGuide(false)"
        >
          Hide guide
        </button>
      </div>
      <ol class="mt-4 grid gap-3 sm:grid-cols-3">
        <li class="rounded-sm bg-white p-4 shadow-sm">
          <span class="flex h-6 w-6 items-center justify-center rounded-sm bg-primary-600 text-xs font-bold text-white">1</span>
          <p class="mt-2 text-sm font-semibold text-zinc-900">Make a campaign first</p>
          <p class="mt-1 text-xs text-zinc-600">
            Create the email campaign you want people to receive and leave it as a draft. Rules fill its
            recipients; you send it yourself when you are ready.
            <NuxtLink to="/tenant/campaigns/add" class="font-medium text-primary-700 underline">
              Create a campaign
            </NuxtLink>
          </p>
        </li>
        <li class="rounded-sm bg-white p-4 shadow-sm">
          <span class="flex h-6 w-6 items-center justify-center rounded-sm bg-primary-600 text-xs font-bold text-white">2</span>
          <p class="mt-2 text-sm font-semibold text-zinc-900">Create a rule</p>
          <p class="mt-1 text-xs text-zinc-600">
            Click <strong>Add to a campaign</strong> to collect the people in a status, or
            <strong>Remove from campaigns</strong> to take out people who should not get promotions.
          </p>
        </li>
        <li class="rounded-sm bg-white p-4 shadow-sm">
          <span class="flex h-6 w-6 items-center justify-center rounded-sm bg-primary-600 text-xs font-bold text-white">3</span>
          <p class="mt-2 text-sm font-semibold text-zinc-900">Let it run</p>
          <p class="mt-1 text-xs text-zinc-600">
            Your rule shows up in the list below. When a loan status changes in LendingQB, the rule acts by
            itself. Use the toggle on a rule to pause or start it, and the bin icon to delete it.
          </p>
        </li>
      </ol>
      <div class="mt-4 rounded-sm bg-white p-4 text-sm text-zinc-700 shadow-sm">
        <p class="font-medium text-zinc-900">Example setup</p>
        <ul class="mt-1 list-disc space-y-1 pl-5 text-xs text-zinc-600">
          <li>
            <strong>Add to campaign:</strong> when status becomes <em>New Lead</em> → add to
            "Lead nurturing" campaign.
          </li>
          <li>
            <strong>Remove from campaign:</strong> while status is <em>LQB Processing</em> → take out of every
            draft campaign.
          </li>
        </ul>
        <p class="mt-2 text-xs text-zinc-500">
          Good to know: each person is added to a campaign only once, a new rule also adds people who are
          already in the status (you can switch that off in the rule), and nothing is ever sent
          automatically. Only Draft campaigns can receive people.
        </p>
      </div>
    </section>
    <button
      v-else
      type="button"
      class="inline-flex items-center rounded-sm py-1 text-xs font-medium text-primary-700 hover:underline"
      @click="setGuide(true)"
    >
      Show the beginner guide
    </button>

    <!-- What do you want to do? -->
    <section class="grid gap-3 sm:grid-cols-2" aria-label="Create a rule">
      <div class="flex flex-col justify-between rounded border border-emerald-200 bg-emerald-50/50 p-5">
        <div>
          <h2 class="text-base font-semibold text-emerald-900">Add people to a campaign</h2>
          <p class="mt-1 text-sm text-emerald-900/80">
            When someone's status changes (for example to <em>New Lead</em>), add them to a campaign
            automatically.
          </p>
        </div>
        <button
          type="button"
          class="mt-4 inline-flex h-9 w-fit items-center rounded-sm bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700"
          @click="openCreate('enroll')"
        >
          + Add to a campaign
        </button>
      </div>
      <div class="flex flex-col justify-between rounded border border-rose-200 bg-rose-50/50 p-5">
        <div>
          <h2 class="text-base font-semibold text-rose-900">Remove people from a campaign</h2>
          <p class="mt-1 text-sm text-rose-900/80">
            While someone is in a status (for example <em>LQB Processing</em>), take them out of
            a campaign's recipients so they don't get the wrong message.
          </p>
        </div>
        <button
          type="button"
          class="mt-4 inline-flex h-9 w-fit items-center rounded-sm border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
          @click="openCreate('exclude')"
        >
          + Remove from campaigns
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
        <div>
          <h2 class="text-base font-semibold text-zinc-900">
            {{ section.title }}
            <span class="ml-1 rounded-sm bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
              {{ section.rows.length }}
            </span>
          </h2>
          <p class="text-sm text-zinc-500">{{ section.help }}</p>
        </div>

        <div
          v-if="!section.rows.length"
          class="rounded-sm border border-dashed border-zinc-300 bg-white px-5 py-6 text-center text-sm text-zinc-500"
        >
          {{ section.empty }}
        </div>

        <ul v-else class="space-y-3">
          <li
            v-for="row in section.rows"
            :key="row.id"
            class="rounded-sm border bg-white p-4 shadow-sm"
            :class="row.enabled ? 'border-zinc-200' : 'border-zinc-200 opacity-70'"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0 flex-1 space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-sm font-semibold text-zinc-900">{{ row.name }}</h3>
                  <span
                    class="rounded-sm px-2 py-0.5 text-xs font-semibold"
                    :class="row.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-600'"
                  >
                    {{ row.enabled ? 'Running' : 'Paused' }}
                  </span>
                </div>

                <p class="text-sm leading-7 text-zinc-700">
                  <template v-if="row.kind === 'enroll'">
                    When a contact's status becomes
                  </template>
                  <template v-else>While a contact's status is</template>
                  <span
                    v-for="chip in statusChips(row)"
                    :key="chip"
                    class="mx-0.5 inline-block rounded-sm bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-800"
                  >
                    {{ chip }}
                  </span>
                  <template v-if="row.kind === 'enroll'">
                    → add them to
                    <strong class="text-zinc-900">{{ targetText(row) }}</strong>
                    <span v-if="row.campaignName" class="text-xs text-zinc-500">({{ row.campaignStatus }})</span>
                  </template>
                  <template v-else>
                    → keep them out of
                    <strong class="text-zinc-900">{{ targetText(row) }}</strong>
                  </template>
                </p>

                <p v-if="row.kind === 'enroll'" class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                  <span><strong class="text-zinc-800">{{ row.enrolledCount }}</strong> in the campaign</span>
                </p>
                <p
                  v-if="row.kind === 'enroll' && row.campaignStatus && row.campaignStatus !== 'Draft'"
                  class="rounded-sm bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800"
                >
                  This campaign is {{ row.campaignStatus }}, so no new people are added. Rules only add people to a Draft campaign.
                </p>
                <p v-if="row.kind === 'enroll' && row.includeExisting" class="text-xs text-zinc-500">
                  Also includes contacts who were already in this status.
                </p>
                <p class="text-xs text-zinc-400">Last checked: {{ fmt(row.lastRunAt) }}</p>
                <p
                  v-if="row.lastError"
                  class="rounded-sm bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800"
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
                  class="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-zinc-300 bg-white text-zinc-600 transition hover:bg-zinc-50 hover:text-zinc-900"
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
                  class="inline-flex h-8 w-8 items-center justify-center rounded-sm text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                  title="Delete rule (people already added stay in the campaign)"
                  aria-label="Delete rule"
                  @click="remove(row)"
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
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      @keydown.escape="modalOpen = false"
    >
      <div class="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded bg-white p-6 shadow-xl">
        <h2 class="text-lg font-semibold text-zinc-900">
          {{
            editingId
              ? 'Edit rule'
              : form.kind === 'enroll'
                ? 'Add people to a campaign'
                : 'Keep people out of campaigns'
          }}
        </h2>
        <p class="mt-1 text-sm text-zinc-500">
          {{
            form.kind === 'enroll'
              ? 'Fill in the steps below. People are added to the campaign\u2019s recipients. Nothing is sent automatically.'
              : 'Fill in the steps below. This takes people out of the campaign\u2019s recipients; emails already sent stay sent.'
          }}
        </p>

        <div class="mt-5 space-y-6">
          <!-- Step 1: status -->
          <section>
            <h3 class="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <span class="flex h-5 w-5 items-center justify-center rounded-sm bg-primary-600 text-xs text-white">1</span>
              {{ form.kind === 'enroll' ? 'Which loan status should trigger this?' : 'Which loan statuses should be protected?' }}
            </h3>
            <p class="mt-1 text-xs text-zinc-500">
              You can pick more than one. The number is how many contacts are in that status right now.
            </p>

            <div v-if="form.statuses.length" class="mt-2 flex flex-wrap gap-1.5">
              <button
                v-for="(label, i) in selectedLabels"
                :key="form.statuses[i]"
                type="button"
                class="inline-flex items-center gap-1 rounded-sm bg-primary-600 px-2.5 py-1 text-xs font-medium text-white"
                :title="`Remove ${label}`"
                @click="toggleIn(form.statuses, form.statuses[i]!)"
              >
                {{ label }} <span aria-hidden="true">×</span>
              </button>
            </div>

            <input
              v-model="statusSearch"
              type="search"
              placeholder="Search statuses…"
              class="mt-2 w-full rounded-sm border border-zinc-300 px-3 py-2 text-sm"
            >

            <div class="mt-2 max-h-44 overflow-y-auto rounded-sm border border-zinc-200 p-2">
              <p v-if="!exactStatusOptions.length" class="px-1 py-2 text-xs text-zinc-500">
                No loan statuses have come in from LendingQB yet. You can still use the groups below.
              </p>
              <div class="flex flex-wrap gap-2">
                <label
                  v-for="opt in shownExactStatuses"
                  :key="opt.value"
                  class="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-sm"
                  :class="form.statuses.includes(opt.value) ? 'border-primary-500 bg-primary-50' : 'border-zinc-200 hover:bg-zinc-50'"
                >
                  <input
                    type="checkbox"
                    :checked="form.statuses.includes(opt.value)"
                    @change="toggleIn(form.statuses, opt.value)"
                  >
                  {{ opt.label }} <span class="text-xs text-zinc-400">{{ opt.count }}</span>
                </label>
              </div>
            </div>

            <details v-if="shownCategories.length" class="mt-2 text-sm" :open="!!statusSearch">
              <summary class="cursor-pointer text-xs font-medium text-primary-700">
                Advanced: pick a whole group of statuses
              </summary>
              <p class="mt-1 text-xs text-zinc-500">
                A group covers every status that fits it, including statuses added later.
              </p>
              <div class="mt-2 flex flex-wrap gap-2">
                <label
                  v-for="opt in shownCategories"
                  :key="opt.value"
                  class="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1.5"
                  :class="form.statuses.includes(opt.value) ? 'border-primary-500 bg-primary-50' : 'border-zinc-200 hover:bg-zinc-50'"
                >
                  <input
                    type="checkbox"
                    :checked="form.statuses.includes(opt.value)"
                    @change="toggleIn(form.statuses, opt.value)"
                  >
                  {{ opt.label }}
                </label>
              </div>
            </details>
          </section>

          <!-- Step 2 -->
          <section v-if="form.kind === 'enroll'">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <span class="flex h-5 w-5 items-center justify-center rounded-sm bg-primary-600 text-xs text-white">2</span>
              Which campaign should they be added to?
            </h3>
            <select
              v-model="form.campaignId"
              class="mt-2 w-full rounded-sm border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="">Choose a campaign…</option>
              <option v-for="c in enrollCampaigns" :key="c.id" :value="c.id">{{ c.name }} ({{ c.status }})</option>
            </select>
            <p v-if="!enrollCampaigns.length" class="mt-2 rounded-sm bg-amber-50 px-3 py-2 text-xs text-amber-900">
              You don't have a campaign to pick yet.
              <NuxtLink to="/tenant/campaigns/add" class="font-semibold underline">Create a campaign first</NuxtLink>,
              then come back.
            </p>
            <p class="mt-1 text-xs text-zinc-500">
              Only Draft campaigns are listed. The rule adds people to its recipients; you send the campaign
              yourself when you are ready.
            </p>
          </section>

          <section v-else>
            <h3 class="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <span class="flex h-5 w-5 items-center justify-center rounded-sm bg-primary-600 text-xs text-white">2</span>
              Which campaigns should they be removed from?
            </h3>
            <div class="mt-2 space-y-2 text-sm">
              <label class="flex items-start gap-2">
                <input v-model="form.campaignScope" type="radio" value="all" class="mt-1">
                <span>
                  <span class="font-medium text-zinc-800">All campaigns (recommended)</span>
                  <span class="block text-xs text-zinc-500">Including campaigns you create later.</span>
                </span>
              </label>
              <label class="flex items-start gap-2">
                <input v-model="form.campaignScope" type="radio" value="selected" class="mt-1">
                <span class="font-medium text-zinc-800">Only the campaigns I choose</span>
              </label>
            </div>
            <div
              v-if="form.campaignScope === 'selected'"
              class="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-sm border border-zinc-200 p-2 text-sm"
            >
              <p v-if="!(data?.campaigns ?? []).length" class="text-xs text-zinc-500">No campaigns yet.</p>
              <label v-for="c in data?.campaigns ?? []" :key="c.id" class="flex items-center gap-2">
                <input
                  type="checkbox"
                  :checked="form.campaignIds.includes(c.id)"
                  @change="toggleIn(form.campaignIds, c.id)"
                >
                {{ c.name }} <span class="text-xs text-zinc-400">({{ c.status }})</span>
              </label>
            </div>
            <p class="mt-2 text-xs text-zinc-500">
              Tip: a campaign that an "Add to campaign" rule feeds for the same status is never emptied by
              "All campaigns".
            </p>
          </section>

          <!-- Step 3 (enroll only) -->
          <section v-if="form.kind === 'enroll'">
            <h3 class="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <span class="flex h-5 w-5 items-center justify-center rounded-sm bg-primary-600 text-xs text-white">3</span>
              Who should be included?
            </h3>
            <div class="mt-2 space-y-2 text-sm">
              <label class="flex items-start gap-2">
                <input v-model="form.includeExisting" type="radio" :value="true" class="mt-1">
                <span>
                  <span class="font-medium text-zinc-800">
                    Everyone already in this status, and anyone who changes later (recommended)
                  </span>
                  <span v-if="existingPeopleCount > 0" class="block text-xs text-amber-700">
                    {{ existingPeopleCount }} {{ existingPeopleCount === 1 ? 'person is' : 'people are' }}
                    already in this status. They are added to the campaign's recipients as soon as the rule is on.
                  </span>
                  <span v-else class="block text-xs text-zinc-500">
                    Anyone already in this status is added as soon as the rule is on.
                  </span>
                </span>
              </label>
              <label class="flex items-start gap-2">
                <input v-model="form.includeExisting" type="radio" :value="false" class="mt-1">
                <span>
                  <span class="font-medium text-zinc-800">Only people whose status changes from now on</span>
                  <span class="block text-xs text-zinc-500">
                    Nobody gets an email either way; you send the campaign yourself.
                  </span>
                </span>
              </label>
            </div>
          </section>

          <!-- Name + on -->
          <section>
            <h3 class="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <span class="flex h-5 w-5 items-center justify-center rounded-sm bg-primary-600 text-xs text-white">{{ form.kind === 'enroll' ? 4 : 3 }}</span>
              Name it (optional)
            </h3>
            <input
              v-model="form.name"
              type="text"
              maxlength="120"
              class="mt-2 w-full rounded-sm border border-zinc-300 px-3 py-2 text-sm"
              placeholder="Leave empty and we'll name it for you"
            >
            <label class="mt-3 flex items-center gap-2 text-sm">
              <input v-model="form.enabled" type="checkbox">
              <span class="font-medium text-zinc-800">Turn this rule on right away</span>
            </label>
          </section>

          <div class="rounded-sm border border-primary-100 bg-primary-50/50 p-3">
            <p class="text-xs font-semibold uppercase tracking-wide text-primary-700">What this rule will do</p>
            <p class="mt-1 text-sm text-zinc-800">{{ summary }}</p>
          </div>

          <p v-if="formError" class="rounded-sm bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
            {{ formError }}
          </p>
        </div>

        <div class="mt-6 flex flex-wrap items-center justify-between gap-2">
          <p class="text-xs text-zinc-500">
            <template v-if="missing.length">To save, {{ missing.join(' and ') }}.</template>
          </p>
          <div class="flex gap-2">
            <button
              type="button"
              class="h-9 rounded-sm border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
              :disabled="saving"
              @click="modalOpen = false"
            >
              Cancel
            </button>
            <button
              type="button"
              class="h-9 rounded-sm bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
              :disabled="saving || missing.length > 0"
              @click="save"
            >
              {{ saving ? 'Saving…' : editingId ? 'Save changes' : 'Create rule' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
