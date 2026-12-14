<script setup lang="ts">
import { Loader2, Send, Users, X } from 'lucide-vue-next'
import {
  FLYER_SHARE_CONTACTS_SEARCH_PLACEHOLDER,
  FLYER_SHARE_LISTS_SEARCH_PLACEHOLDER,
  FLYER_SHARE_LISTS_SELECTED_SUFFIX,
  FLYER_SHARE_MAX_CONTACTS,
  FLYER_SHARE_MAX_LISTS,
  FLYER_SHARE_MODAL_SUBTITLE,
  FLYER_SHARE_MODAL_TITLE,
  FLYER_SHARE_SEND_LABEL
} from '~~/shared/constants/flyerShareCopy'
import {
  FLYER_SHARE_RECIPIENT_MODE_LISTS,
  type FlyerShareRecipientMode
} from '~~/shared/constants/flyerShareRecipientMode'
import { isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import type { ShareRecipientListRow } from '~/composables/useShareFlyerRecipientLists'
import { FLYER_SHARE_MODAL_TRANSITION } from '~~/shared/constants/flyerShareModalMotion'
import { MARKETING_EMBED_OVERLAY_FLYER_SHARE } from '~~/shared/constants/marketingEmbedOverlaySources'

const props = defineProps<{
  open: boolean
  flyerId?: string
  flyerName: string
  flyerImageUrl?: string
  flyerContentType?: string
  contacts: Array<{ id: string; name: string; email: string }>
  filteredContacts: Array<{ id: string; name: string; email: string }>
  selectedCount: number
  hasSelection: boolean
  mode: FlyerShareRecipientMode
  filteredLists: ShareRecipientListRow[]
  selectedListCount: number
  isListSelected: (id: string) => boolean
  searchQuery: string
  pendingLoad: boolean
  pendingSend: boolean
  loadError: string
  isSelected: (id: string) => boolean
}>()

const emit = defineEmits<{
  close: []
  continue: []
  send: []
  refresh: []
  'update:searchQuery': [value: string]
  toggle: [id: string]
  'toggle-list': [id: string]
  'update:mode': [value: FlyerShareRecipientMode]
}>()

const listMode = computed(() => props.mode === FLYER_SHARE_RECIPIENT_MODE_LISTS)
const isPdfFlyer = computed(() => isFlyerPdfMime(props.flyerContentType || ''))
const isImageFlyer = computed(() => Boolean(props.flyerImageUrl) && !isPdfFlyer.value)

useMarketingModalEmbedOverlay(
  MARKETING_EMBED_OVERLAY_FLYER_SHARE,
  toRef(props, 'open')
)
</script>

<template>
  <Teleport to="body">
    <Transition :name="FLYER_SHARE_MODAL_TRANSITION">
      <div
        v-if="open"
        class="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-flyer-title"
      >
        <div
          class="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
          aria-hidden="true"
          @click="emit('close')"
        />
        <div
          class="ai-flyer-create-modal__panel relative flex h-[min(92dvh,860px)] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/20 sm:h-[min(88vh,860px)] sm:rounded-2xl"
          @click.stop
        >
          <header class="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
            <div class="min-w-0">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-primary-600">
                Share
              </p>
              <h2 id="share-flyer-title" class="mt-0.5 text-lg font-semibold text-slate-900">
                {{ FLYER_SHARE_MODAL_TITLE }}
              </h2>
              <p class="mt-1 text-sm text-slate-500">
                {{ FLYER_SHARE_MODAL_SUBTITLE }}
              </p>
              <p class="mt-2 truncate text-sm font-medium text-slate-800" :title="flyerName">
                {{ flyerName }}
              </p>
            </div>
            <button
              type="button"
              class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
              aria-label="Close"
              :disabled="pendingSend"
              @click="emit('close')"
            >
              <X class="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div v-if="flyerImageUrl" class="shrink-0 border-b border-slate-100 bg-slate-50 px-4 py-3 sm:px-5">
            <img
              v-if="isImageFlyer"
              :src="flyerImageUrl"
              :alt="flyerName"
              class="mx-auto h-36 w-auto rounded-lg object-contain ring-1 ring-slate-200"
            >
            <ClientOnly v-else-if="isPdfFlyer && flyerId">
              <div class="mx-auto h-36 w-56 overflow-hidden rounded-lg ring-1 ring-slate-200">
                <TenantFlyerPdfThumbnail :flyer-id="flyerId" :alt="flyerName" />
              </div>
              <template #fallback>
                <div class="mx-auto flex h-36 w-56 items-center justify-center rounded-lg bg-white text-xs font-semibold text-slate-500 ring-1 ring-slate-200">
                  PDF
                </div>
              </template>
            </ClientOnly>
          </div>

          <div class="shrink-0 border-b border-slate-100 px-4 pt-3 sm:px-5">
            <TenantShareFlyerRecipientModeTabs
              :mode="mode"
              :disabled="pendingSend"
              @update:mode="emit('update:mode', $event)"
            />
          </div>

          <div class="flex shrink-0 items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
            <label class="sr-only" for="share-flyer-search">Search</label>
            <input
              id="share-flyer-search"
              :value="searchQuery"
              type="search"
              autocomplete="off"
              :placeholder="listMode ? FLYER_SHARE_LISTS_SEARCH_PLACEHOLDER : FLYER_SHARE_CONTACTS_SEARCH_PLACEHOLDER"
              class="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
              @input="emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
            >
            <button
              type="button"
              class="inline-flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              :disabled="pendingLoad || pendingSend"
              @click="emit('refresh')"
            >
              Refresh
            </button>
          </div>

          <div class="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
            <p v-if="loadError" class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {{ loadError }}
            </p>
            <TenantShareFlyerRecipientRowsSkeleton v-else-if="pendingLoad" />
            <TenantShareFlyerRecipientListRows
              v-else-if="listMode"
              :lists="filteredLists"
              :searching="Boolean(searchQuery.trim())"
              :disabled="pendingSend"
              :is-selected="isListSelected"
              @toggle="emit('toggle-list', $event)"
            />
            <p v-else-if="!filteredContacts.length" class="py-10 text-center text-sm text-slate-500">
              {{ searchQuery.trim() ? 'No contacts match your search.' : 'No contacts with email found.' }}
            </p>
            <ul v-else class="space-y-1.5">
              <li v-for="row in filteredContacts" :key="row.id">
                <label
                  class="flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition"
                  :class="
                    isSelected(row.id)
                      ? 'border-primary-300 bg-primary-50/70 ring-1 ring-primary-200/60'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  "
                >
                  <input
                    type="checkbox"
                    class="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500/30"
                    :checked="isSelected(row.id)"
                    :disabled="pendingSend"
                    @change="emit('toggle', row.id)"
                  >
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-sm font-semibold text-slate-900">
                      {{ row.name || row.email }}
                    </span>
                    <span class="block truncate text-xs text-slate-500">{{ row.email }}</span>
                  </span>
                </label>
              </li>
            </ul>
          </div>

          <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:px-5">
            <p class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Users class="h-3.5 w-3.5" aria-hidden="true" />
              {{ selectedCount }} / {{ FLYER_SHARE_MAX_CONTACTS }} selected
              <span class="text-slate-300" aria-hidden="true">·</span>
              {{ selectedListCount }} / {{ FLYER_SHARE_MAX_LISTS }} {{ FLYER_SHARE_LISTS_SELECTED_SUFFIX }}
            </p>
            <div class="flex gap-2">
              <button
                type="button"
                class="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                :disabled="pendingSend"
                @click="emit('close')"
              >
                Cancel
              </button>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="pendingSend || !hasSelection"
                @click="emit('continue')"
              >
                <Loader2 v-if="pendingSend" class="h-4 w-4 animate-spin" aria-hidden="true" />
                <Send v-else class="h-4 w-4" aria-hidden="true" />
                {{ FLYER_SHARE_SEND_LABEL }}
              </button>
            </div>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
