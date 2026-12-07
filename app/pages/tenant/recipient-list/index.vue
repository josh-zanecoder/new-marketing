<template>
  <div
    v-if="canUseRecipientList"
    class="mx-auto w-full min-w-0 max-w-6xl space-y-6 overflow-x-hidden antialiased sm:space-y-8"
  >
    <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="min-w-0 space-y-1">
        <p class="text-xs font-semibold uppercase tracking-wider text-primary-600">Audience</p>
        <h1 class="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
          Recipient lists
        </h1>
        <p class="max-w-2xl text-sm text-slate-500 sm:text-[0.9375rem] sm:leading-relaxed">
          Build segments for campaigns with filters on audience and contact attributes.
        </p>
      </div>
      <div class="flex items-center gap-2 sm:shrink-0">
        <NuxtLink
          to="/tenant/recipient-list/add"
          class="btn-cta group"
        >
          <svg class="h-4 w-4 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          New list
        </NuxtLink>
        <TenantRefreshIconButton
          label="Refresh recipient lists"
          :pending="pending"
          @click="() => load({ force: true })"
        />
      </div>
    </header>

    <div
      v-if="data && !data.tenantIdConfigured"
      class="flex gap-3.5 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-5 py-4 text-sm text-amber-950 shadow-sm sm:text-[0.9375rem]"
      role="status"
    >
      <div class="mt-0.5 shrink-0 text-amber-600">
        <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
        </svg>
      </div>
      <div>
        <p class="font-semibold text-amber-950">
          Tenant ID not set
        </p>
        <p class="mt-1.5 leading-relaxed text-amber-900/90">
          Your tenant has no <strong class="font-semibold">tenant ID</strong> in the registry. Lists can still use audience only;
          admin-defined recipient filters apply once a tenant ID is set.
        </p>
      </div>
    </div>

    <div
      v-if="loadError"
      class="flex gap-3.5 rounded-2xl border border-red-200/90 bg-red-50 px-5 py-4 text-sm leading-snug text-red-900 shadow-sm sm:text-[0.9375rem]"
      role="alert"
    >
      <svg class="mt-0.5 h-5 w-5 shrink-0 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
      </svg>
      {{ loadError }}
    </div>

    <div class="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-stretch">
      <div class="relative min-w-0 w-full sm:flex-1 sm:max-w-lg">
        <label class="sr-only" for="recipient-list-search">Search lists</label>
        <svg class="pointer-events-none absolute left-3.5 top-1/2 h-[1.125rem] w-[1.125rem] -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          id="recipient-list-search"
          v-model="searchQuery"
          type="search"
          autocomplete="off"
          placeholder="Search by list name…"
          class="w-full rounded-xl border border-slate-200/90 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] placeholder:text-slate-400 transition-colors focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20 sm:py-3.5 sm:text-[0.9375rem]"
        >
      </div>
      <TenantFilterSelect
        id="recipient-list-audience-filter"
        v-model="audienceFilter"
        label="Filter by audience"
        :options="audienceFilterSelectOptions"
        class="w-full shrink-0 sm:w-[14rem]"
      />
    </div>

    <div v-if="pending" class="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
      <div
        v-for="n in 6"
        :key="n"
        class="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] sm:p-6"
      >
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0 flex-1 space-y-2">
            <div class="h-5 max-w-[75%] animate-pulse rounded-md bg-slate-100" />
            <div class="h-3.5 w-28 animate-pulse rounded bg-slate-100" />
          </div>
          <div class="flex shrink-0 gap-3">
            <div class="h-4 w-10 animate-pulse rounded bg-slate-100" />
            <div class="h-4 w-12 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
        <div class="mt-5 flex-1 space-y-2">
          <div class="h-3 w-36 animate-pulse rounded bg-slate-100" />
          <div class="h-7 w-4/5 max-w-[220px] animate-pulse rounded-full bg-slate-100" />
        </div>
        <div class="mt-6 flex items-end justify-between border-t border-slate-100 pt-5">
          <div class="h-3.5 w-24 animate-pulse rounded bg-slate-100" />
          <div class="h-4 w-10 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
    </div>

    <div
      v-else-if="data && !filteredLists.length"
      class="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-16 text-center shadow-sm shadow-slate-900/[0.03] sm:py-20"
    >
      <div
        class="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 ring-1 ring-primary-100"
      >
        <svg class="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      </div>
      <h3 class="mt-6 text-lg font-semibold tracking-tight text-slate-900">
        {{ data.lists.length ? 'No matching lists' : 'No lists yet' }}
      </h3>
      <p class="mt-2.5 max-w-sm text-sm leading-relaxed text-slate-500 sm:text-[0.9375rem]">
        {{ data.lists.length ? 'Try a different search term or audience filter.' : 'Create your first recipient list to target audiences in email campaigns.' }}
      </p>
      <NuxtLink
        v-if="!data.lists.length"
        to="/tenant/recipient-list/add"
        class="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-primary-600/25 transition-colors hover:bg-primary-700 sm:w-auto"
      >
        Create list
        <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
        </svg>
      </NuxtLink>
    </div>

    <div v-else-if="data" class="space-y-6 sm:space-y-8">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
        <article
          v-for="row in paginatedLists"
          :key="row.id"
          class="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.04] ring-1 ring-slate-900/[0.02] transition-[border-color,box-shadow] hover:border-primary-200/80 hover:shadow-md hover:shadow-slate-900/[0.06] sm:p-6"
        >
          <div class="flex items-start justify-between gap-3 sm:gap-4">
            <div class="min-w-0 flex-1">
              <NuxtLink
                :to="`/tenant/recipient-list/${row.id}`"
                class="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-500/35 focus-visible:ring-offset-2"
              >
                <h2 class="truncate text-base font-semibold leading-snug text-slate-900">
                  {{ row.name }}
                </h2>
              </NuxtLink>
              <p class="mt-1 text-sm text-slate-500">
                {{ listCardSubtitle(row) }}
              </p>
              <p
                v-if="typeof row.memberCount === 'number'"
                class="mt-2 text-sm font-semibold tabular-nums tracking-tight text-primary-600"
              >
                {{ formatRecipientCount(row) }}
              </p>
            </div>
            <div class="flex shrink-0 items-center gap-1.5 text-sm font-semibold">
              <NuxtLink
                :to="makeCampaignHref(row.id)"
                class="group relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-primary-600 transition-all hover:-translate-y-[1px] hover:bg-primary-50 hover:text-primary-700"
                aria-label="Make campaign"
              >
                <Megaphone class="h-4 w-4" :stroke-width="2" aria-hidden="true" />
                <span class="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                  Make campaign
                </span>
              </NuxtLink>
              <NuxtLink
                :to="`/tenant/recipient-list/edit/${row.id}`"
                class="group relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-all hover:-translate-y-[1px] hover:bg-slate-100 hover:text-primary-700"
                aria-label="Edit list"
              >
                <Pencil class="h-4 w-4" :stroke-width="2" aria-hidden="true" />
                <span class="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                  Edit
                </span>
              </NuxtLink>
              <button
                type="button"
                class="group relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 transition-all hover:-translate-y-[1px] hover:bg-red-50 hover:text-red-700"
                aria-label="Delete list"
                @click="listToDelete = row"
              >
                <Trash2 class="h-4 w-4" :stroke-width="2" aria-hidden="true" />
                <span class="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                  Delete
                </span>
              </button>
            </div>
          </div>

          <div class="mt-5 flex-1 sm:mt-5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
              Includes people who:
            </p>
            <div class="mt-2 flex flex-wrap gap-2">
              <template v-if="row.filters?.length">
                <span
                  v-for="(c, idx) in row.filters"
                  :key="idx"
                  class="inline-flex max-w-full items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200/80"
                >
                  <span class="truncate">{{ criterionChipLabel(c) }}</span>
                </span>
              </template>
              <span
                v-else
                class="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200/80"
              >
                No filter criteria
              </span>
            </div>
          </div>

          <div class="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:mt-6 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:pt-5">
            <p class="text-xs text-slate-400 sm:text-sm">
              {{ listCardFooterLeft(row) }}
            </p>
            <NuxtLink
              :to="`/tenant/recipient-list/${row.id}`"
              class="shrink-0 text-sm font-semibold text-primary-600 transition-colors hover:text-primary-700"
            >
              View
            </NuxtLink>
          </div>
        </article>
      </div>

      <div
        v-if="filteredLists.length"
        class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 px-4 py-3.5 shadow-sm shadow-slate-900/[0.03] sm:gap-4 sm:px-6 sm:py-4"
      >
        <p class="min-w-0 text-xs tabular-nums text-slate-500 sm:text-sm">
          <span class="font-semibold text-slate-800">{{ paginationMeta.from }}–{{ paginationMeta.to }}</span>
          <span class="text-slate-300"> / </span>
          <span>{{ paginationMeta.total }} lists</span>
        </p>
        <nav
          class="flex shrink-0 items-center gap-1 sm:gap-1.5"
          aria-label="Recipient lists pagination"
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

    <ClientConfirmationModal
      :open="!!listToDelete"
      title="Delete recipient list"
      :message="deleteListMessage"
      confirm-text="Delete list"
      variant="danger"
      @confirm="confirmDeleteList"
      @cancel="listToDelete = null"
    />
  </div>
