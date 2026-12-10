<script setup lang="ts">
import { History, X } from 'lucide-vue-next'
import {
  FLYER_VERSION_CURRENT_HINT,
  FLYER_VERSION_HISTORY_SUBTITLE,
  FLYER_VERSION_HISTORY_TITLE
} from '~~/shared/constants/flyerVersionHistoryCopy'
import { MARKETING_EMBED_OVERLAY_FLYER_VERSION_HISTORY } from '~~/shared/constants/marketingEmbedOverlaySources'
import type { FlyerVersionHistoryRow } from '~~/shared/utils/buildFlyerVersionHistoryRows'

const props = defineProps<{
  flyerName: string | null
  rows: FlyerVersionHistoryRow[]
  canUse: boolean
  busy: boolean
}>()

const emit = defineEmits<{
  close: []
  view: [revision: number]
  edit: [revision: number]
  print: [revision: number]
  use: [revision: number]
}>()

useMarketingModalEmbedOverlay(
  MARKETING_EMBED_OVERLAY_FLYER_VERSION_HISTORY,
  computed(() => props.flyerName !== null)
)
const { contactCopy } = useFlyerContactCopy()
</script>

<template>
  <Teleport to="body">
    <div
      v-if="flyerName !== null"
      class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flyer-version-history-title"
      tabindex="-1"
      @click.self="emit('close')"
      @keydown.esc="emit('close')"
    >
      <div class="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200/60">
        <div class="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div class="flex min-w-0 gap-3">
            <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
              <History class="h-5 w-5" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <h3 id="flyer-version-history-title" class="truncate text-base font-semibold text-slate-900">
                {{ FLYER_VERSION_HISTORY_TITLE }} — {{ flyerName }}
              </h3>
              <p class="mt-0.5 text-xs text-slate-500">{{ contactCopy(FLYER_VERSION_HISTORY_SUBTITLE) }}</p>
            </div>
          </div>
          <button
            type="button"
            class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
            @click="emit('close')"
          >
            <X class="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div class="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <p class="text-xs text-slate-500">{{ FLYER_VERSION_CURRENT_HINT }}</p>
          <ul class="space-y-2">
            <TenantFlyerVersionHistoryRow
              v-for="row in rows"
              :key="row.revision"
              :row="row"
              :can-use="canUse"
              :disabled="busy"
              @view="emit('view', row.revision)"
              @edit="emit('edit', row.revision)"
              @print="emit('print', row.revision)"
              @use="emit('use', row.revision)"
            />
          </ul>
        </div>
      </div>
    </div>
  </Teleport>
</template>
