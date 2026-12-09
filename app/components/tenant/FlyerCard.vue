<script setup lang="ts">
import { Eye, Printer, Share2, Sparkles, Trash2 } from 'lucide-vue-next'
import { isFlyerImageMime, isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'
import { AI_FLYER_REVISE_BUTTON_LABEL } from '~~/shared/constants/aiFlyerReviseCopy'
import {
  FLYER_CARD_ACTIONS_GROUP_LABEL,
  FLYER_CARD_DELETE_LABEL,
  FLYER_CARD_OPEN_PREVIEW_HINT,
  FLYER_CARD_PRINT_BLOCKED_HINT,
  FLYER_CARD_PRINT_LABEL,
  FLYER_CARD_REVISE_SHORT_LABEL,
  FLYER_CARD_VIEW_LABEL
} from '~~/shared/constants/flyerCardActionsCopy'
import { FLYER_SHARE_BUTTON_LABEL } from '~~/shared/constants/flyerShareCopy'

const props = defineProps<{
  flyer: FlyerGroupItem
  canDelete?: boolean
  canRevise?: boolean
  canPrint?: boolean
  canShare?: boolean
  showApprovalBadge?: boolean
}>()

const canPrintFlyer = computed(() => props.canPrint !== false)
const showRevise = computed(() => props.canRevise === true)
const showDelete = computed(() => props.canDelete === true)
const showShare = computed(() => props.canShare === true)

const emit = defineEmits<{
  print: []
  view: []
  delete: []
  revise: []
  share: []
  'filter-category': [categoryId: string]
}>()

const categoryLabel = computed(() => props.flyer.categoryName?.trim() || 'Uncategorized')
const canFilterCategory = computed(() => Boolean(props.flyer.categoryId?.trim()))
const isImage = computed(() => isFlyerImageMime(props.flyer.contentType || ''))
const isPdf = computed(() => isFlyerPdfMime(props.flyer.contentType || ''))

const secondaryBtnClass =
  'inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11px] font-semibold text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500'
</script>

<template>
  <article class="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
    <div class="relative aspect-[4/3] bg-zinc-100">
      <img
        v-if="isImage"
        :src="flyer.imageUrl"
        :alt="flyer.name"
        class="h-full w-full object-cover"
        loading="lazy"
      >
      <ClientOnly v-else-if="isPdf">
        <TenantFlyerPdfThumbnail
          :flyer-id="flyer.id"
          :alt="flyer.name"
        />
        <template #fallback>
          <div class="flex h-full w-full items-center justify-center bg-zinc-100">
            <span
              class="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-700 ring-1 ring-zinc-200"
            >
              PDF
            </span>
          </div>
        </template>
      </ClientOnly>
      <div
        v-else
        class="flex h-full w-full flex-col items-center justify-center gap-2 bg-zinc-100 px-4 text-center"
      >
        <span
          class="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-zinc-700 ring-1 ring-zinc-200"
        >
          File
        </span>
      </div>

      <button
        type="button"
        class="absolute inset-0 z-[1] cursor-pointer bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
        :aria-label="`${FLYER_CARD_OPEN_PREVIEW_HINT}: ${flyer.name}`"
        :title="FLYER_CARD_OPEN_PREVIEW_HINT"
        @click="emit('view')"
      />

      <div class="absolute left-2.5 top-2.5 z-10 max-w-[calc(100%-1.25rem)]">
        <button
          v-if="canFilterCategory"
          type="button"
          class="inline-flex max-w-full items-center truncate rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-primary-700 shadow-sm ring-1 ring-primary-200/80 backdrop-blur-sm transition hover:bg-primary-50"
          :title="`Show only ${categoryLabel}`"
          @click.stop="emit('filter-category', flyer.categoryId!)"
        >
          {{ categoryLabel }}
        </button>
        <span
          v-else
          class="inline-flex max-w-full items-center truncate rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 shadow-sm ring-1 ring-zinc-200/90 backdrop-blur-sm"
        >
          {{ categoryLabel }}
        </span>
      </div>
    </div>

    <div class="space-y-2.5 p-3.5">
      <div class="flex items-start justify-between gap-2">
        <p class="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-900" :title="flyer.name">
          {{ flyer.name }}
        </p>
        <TenantFlyerApprovalBadge
          v-if="showApprovalBadge"
          class="shrink-0"
          :status="flyer.approvalStatus"
        />
      </div>

      <button
        type="button"
        class="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary-600 px-2.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!canPrintFlyer"
        :title="canPrintFlyer ? FLYER_CARD_PRINT_LABEL : FLYER_CARD_PRINT_BLOCKED_HINT"
        @click="emit('print')"
      >
        <Printer class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {{ FLYER_CARD_PRINT_LABEL }}
      </button>

      <div
        class="flex items-stretch divide-x divide-zinc-100 rounded-xl border border-zinc-200 bg-zinc-50/80"
        data-flyer-card-actions
        role="group"
        :aria-label="FLYER_CARD_ACTIONS_GROUP_LABEL"
      >
        <button
          type="button"
          :class="secondaryBtnClass"
          :aria-label="FLYER_CARD_VIEW_LABEL"
          :title="FLYER_CARD_VIEW_LABEL"
          @click="emit('view')"
        >
          <Eye class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{{ FLYER_CARD_VIEW_LABEL }}</span>
        </button>
        <button
          v-if="showShare"
          type="button"
          :class="secondaryBtnClass"
          :aria-label="FLYER_SHARE_BUTTON_LABEL"
          :title="FLYER_SHARE_BUTTON_LABEL"
          @click="emit('share')"
        >
          <Share2 class="h-3.5 w-3.5 shrink-0 text-sky-700" aria-hidden="true" />
          <span class="text-sky-800">{{ FLYER_SHARE_BUTTON_LABEL }}</span>
        </button>
        <button
          v-if="showRevise"
          type="button"
          :class="secondaryBtnClass"
          :aria-label="AI_FLYER_REVISE_BUTTON_LABEL"
          :title="AI_FLYER_REVISE_BUTTON_LABEL"
          @click="emit('revise')"
        >
          <Sparkles class="h-3.5 w-3.5 shrink-0 text-primary-600" aria-hidden="true" />
          <span class="text-primary-700">{{ FLYER_CARD_REVISE_SHORT_LABEL }}</span>
        </button>
        <button
          v-if="showDelete"
          type="button"
          :class="secondaryBtnClass"
          :aria-label="`${FLYER_CARD_DELETE_LABEL} ${flyer.name}`"
          :title="FLYER_CARD_DELETE_LABEL"
          @click="emit('delete')"
        >
          <Trash2 class="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
          <span class="text-red-700">{{ FLYER_CARD_DELETE_LABEL }}</span>
        </button>
      </div>
    </div>
  </article>
</template>