</template>

<script setup lang="ts">
import type { TenantRecipientListCriterion } from '~/types/tenantContact'
import { Megaphone, Pencil, Trash2 } from 'lucide-vue-next'
import { formatRegistryLabelForDisplay } from '~/utils/registryLabelDisplay'
import {
  recipientCriterionPropertyLabel,
  recipientFilterValueDisplay
} from '~/utils/recipientFilterDisplay'

definePageMeta({ layout: 'default' })

const router = useRouter()
const {
  allowTenantRecipientList,
  loadDefaultCampaignSender,
  loaded: recipientListFlagLoaded
} = useDefaultCampaignSender()
void loadDefaultCampaignSender()

// Default ON: show while flags load (ref starts true). Redirect only after load says off.
const canUseRecipientList = computed(() => allowTenantRecipientList.value !== false)

watch(
  [recipientListFlagLoaded, allowTenantRecipientList],
  ([loaded, allowed]) => {
    if (!loaded) return
    if (allowed === false) {
      void router.replace('/tenant/dashboard')
    }
  },
  { immediate: true }
)

function criterionChipLabel(c: TenantRecipientListCriterion): string {
  const p = recipientCriterionPropertyLabel(c.property)
  const v = recipientFilterValueDisplay(c.value, c.property)
  return `${p} = ${v}`
}

