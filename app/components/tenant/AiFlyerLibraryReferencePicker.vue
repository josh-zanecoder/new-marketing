<script setup lang="ts">
import { Check, Images, Search, X } from 'lucide-vue-next'
import {
  AI_FLYER_LIBRARY_REFERENCE_CANCEL_LABEL,
  AI_FLYER_LIBRARY_REFERENCE_DONE_LABEL,
  AI_FLYER_LIBRARY_REFERENCE_EMPTY,
  AI_FLYER_LIBRARY_REFERENCE_IMAGE_ONLY_HINT,
  AI_FLYER_LIBRARY_REFERENCE_NO_MATCH,
  AI_FLYER_LIBRARY_REFERENCE_PICKER_SUBTITLE,
  AI_FLYER_LIBRARY_REFERENCE_PICKER_TITLE,
  AI_FLYER_LIBRARY_REFERENCE_SEARCH_PLACEHOLDER,
  aiFlyerLibraryReferenceSelectedLabel
} from '~~/shared/constants/aiFlyerLibraryReference'
import { AI_FLYER_CREATE_MODAL_TRANSITION } from '~~/shared/constants/aiFlyerCreateModalMotion'
import type { AiFlyerLibraryReference } from '~/utils/aiFlyerLibraryReferenceOptions'

defineProps<{
  open: boolean
  options: ReadonlyArray<AiFlyerLibraryReference>
  hasAny: boolean
  draftIds: ReadonlyArray<string>
  remaining: number
}>()

const searchQuery = defineModel<string>('searchQuery', { required: true })

const emit = defineEmits<{
  toggle: [id: string]
  confirm: []
  close: []
}>()
</script>

<template>
  <Teleport to="body">
    <Transition :name="AI_FLYER_CREATE_MODAL_TRANSITION">
      <div
        v-if="open"
        class="fixed inset-0 z-[110] flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-flyer-library-picker-title"
        @click.self="emit('close')"
      >
        <div
          class="ai-flyer-create-modal__panel flex h-[min(90vh,40rem)] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/20 sm:rounded-2xl"
        >
          <div class="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div class="flex min-w-0 items-start gap-3">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100"
                aria-hidden="true"
              >
                <Images class="h-5 w-5" />
              </div>
              <div class="min-w-0">
                <h3 id="ai-flyer-library-picker-title" class="text-base font-semibold text-slate-900">
                  {{ AI_FLYER_LIBRARY_REFERENCE_PICKER_TITLE }}
                </h3>
                <p class="mt-0.5 text-sm text-slate-500">
                  {{ AI_FLYER_LIBRARY_REFERENCE_PICKER_SUBTITLE }}
                </p>
              </div>
            </div>
            <button
              type="button"
              class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
              @click="emit('close')"
            >
              <X class="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div class="border-b border-slate-100 px-5 py-3 sm:px-6">
            <label class="relative block">
              <span class="sr-only">{{ AI_FLYER_LIBRARY_REFERENCE_SEARCH_PLACEHOLDER }}</span>
              <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                v-model="searchQuery"
                type="search"
                :placeholder="AI_FLYER_LIBRARY_REFERENCE_SEARCH_PLACEHOLDER"
                class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm placeholder:text-slate-400 focus:border-primary-300 focus:outline-none focus:ring-[3px] focus:ring-primary-500/20"
              >
            </label>
            <p class="mt-2 text-[11px] text-slate-500">{{ AI_FLYER_LIBRARY_REFERENCE_IMAGE_ONLY_HINT }}</p>
          </div>

          <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
            <p v-if="!hasAny" class="py-12 text-center text-sm text-slate-500">
              {{ AI_FLYER_LIBRARY_REFERENCE_EMPTY }}
            </p>
            <p v-else-if="!options.length" class="py-12 text-center text-sm text-slate-500">
              {{ AI_FLYER_LIBRARY_REFERENCE_NO_MATCH }}
            </p>
            <ul v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              <li v-for="option in options" :key="option.id">
                <button
                  type="button"
                  class="group relative block w-full overflow-hidden rounded-xl border bg-white text-left shadow-sm transition focus:outline-none focus-visible:ring-[3px] focus-visible:ring-primary-500/30 disabled:cursor-not-allowed disabled:opacity-50"
                  :class="
                    draftIds.includes(option.id)
                      ? 'border-primary-500 ring-2 ring-primary-500/30'
                      : 'border-slate-200 hover:border-primary-300'
                  "
                  :aria-pressed="draftIds.includes(option.id)"
                  :disabled="!draftIds.includes(option.id) && remaining <= 0"
                  @click="emit('toggle', option.id)"
                >
                  <div class="aspect-[4/5] bg-slate-50">
                    <img
                      v-if="option.contentType !== 'application/pdf'"
                      :src="option.imageUrl"
                      :alt="option.name"
                      loading="lazy"
                      class="h-full w-full object-cover"
                    >
                    <ClientOnly v-else>
                      <TenantFlyerPdfThumbnail :flyer-id="option.id" :alt="option.name" />
                      <template #fallback>
                        <div class="flex h-full w-full items-center justify-center bg-slate-50 text-xs font-semibold text-slate-400">
                          PDF
                        </div>
                      </template>
                    </ClientOnly>
                  </div>
                  <span
                    v-if="option.categoryName"
                    class="absolute left-2 top-2 z-10 max-w-[calc(100%-3.5rem)] truncate rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-primary-700 shadow-sm ring-1 ring-primary-200/80 backdrop-blur-sm"
                    :title="option.categoryName"
                  >
                    {{ option.categoryName }}
                  </span>
                  <span
                    class="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full ring-1 transition"
                    :class="
                      draftIds.includes(option.id)
                        ? 'bg-primary-600 text-white ring-primary-600'
                        : 'bg-white/90 text-transparent ring-slate-300 group-hover:text-slate-300'
                    "
                    aria-hidden="true"
                  >
                    <Check class="h-3.5 w-3.5" />
                  </span>
                  <div class="space-y-0.5 px-2.5 py-2">
                    <p class="truncate text-xs font-medium text-slate-800" :title="option.name">
                      {{ option.name }}
                    </p>
                  </div>
                </button>
              </li>
            </ul>
          </div>

          <div class="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6">
            <p class="mr-auto text-xs tabular-nums text-slate-500">
              {{ aiFlyerLibraryReferenceSelectedLabel(draftIds.length, remaining) }}
            </p>
            <button
              type="button"
              class="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
              @click="emit('close')"
            >
              {{ AI_FLYER_LIBRARY_REFERENCE_CANCEL_LABEL }}
            </button>
            <button
              type="button"
              class="rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700"
              @click="emit('confirm')"
            >
              {{ AI_FLYER_LIBRARY_REFERENCE_DONE_LABEL }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
