import {
  FLYER_SHARE_LIST_MEMBERS_ERROR_MESSAGE,
  FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE
} from '~~/shared/constants/flyerShareCopy'

export type ShareListMemberRow = { id: string; name: string; email: string }

export type ShareListMembersState = {
  items: ShareListMemberRow[]
  total: number
  page: number
  totalPages: number
  loading: boolean
  loaded: boolean
  error: string
}

function emptyState(): ShareListMembersState {
  return { items: [], total: 0, page: 0, totalPages: 0, loading: false, loaded: false, error: '' }
}

/** Expand a recipient list in the Share modal to preview its recipients' emails (paged). */
export function useShareFlyerListMembers() {
  const marketingApi = useTenantMarketingApi()
  const expandedIds = ref<string[]>([])
  const byListId = ref<Record<string, ShareListMembersState>>({})

  function membersFor(listId: string): ShareListMembersState {
    return byListId.value[listId] ?? emptyState()
  }

  function isExpanded(listId: string): boolean {
    return expandedIds.value.includes(listId)
  }

  async function loadPage(listId: string, page: number) {
    const current = membersFor(listId)
    if (current.loading) return
    byListId.value = { ...byListId.value, [listId]: { ...current, loading: true, error: '' } }
    try {
      const res = await marketingApi.fetchRecipientListById(listId, {
        page,
        limit: FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE
      })
      const rows = res.members.items
        .map((m) => ({ id: String(m.id), name: String(m.name || '').trim(), email: String(m.email || '').trim() }))
        .filter((m) => m.email)
      const items = page === 1 ? rows : [...current.items, ...rows]
      byListId.value = {
        ...byListId.value,
        [listId]: {
          items,
          total: res.members.total,
          page: res.members.page,
          totalPages: res.members.totalPages,
          loading: false,
          loaded: true,
          error: ''
        }
      }
    } catch (error: unknown) {
      console.error('[flyerShareListMembers] load failed', {
        listId,
        error: error instanceof Error ? error.message : String(error)
      })
      byListId.value = {
        ...byListId.value,
        [listId]: { ...membersFor(listId), loading: false, error: FLYER_SHARE_LIST_MEMBERS_ERROR_MESSAGE }
      }
    }
  }

  function toggleExpanded(listId: string) {
    if (isExpanded(listId)) {
      expandedIds.value = expandedIds.value.filter((id) => id !== listId)
      return
    }
    expandedIds.value = [...expandedIds.value, listId]
    if (!membersFor(listId).loaded) void loadPage(listId, 1)
  }

  function loadMore(listId: string) {
    const state = membersFor(listId)
    if (state.page < state.totalPages) void loadPage(listId, state.page + 1)
  }

  function retry(listId: string) {
    const state = membersFor(listId)
    void loadPage(listId, state.loaded ? state.page + 1 : 1)
  }

  return { membersFor, isExpanded, toggleExpanded, loadMore, retry }
}