const PAGE_SIZE = 10

interface ListRow {
  id: string
  name: string
  audience: string
  filters: TenantRecipientListCriterion[]
  filterMode?: 'and' | 'or'
  updatedAt: string | null
  /** Resolved members visible to the current user (from API). */
  memberCount?: number | null
  associatedLoanOfficerEmail?: string
  associatedLoanOfficerName?: string
}

interface RegistryFilterRow {
  id: string
  name: string
  contactType: string
  property: string
  propertyType: string
  propertyValue: string
  enabled: boolean
}

interface ContactTypeRow {
  key: string
  label: string
  sortOrder: number
  enabled?: boolean
}

interface RecipientListIndexPayload {
  tenantIdConfigured: boolean
  lists: ListRow[]
  recipientFilters: RegistryFilterRow[]
  contactTypes?: ContactTypeRow[]
}

function serverAuthHeaders(): { headers?: HeadersInit } {
  if (!import.meta.server) return {}
  try {
    return { headers: useRequestHeaders(['cookie']) as HeadersInit }
  } catch {
    return {}
  }
}

const pending = ref(true)
const loadError = ref('')
const data = ref<RecipientListIndexPayload | null>(null)
const loadedAt = ref(0)
let loadInFlight: Promise<void> | null = null
const searchQuery = ref('')
const audienceFilter = ref<string>('all')
const currentPage = ref(1)

const audienceOptions = computed((): { value: string; label: string }[] => {
  const d = data.value
  if (!d) return []
  const seen = new Set<string>()
  for (const f of d.recipientFilters ?? []) {
    if (f.enabled && typeof f.contactType === 'string' && f.contactType.trim()) {
      seen.add(f.contactType.trim().toLowerCase())
    }
  }
  for (const t of d.contactTypes ?? []) {
    if (t.enabled === false) continue
    const k = String(t.key ?? '')
      .trim()
      .toLowerCase()
    if (k) seen.add(k)
  }
  if (!seen.size) return []
  const labelByKey = new Map<string, string>()
  const orderByKey = new Map<string, number>()
  for (const t of d.contactTypes ?? []) {
    const k = String(t.key ?? '')
      .trim()
      .toLowerCase()
    if (!k) continue
    labelByKey.set(k, String(t.label ?? '').trim() || k)
    orderByKey.set(k, Number(t.sortOrder ?? 0))
  }
  const keys = [...seen]
  keys.sort((a, b) => {
    const oa = orderByKey.has(a) ? orderByKey.get(a)! : 9999
    const ob = orderByKey.has(b) ? orderByKey.get(b)! : 9999
    if (oa !== ob) return oa - ob
    return a.localeCompare(b)
  })
  return keys.map((value) => ({
    value,
    label:
      labelByKey.get(value) ??
      value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()
  }))
})

const audienceFilterSelectOptions = computed(() => [
  { value: 'all', label: 'All audiences' },
  ...audienceOptions.value
])

const filteredLists = computed(() => {
  const lists = data.value?.lists ?? []
  const q = searchQuery.value.trim().toLowerCase()
  let out = lists
  if (audienceFilter.value !== 'all') {
    const aud = audienceFilter.value.toLowerCase()
    out = out.filter((row) => (row.audience ?? '').toLowerCase() === aud)
  }
  if (q) {
    out = out.filter((row) => row.name.toLowerCase().includes(q))
  }
  return out
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredLists.value.length / PAGE_SIZE))
)

const paginatedLists = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredLists.value.slice(start, start + PAGE_SIZE)
})

