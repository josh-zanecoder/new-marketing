import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadFlyerAeVersion } from '../loadFlyerAeVersion'
import { buildFlyerAeSaveUpdate } from '../buildFlyerAeVersionUpdate'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { buildDefaultFlyerAePlacement } from '~~/shared/utils/buildDefaultFlyerAePlacement'
import { defaultFlyerAeSource } from '~~/shared/utils/flyerAeSource'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'

const FLYER_ID = '507f1f77bcf86cd799439011'
const author = { savedByName: 'Jane Doe', savedByEmail: 'jane@acme.com' }
const name = buildDefaultFlyerAePlacement('name', 0)
const phone = buildDefaultFlyerAePlacement('phone', 0)
const dana: FlyerAeSource = {
  source: 'ae',
  aeEmail: 'dana@acme.com',
  values: { name: 'Dana Lee', phone: '(555) 010-1234', email: 'dana@acme.com', nmls: '' }
}

const first = buildFlyerAeSaveUpdate({}, [name], dana, author)
const saved = buildFlyerAeSaveUpdate(first, [name, phone], defaultFlyerAeSource(), author)

describe('loadFlyerAeVersion', () => {
  const findOne = vi.fn()
  const Flyer = { findOne } as unknown as FlyerModel

  beforeEach(() => {
    findOne.mockReset()
    findOne.mockReturnValue({ lean: async () => ({ _id: FLYER_ID, ...saved }) })
  })

  it('returns the layout and whose info of a saved version', async () => {
    const detail = await loadFlyerAeVersion(Flyer, FLYER_ID, 1)
    expect(detail.revision).toBe(1)
    expect(detail.aePlacements).toEqual([name])
    expect(detail.aeSource).toEqual(dana)
  })

  it('returns the version in use when no revision is asked for', async () => {
    const detail = await loadFlyerAeVersion(Flyer, FLYER_ID, undefined)
    expect(detail.revision).toBe(2)
    expect(detail.aePlacements).toEqual([name, phone])
  })

  it('returns an empty layout for the Original', async () => {
    const detail = await loadFlyerAeVersion(Flyer, FLYER_ID, 0)
    expect(detail).toEqual({ revision: 0, aePlacements: [], aeSource: defaultFlyerAeSource() })
  })

  it('404s for a version that no longer exists', async () => {
    await expect(loadFlyerAeVersion(Flyer, FLYER_ID, 9)).rejects.toMatchObject({ statusCode: 404 })
  })
})
