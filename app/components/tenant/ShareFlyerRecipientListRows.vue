<script setup lang="ts">
import { ChevronDown, ListChecks } from 'lucide-vue-next'
import {
  FLYER_SHARE_LIST_MEMBERS_HIDE_LABEL,
  FLYER_SHARE_LIST_MEMBERS_SHOW_LABEL,
  FLYER_SHARE_NO_LISTS_MATCH_MESSAGE,
  FLYER_SHARE_NO_LISTS_MESSAGE,
  flyerShareListMemberLabel
} from '~~/shared/constants/flyerShareCopy'
import type { ShareRecipientListRow } from '~/composables/useShareFlyerRecipientLists'

defineProps<{
  lists: ShareRecipientListRow[]
  searching: boolean
  disabled: boolean
  isSelected: (id: string) => boolean
}>()

const emit = defineEmits<{ toggle: [id: string] }>()

const members = useShareFlyerListMembers()
</script>

<template>
  <p v-if="!lists.length" class="py-10 text-center text-sm text-slate-500">
    {{ searching ? FLYER_SHARE_NO_LISTS_MATCH_MESSAGE : FLYER_SHARE_NO_LISTS_MESSAGE }}
  </p>
  <ul v-else class="space-y-1.5">
    <li v-for="row in lists" :key="row.id">
      <div
        class="flex items-center gap-1 rounded-xl border pr-1.5 transition"
        :class="
          isSelected(row.id)
            ? 'border-primary-300 bg-primary-50/70 ring-1 ring-primary-200/60'
            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
        "
      >
        <label class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-3 py-2.5">
          <input
            type="checkbox"
            class="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500/30"
            :checked="isSelected(row.id)"
            :disabled="disabled"
            @change="emit('toggle', row.id)"
          >
          <ListChecks class="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900" :title="row.name">
            {{ row.name }}
          </span>
          <span class="shrink-0 text-xs text-slate-500">{{ flyerShareListMemberLabel(row.memberCount) }}</span>
        </label>
        <button
          type="button"
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          :aria-expanded="members.isExpanded(row.id)"
          :aria-label="members.isExpanded(row.id) ? FLYER_SHARE_LIST_MEMBERS_HIDE_LABEL : FLYER_SHARE_LIST_MEMBERS_SHOW_LABEL"
          :title="members.isExpanded(row.id) ? FLYER_SHARE_LIST_MEMBERS_HIDE_LABEL : FLYER_SHARE_LIST_MEMBERS_SHOW_LABEL"
          @click="members.toggleExpanded(row.id)"
        >
          <ChevronDown
            class="h-4 w-4 transition-transform"
            :class="members.isExpanded(row.id) ? 'rotate-180' : ''"
            aria-hidden="true"
          />
        </button>
      </div>
      <TenantShareFlyerListMembers
        v-if="members.isExpanded(row.id)"
        :state="members.membersFor(row.id)"
        @load-more="members.loadMore(row.id)"
        @retry="members.retry(row.id)"
      />
    </li>
  </ul>
</template>
