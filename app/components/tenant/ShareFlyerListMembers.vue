<script setup lang="ts">
import { Loader2 } from 'lucide-vue-next'
import {
  FLYER_SHARE_LIST_MEMBERS_EMPTY_MESSAGE,
  FLYER_SHARE_LIST_MEMBERS_LOAD_MORE_LABEL,
  FLYER_SHARE_LIST_MEMBERS_RETRY_LABEL,
  flyerShareListMembersShownLabel
} from '~~/shared/constants/flyerShareCopy'
import { FLYER_SHARE_RECIPIENTS_HEADING } from '~~/shared/constants/flyerShareFeedbackCopy'
import type { ShareListMembersState } from '~/composables/useShareFlyerListMembers'
import { recipientAvatarTone, recipientInitials } from '~/utils/recipientDisplay'

defineProps<{ state: ShareListMembersState }>()

const emit = defineEmits<{ 'load-more': []; retry: [] }>()
</script>

<template>
  <div class="ml-7 mt-1.5 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
    <div class="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3 py-1.5">
      <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {{ FLYER_SHARE_RECIPIENTS_HEADING }}
        <span v-if="state.loaded" class="ml-1 rounded-full bg-slate-200/70 px-1.5 py-0.5 text-[10px] text-slate-600">
          {{ state.total }}
        </span>
      </p>
      <span v-if="state.loaded && state.items.length" class="text-[11px] text-slate-400">
        {{ flyerShareListMembersShownLabel(state.items.length, state.total) }}
      </span>
    </div>

    <div class="px-3 py-2">
      <TenantShareFlyerListMembersSkeleton v-if="!state.loaded && !state.error" />
      <template v-else>
        <p v-if="state.loaded && !state.items.length" class="py-1 text-xs text-slate-500">
          {{ FLYER_SHARE_LIST_MEMBERS_EMPTY_MESSAGE }}
        </p>
        <ul v-else class="max-h-56 divide-y divide-slate-100 overflow-y-auto">
          <li v-for="member in state.items" :key="member.id" class="flex min-w-0 items-center gap-2.5 py-1.5">
            <span
              class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
              :class="recipientAvatarTone(member.email)"
              aria-hidden="true"
            >
              {{ recipientInitials(member.name || member.email) }}
            </span>
            <span class="min-w-0 flex-1">
              <span
                class="block truncate text-xs font-medium text-slate-800"
                :title="member.name || member.email"
              >
                {{ member.name || member.email }}
              </span>
              <span v-if="member.name" class="block truncate text-[11px] text-slate-500" :title="member.email">
                {{ member.email }}
              </span>
            </span>
          </li>
        </ul>

        <div v-if="state.error || state.page < state.totalPages" class="mt-1.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[11px]">
          <span v-if="state.error" class="text-red-600" role="alert">{{ state.error }}</span>
          <button
            v-if="state.error"
            type="button"
            class="font-semibold text-primary-700 hover:underline"
            @click="emit('retry')"
          >
            {{ FLYER_SHARE_LIST_MEMBERS_RETRY_LABEL }}
          </button>
          <button
            v-else
            type="button"
            class="mx-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-primary-700 hover:bg-primary-50 disabled:opacity-50"
            :disabled="state.loading"
            @click="emit('load-more')"
          >
            <Loader2 v-if="state.loading" class="h-3 w-3 animate-spin" aria-hidden="true" />
            {{ FLYER_SHARE_LIST_MEMBERS_LOAD_MORE_LABEL }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>
