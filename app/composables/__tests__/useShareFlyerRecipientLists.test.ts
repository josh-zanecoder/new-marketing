import { computed, ref } from 'vue'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FLYER_SHARE_MAX_LISTS,
  FLYER_SHARE_TOO_MANY_LISTS_MESSAGE
} from '../../../shared/constants/flyerShareCopy'

const toastError = vi.fn()
vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('useAppToast', () => ({ error: toastError }))

let useShareFlyerRecipientLists: typeof import('../useShareFlyerRecipientLists').useShareFlyerRecipientLists

beforeAll(async () => {
  ;({ useShareFlyerRecipientLists } = await import('../useShareFlyerRecipientLists'))
})

beforeEach(() => toastError.mockReset())

describe('useShareFlyerRecipientLists', () => {
  it('keeps only lists with members and filters by the shared search', () => {
    const search = ref('')
    const lists = useShareFlyerRecipientLists(search)
    lists.setLists([
      { id: 'a', name: 'Realtors', memberCount: 12 },
      { id: 'b', name: 'Empty', memberCount: 0 },
      { id: 'c', name: 'Past borrowers', memberCount: 3 }
    ])
    expect(lists.filteredLists.value.map((row) => row.id)).toEqual(['a', 'c'])

    search.value = 'past'
    expect(lists.filteredLists.value.map((row) => row.id)).toEqual(['c'])
  })

  it('toggles selection and enforces the list cap', () => {
    const lists = useShareFlyerRecipientLists(ref(''))
    for (let i = 0; i < FLYER_SHARE_MAX_LISTS; i += 1) lists.toggleList(`l${i}`)
    expect(lists.selectedListCount.value).toBe(FLYER_SHARE_MAX_LISTS)

    lists.toggleList('one-too-many')
    expect(lists.isListSelected('one-too-many')).toBe(false)
    expect(toastError).toHaveBeenCalledWith(FLYER_SHARE_TOO_MANY_LISTS_MESSAGE)

    lists.toggleList('l0')
    expect(lists.isListSelected('l0')).toBe(false)

    lists.resetListSelection()
    expect(lists.selectedListCount.value).toBe(0)
  })
})
