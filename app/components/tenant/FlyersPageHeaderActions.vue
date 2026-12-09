<script setup lang="ts">
import { ClipboardCheck, FolderCog, Plus, Sparkles } from 'lucide-vue-next'
import { AI_FLYER_CREATE_BUTTON_LABEL } from '~~/shared/constants/aiFlyerCreateCopy'
import {
  FLYERS_APPROVALS_PATH,
  FLYERS_HEADER_ACTIONS_GROUP_LABEL,
  FLYERS_HEADER_ADD_LABEL,
  FLYERS_HEADER_APPROVALS_LABEL,
  FLYERS_HEADER_MANAGE_CATEGORIES_LABEL,
  FLYERS_HEADER_REFRESH_LABEL
} from '~~/shared/constants/flyersPageHeaderCopy'

defineProps<{
  categoriesPath: string
  showAiCreate: boolean
  showAdd: boolean
  showApprovals: boolean
  approvalsBadgeLabel?: string
  createDisabled: boolean
  refreshPending: boolean
}>()

const emit = defineEmits<{
  'ai-create': []
  add: []
  refresh: []
}>()

const outlineBtnClass =
  'inline-flex h-10 shrink-0 items-center whitespace-nowrap justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-3.5 text-sm font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500'
</script>

<template>
  <div
    class="flex w-full flex-wrap items-center justify-between gap-2 xl:w-auto xl:shrink-0 xl:flex-nowrap xl:justify-end"
    role="group"
    :aria-label="FLYERS_HEADER_ACTIONS_GROUP_LABEL"
  >
    <div class="flex items-center gap-2">
      <TenantRefreshIconButton
        class="!h-10 !w-10 shrink-0 justify-center"
        :label="FLYERS_HEADER_REFRESH_LABEL"
        :pending="refreshPending"
        @click="emit('refresh')"
      />
      <NuxtLink :to="categoriesPath" :class="outlineBtnClass">
        <FolderCog class="h-4 w-4 text-zinc-500" aria-hidden="true" />
        {{ FLYERS_HEADER_MANAGE_CATEGORIES_LABEL }}
      </NuxtLink>
      <NuxtLink v-if="showApprovals" :to="FLYERS_APPROVALS_PATH" :class="outlineBtnClass">
        <ClipboardCheck class="h-4 w-4 text-amber-600" aria-hidden="true" />
        {{ FLYERS_HEADER_APPROVALS_LABEL }}
        <span
          v-if="approvalsBadgeLabel"
          class="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
        >
          {{ approvalsBadgeLabel }}
        </span>
      </NuxtLink>
    </div>

    <span
      v-if="showAiCreate || showAdd"
      class="mx-1 hidden h-6 w-px shrink-0 bg-zinc-200 xl:block"
      aria-hidden="true"
    />

    <div class="flex items-center gap-2">
      <button
        v-if="showAiCreate"
        type="button"
        class="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-primary-200 bg-gradient-to-r from-primary-50 to-violet-50 px-3.5 text-sm font-semibold text-primary-700 shadow-sm transition hover:border-primary-300 hover:from-primary-100 hover:to-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
        :disabled="createDisabled"
        @click="emit('ai-create')"
      >
        <Sparkles class="h-4 w-4 text-violet-600" aria-hidden="true" />
        {{ AI_FLYER_CREATE_BUTTON_LABEL }}
      </button>
      <button
        v-if="showAdd"
        type="button"
        class="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
        :disabled="createDisabled"
        @click="emit('add')"
      >
        <Plus class="h-4 w-4" aria-hidden="true" />
        {{ FLYERS_HEADER_ADD_LABEL }}
      </button>
    </div>
  </div>
</template>
