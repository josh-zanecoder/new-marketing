<script setup lang="ts">
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-vue-next'
import {
  FLYER_SHARE_CLOSE_LABEL,
  FLYER_SHARE_DONE_LABEL,
  FLYER_SHARE_FAILED_HEADING,
  FLYER_SHARE_RESULT_ERROR,
  FLYER_SHARE_RESULT_MAX_FAILURES_SHOWN,
  FLYER_SHARE_RESULT_PARTIAL,
  FLYER_SHARE_RETRY_LABEL
} from '~~/shared/constants/flyerShareFeedbackCopy'
import { FLYER_SHARE_MODAL_TRANSITION } from '~~/shared/constants/flyerShareModalMotion'
import { MARKETING_EMBED_OVERLAY_FLYER_SHARE_RESULT } from '~~/shared/constants/marketingEmbedOverlaySources'
import type { FlyerShareResult } from '~~/shared/utils/flyerShareResult'

const props = defineProps<{ result: FlyerShareResult | null }>()

const emit = defineEmits<{ close: []; retry: [] }>()

useMarketingModalEmbedOverlay(
  MARKETING_EMBED_OVERLAY_FLYER_SHARE_RESULT,
  computed(() => props.result !== null)
)

const isError = computed(() => props.result?.kind === FLYER_SHARE_RESULT_ERROR)
const isPartial = computed(() => props.result?.kind === FLYER_SHARE_RESULT_PARTIAL)
const shownFailures = computed(
  () => props.result?.failedEmails.slice(0, FLYER_SHARE_RESULT_MAX_FAILURES_SHOWN) ?? []
)
const hiddenFailures = computed(
  () => (props.result?.failedEmails.length ?? 0) - shownFailures.value.length
)
</script>

<template>
  <Teleport to="body">
    <Transition :name="FLYER_SHARE_MODAL_TRANSITION">
      <div
        v-if="result"
        class="fixed inset-0 z-[140] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="flyer-share-result-title"
        @click.self="emit('close')"
        @keydown.esc="emit('close')"
      >
        <div class="ai-flyer-create-modal__panel w-full max-w-md overflow-hidden rounded-2xl bg-white text-center shadow-2xl ring-1 ring-slate-200/70">
          <div class="px-6 pb-5 pt-7">
            <div
              class="mx-auto flex h-14 w-14 items-center justify-center rounded-full ring-8"
              :class="
                isError
                  ? 'bg-red-50 text-red-600 ring-red-50/60'
                  : isPartial
                    ? 'bg-amber-50 text-amber-600 ring-amber-50/60'
                    : 'bg-emerald-50 text-emerald-600 ring-emerald-50/60'
              "
              aria-hidden="true"
            >
              <XCircle v-if="isError" class="h-7 w-7" />
              <AlertTriangle v-else-if="isPartial" class="h-7 w-7" />
              <CheckCircle2 v-else class="h-7 w-7" />
            </div>
            <h3 id="flyer-share-result-title" class="mt-4 text-lg font-semibold tracking-tight text-slate-900">
              {{ result.title }}
            </h3>
            <p class="mt-1.5 text-sm leading-relaxed text-slate-600">{{ result.body }}</p>

            <div v-if="shownFailures.length" class="mt-4 rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2.5 text-left">
              <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                {{ FLYER_SHARE_FAILED_HEADING }}
              </p>
              <ul class="mt-1 space-y-0.5">
                <li v-for="email in shownFailures" :key="email" class="truncate text-xs text-slate-700" :title="email">
                  {{ email }}
                </li>
              </ul>
              <p v-if="hiddenFailures > 0" class="mt-1 text-xs text-slate-500">+{{ hiddenFailures }} more</p>
            </div>
          </div>

          <div class="flex justify-center gap-2 border-t border-slate-100 bg-slate-50/80 px-6 py-4">
            <template v-if="isError">
              <button
                type="button"
                class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                @click="emit('close')"
              >
                {{ FLYER_SHARE_CLOSE_LABEL }}
              </button>
              <button
                type="button"
                class="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-700"
                @click="emit('retry')"
              >
                {{ FLYER_SHARE_RETRY_LABEL }}
              </button>
            </template>
            <button
              v-else
              type="button"
              class="min-w-[8rem] rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              @click="emit('close')"
            >
              {{ FLYER_SHARE_DONE_LABEL }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
