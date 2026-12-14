<script setup lang="ts">
import { FileText, X } from 'lucide-vue-next'
import { AI_FLYER_LIBRARY_REFERENCE_BADGE } from '~~/shared/constants/aiFlyerLibraryReference'
import type { AiFlyerReferenceAttachment } from '~/composables/useCreateAiFlyerModal'
import type { AiFlyerLibraryReference } from '~/utils/aiFlyerLibraryReferenceOptions'

defineProps<{
  attachments: ReadonlyArray<AiFlyerReferenceAttachment>
  libraryRefs: ReadonlyArray<AiFlyerLibraryReference>
  disabled: boolean
}>()

const emit = defineEmits<{
  removeUpload: [id: string]
  removeLibrary: [id: string]
}>()
</script>

<template>
  <ul
    v-if="attachments.length || libraryRefs.length"
    class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3"
  >
    <li
      v-for="item in libraryRefs"
      :key="`library-${item.id}`"
      class="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div class="aspect-[4/3] bg-slate-50">
        <img
          v-if="item.contentType !== 'application/pdf'"
          :src="item.imageUrl"
          :alt="item.name"
          class="h-full w-full object-cover"
        >
        <ClientOnly v-else>
          <TenantFlyerPdfThumbnail :flyer-id="item.id" :alt="item.name" />
          <template #fallback>
            <div class="flex h-full w-full items-center justify-center bg-slate-50 text-xs font-semibold text-slate-400">
              PDF
            </div>
          </template>
        </ClientOnly>
      </div>
      <span
        v-if="item.categoryName"
        class="absolute left-1.5 top-1.5 z-10 max-w-[calc(100%-3rem)] truncate rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-primary-700 shadow-sm ring-1 ring-primary-200/80 backdrop-blur-sm"
        :title="item.categoryName"
      >
        {{ item.categoryName }}
      </span>
      <div class="space-y-0.5 px-2.5 py-2">
        <p class="truncate text-xs font-medium text-slate-800" :title="item.name">
          {{ item.name }}
        </p>
        <p class="text-[11px] font-medium text-primary-700">
          {{ AI_FLYER_LIBRARY_REFERENCE_BADGE }}
        </p>
      </div>
      <button
        type="button"
        class="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/95 text-slate-600 shadow-sm ring-1 ring-slate-200/80 transition hover:bg-white hover:text-slate-900 disabled:opacity-60"
        :disabled="disabled"
        :aria-label="`Remove ${item.name}`"
        @click="emit('removeLibrary', item.id)"
      >
        <X class="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </li>
    <li
      v-for="attachment in attachments"
      :key="attachment.id"
      class="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div class="aspect-[4/3] bg-slate-50">
        <img
          v-if="attachment.previewUrl"
          :src="attachment.previewUrl"
          :alt="attachment.name"
          class="h-full w-full object-cover"
        >
        <div
          v-else
          class="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400"
        >
          <FileText class="h-5 w-5" aria-hidden="true" />
          <span class="text-[10px] font-semibold uppercase tracking-wide">PDF</span>
        </div>
      </div>
      <div class="space-y-0.5 px-2.5 py-2">
        <p class="truncate text-xs font-medium text-slate-800" :title="attachment.name">
          {{ attachment.name }}
        </p>
        <p class="text-[11px] text-slate-500">
          {{ attachment.sizeLabel }}
        </p>
      </div>
      <button
        type="button"
        class="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/95 text-slate-600 shadow-sm ring-1 ring-slate-200/80 transition hover:bg-white hover:text-slate-900 disabled:opacity-60"
        :disabled="disabled"
        :aria-label="`Remove ${attachment.name}`"
        @click="emit('removeUpload', attachment.id)"
      >
        <X class="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </li>
  </ul>
</template>
