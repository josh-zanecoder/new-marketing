import type { Ref } from 'vue'
import {
  FLYER_SHARE_MAX_LISTS,
  FLYER_SHARE_TOO_MANY_LISTS_MESSAGE
} from '~~/shared/constants/flyerShareCopy'

export type ShareRecipientListRow = { id: string; name: string; memberCount: number }

type RawRecipientList = { id: string; name: string; memberCount?: number }

/** Recipient-list picking for Share flyer (lists with at least one contact). */
export function useShareFlyerRecipientLists(searchQuery: Ref<string>) {
  const toast = useAppToast()
  const lists = ref<ShareRecipientListRow[]>([])
  const selectedListIds = ref<string[]>([])

  const filteredLists = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    if (!q) return lists.value
    return lists.value.filter((row) => row.name.toLowerCase().includes(q))
  })

  const selectedListCount = computed(() => selectedListIds.value.length)

  function setLists(raw: ReadonlyArray<RawRecipientList> | undefined) {
    lists.value = (raw ?? [])
      .map((row) => ({
        id: String(row.id),
        name: String(row.name || '').trim(),
        memberCount: Number(row.memberCount ?? 0)
      }))
      .filter((row) => row.memberCount > 0)
  }

  function toggleList(id: string) {
    const set = new Set(selectedListIds.value)
    if (set.has(id)) set.delete(id)
    else {
      if (set.size >= FLYER_SHARE_MAX_LISTS) {
        toast.error(FLYER_SHARE_TOO_MANY_LISTS_MESSAGE)
        return
      }
      set.add(id)
    }
    selectedListIds.value = [...set]
  }

  function isListSelected(id: string): boolean {
    return selectedListIds.value.includes(id)
  }

  function resetListSelection() {
    selectedListIds.value = []
  }

  return {
    lists,
    filteredLists,
    selectedListIds,
    selectedListCount,
    setLists,
    toggleList,
    isListSelected,
    resetListSelection
  }
}