const paginationMeta = computed(() => {
  const total = filteredLists.value.length
  if (!total) return { from: 0, to: 0, total: 0 }
  const from = (currentPage.value - 1) * PAGE_SIZE + 1
  const to = Math.min(currentPage.value * PAGE_SIZE, total)
  return { from, to, total }
})

watch([searchQuery, audienceFilter], () => {
  currentPage.value = 1
})

watch(audienceOptions, (opts) => {
  if (audienceFilter.value === 'all') return
  if (!opts.some((o) => o.value === audienceFilter.value)) {
    audienceFilter.value = 'all'
  }
})

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})

const listToDelete = ref<ListRow | null>(null)
const deleteListPending = ref(false)

const deleteListMessage = computed(() => {
  const row = listToDelete.value
  if (!row) return ''
  return `Permanently delete “${row.name}”? Campaigns that used this list will have the list unlinked (they stay as manual audience with any saved recipients). This cannot be undone.`
})

async function confirmDeleteList() {
  const row = listToDelete.value
  if (!row || deleteListPending.value) return
  deleteListPending.value = true
  try {
    await $fetch(`/api/v1/tenant/recipient-list/${encodeURIComponent(row.id)}`, {
      method: 'DELETE',
      credentials: 'include',
      ...serverAuthHeaders()
    })
    listToDelete.value = null
    clearNuxtPayloadCache(RECIPIENT_LIST_CACHE_KEY)
    await load({ force: true })
  } catch (e: unknown) {
    loadError.value =
      e && typeof e === 'object' && 'data' in e
        ? String((e as { data?: { message?: string } }).data?.message ?? 'Failed to delete list')
        : 'Failed to delete list'
    listToDelete.value = null
  } finally {
    deleteListPending.value = false
  }
}

function listCardSubtitle(row: ListRow): string {
  const loEmail = row.associatedLoanOfficerEmail?.trim()
  if (loEmail) {
    const loName = row.associatedLoanOfficerName?.trim()
    return loName ? `LO: ${loName}` : `LO: ${loEmail}`
  }
  if (row.audience?.trim()) {
    const show = formatRegistryLabelForDisplay(row.audience)
    return show.replace(/\b\w/g, (m) => m.toUpperCase())
  }
  if (row.updatedAt) {
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(row.updatedAt))
    } catch {
      return 'Recipient list'
    }
  }
  return 'Recipient list'
}

function formatRecipientCount(row: ListRow): string {
  const n = row.memberCount
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return ''
  const formatted = n.toLocaleString()
  return `${formatted} ${n === 1 ? 'recipient' : 'recipients'}`
}

function listCardFooterLeft(row: ListRow): string {
  if (row.updatedAt) {
    try {
      return `Updated ${new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(row.updatedAt))}`
    } catch {
      return ''
    }
  }
  return ''
}

function makeCampaignHref(listId: string): string {
  return `/tenant/campaigns/add?recipientListId=${encodeURIComponent(listId)}`
}

const RECIPIENT_LIST_CACHE_KEY = TENANT_RECIPIENT_LIST_INDEX_CACHE_KEY

async function load(options?: { force?: boolean }) {
  const force = options?.force === true
  const hasFreshData = !!data.value && Date.now() - loadedAt.value < 15000
  if (!force && hasFreshData) return
  if (!force && !data.value) {
    const cached = readNuxtPayloadCache(RECIPIENT_LIST_CACHE_KEY, useNuxtApp()) as
      | RecipientListIndexPayload
      | undefined
    if (cached && Array.isArray(cached.lists)) {
      data.value = cached
      loadedAt.value = Date.now()
      pending.value = false
      loadError.value = ''
      return
    }
  }
  if (loadInFlight) return loadInFlight

  loadInFlight = (async () => {
    pending.value = true
    loadError.value = ''
    try {
      const res = await $fetch<RecipientListIndexPayload>('/api/v1/tenant/recipient-list', {
        credentials: 'include',
        ...serverAuthHeaders(),
        query: { scope: 'index' }
      })
      data.value = {
        tenantIdConfigured: res.tenantIdConfigured,
        lists: res.lists ?? [],
        recipientFilters: res.recipientFilters ?? [],
        contactTypes: res.contactTypes ?? []
      }
      useNuxtApp().payload.data[RECIPIENT_LIST_CACHE_KEY] = data.value
      loadedAt.value = Date.now()
    } catch (e: unknown) {
      loadError.value =
        e && typeof e === 'object' && 'data' in e
          ? String((e as { data?: { message?: string } }).data?.message ?? 'Failed to load')
          : 'Failed to load'
      data.value = null
    } finally {
      pending.value = false
      loadInFlight = null
    }
  })()

  return loadInFlight
}

onMounted(() => {
  load()
})
</script>
