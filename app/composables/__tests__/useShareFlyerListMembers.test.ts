import { ref } from 'vue'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FLYER_SHARE_LIST_MEMBERS_ERROR_MESSAGE,
  FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE
} from '../../../shared/constants/flyerShareCopy'

const fetchRecipientListById = vi.fn()
vi.stubGlobal('ref', ref)
vi.stubGlobal('useTenantMarketingApi', () => ({ fetchRecipientListById }))

let useShareFlyerListMembers: typeof import('../useShareFlyerListMembers').useShareFlyerListMembers

beforeAll(async () => {
  ;({ useShareFlyerListMembers } = await import('../useShareFlyerListMembers'))
})

function page(n: number, totalPages: number, emails: string[]) {
  return {
    members: {
      items: emails.map((email, i) => ({ id: `${n}-${i}`, name: '', email })),
      total: 3,
      page: n,
      pageSize: FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE,
      totalPages
    }
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('useShareFlyerListMembers', () => {
  beforeEach(() => {
    fetchRecipientListById.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  it('loads the first page on expand, appends on load more, and hides on collapse', async () => {
    fetchRecipientListById
      .mockResolvedValueOnce(page(1, 2, ['a@x.com', 'b@x.com']))
      .mockResolvedValueOnce(page(2, 2, ['c@x.com', '']))
    const members = useShareFlyerListMembers()

    members.toggleExpanded('L1')
    expect(members.isExpanded('L1')).toBe(true)
    await flush()
    expect(fetchRecipientListById).toHaveBeenCalledWith('L1', {
      page: 1,
      limit: FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE
    })
    expect(members.membersFor('L1').items.map((m) => m.email)).toEqual(['a@x.com', 'b@x.com'])

    members.loadMore('L1')
    await flush()
    expect(members.membersFor('L1').items.map((m) => m.email)).toEqual(['a@x.com', 'b@x.com', 'c@x.com'])

    members.loadMore('L1')
    expect(fetchRecipientListById).toHaveBeenCalledTimes(2)

    members.toggleExpanded('L1')
    expect(members.isExpanded('L1')).toBe(false)
    members.toggleExpanded('L1')
    expect(fetchRecipientListById).toHaveBeenCalledTimes(2)
  })

  it('shows an error and retries the first page', async () => {
    fetchRecipientListById
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(page(1, 1, ['a@x.com']))
    const members = useShareFlyerListMembers()

    members.toggleExpanded('L1')
    await flush()
    expect(members.membersFor('L1').error).toBe(FLYER_SHARE_LIST_MEMBERS_ERROR_MESSAGE)

    members.retry('L1')
    await flush()
    expect(members.membersFor('L1')).toMatchObject({ error: '', loaded: true })
    expect(fetchRecipientListById).toHaveBeenLastCalledWith('L1', {
      page: 1,
      limit: FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE
    })
  })
})
