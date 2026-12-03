/* eslint-disable import/first -- imports must follow vi.mock() */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { advanced } = vi.hoisted(() => ({ advanced: vi.fn() }))

vi.mock('@server/utils/recipient/advancedRecipientFilteringFeature', () => ({
  isAdvancedRecipientFilteringEnabledForConnection: advanced
}))

import {
  hasAudienceOwnerToPromote,
  promoteAudienceOwner,
  shouldPromoteAudienceOwner
} from './audienceOwnerMetadata'

const corrected = {
  audienceOwnerId: 'lo-1',
  audienceOwnerEmail: 'lo@example.com',
  audienceOwnerFirstName: 'Lo',
  audienceOwnerLastName: 'Officer',
  audienceOwnerPhone: '555-0100'
}

describe('hasAudienceOwnerToPromote', () => {
  it('is true only with a corrected owner and no broker of its own', () => {
    expect(hasAudienceOwnerToPromote(corrected)).toBe(true)
    expect(hasAudienceOwnerToPromote({ ...corrected, ownerEmail: '  ' })).toBe(true)
    expect(hasAudienceOwnerToPromote({ ...corrected, ownerEmail: 'broker@example.com' })).toBe(false)
    expect(hasAudienceOwnerToPromote({ ownerEmail: '' })).toBe(false)
    expect(hasAudienceOwnerToPromote({})).toBe(false)
    expect(hasAudienceOwnerToPromote(null)).toBe(false)
    expect(hasAudienceOwnerToPromote(undefined)).toBe(false)
  })
})

describe('promoteAudienceOwner', () => {
  it('fills the owner fields from the corrected owner and keeps everything else', () => {
    expect(promoteAudienceOwner({ status: 'lead', ...corrected })).toMatchObject({
      status: 'lead',
      ownerId: 'lo-1',
      ownerEmail: 'lo@example.com',
      ownerFirstName: 'Lo',
      ownerLastName: 'Officer',
      ownerPhone: '555-0100'
    })
  })

  it('never replaces a borrower’s own broker', () => {
    const input = { ...corrected, ownerEmail: 'broker@example.com', ownerId: 'broker-1' }
    const out = promoteAudienceOwner(input)
    expect(out).toBe(input)
    expect(out.ownerEmail).toBe('broker@example.com')
  })

  it('returns the same object when there is no corrected owner', () => {
    const input = { status: 'lead', ownerEmail: 'broker@example.com' }
    expect(promoteAudienceOwner(input)).toBe(input)
    const bare = { status: 'lead' }
    expect(promoteAudienceOwner(bare)).toBe(bare)
  })

  it('does not mutate the input', () => {
    const input = { ...corrected }
    promoteAudienceOwner(input)
    expect(input).not.toHaveProperty('ownerEmail')
  })
})

describe('shouldPromoteAudienceOwner', () => {
  beforeEach(() => advanced.mockReset())

  it('never reads the permission when no event carries a corrected owner', async () => {
    expect(
      await shouldPromoteAudienceOwner({ name: 't' }, [{ ownerEmail: 'a@x.com' }, {}, undefined])
    ).toBe(false)
    expect(advanced).not.toHaveBeenCalled()
  })

  it('is OFF for a tenant without Advanced Recipient Filtering, even with a corrected owner', async () => {
    advanced.mockResolvedValue(false)
    expect(await shouldPromoteAudienceOwner({ name: 't' }, [corrected])).toBe(false)
    expect(advanced).toHaveBeenCalledTimes(1)
  })

  it('is ON for a tenant with Advanced Recipient Filtering and a corrected owner', async () => {
    advanced.mockResolvedValue(true)
    expect(await shouldPromoteAudienceOwner({ name: 't' }, [{}, corrected])).toBe(true)
  })
})
