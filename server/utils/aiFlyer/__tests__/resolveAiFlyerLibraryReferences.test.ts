import { describe, expect, it, vi } from 'vitest'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import {
  parseAiFlyerLibraryReferenceIds,
  resolveAiFlyerLibraryReferences
} from '../resolveAiFlyerLibraryReferences'

vi.mock('@server/services/customMarketingImageUpload.service', () => ({
  downloadCustomMarketingObjectBuffer: vi.fn(async () => ({
    buffer: Buffer.from('png-bytes'),
    contentType: 'image/png'
  }))
}))

vi.mock('@server/utils/flyer/flyerApproval', () => ({
  flyerLibraryExcludePendingFilter: () => null
}))

const ID_A = '64b7f0c2a1b2c3d4e5f60001'
const ID_B = '64b7f0c2a1b2c3d4e5f60002'

function flyerModel(docs: Array<Record<string, unknown>>) {
  const find = vi.fn(() => ({ lean: async () => docs }))
  return { model: { find } as unknown as FlyerModel, find }
}

describe('parseAiFlyerLibraryReferenceIds', () => {
  it('dedupes valid ids and treats missing as empty', () => {
    expect(parseAiFlyerLibraryReferenceIds(undefined)).toEqual([])
    expect(parseAiFlyerLibraryReferenceIds([ID_A, ` ${ID_A} `, ID_B])).toEqual([ID_A, ID_B])
  })

  it('rejects malformed ids', () => {
    expect(() => parseAiFlyerLibraryReferenceIds(['nope'])).toThrow()
    expect(() => parseAiFlyerLibraryReferenceIds(ID_A)).toThrow()
  })
})

describe('resolveAiFlyerLibraryReferences', () => {
  it('loads tenant flyers in pick order as image references', async () => {
    const { model, find } = flyerModel([
      { _id: ID_B, name: 'Summer', objectPath: 't/b.jpg', contentType: 'image/jpeg' },
      { _id: ID_A, name: 'Spring Promo', objectPath: 't/a.png', contentType: 'image/png' }
    ])
    const out = await resolveAiFlyerLibraryReferences({ Flyer: model, ids: [ID_A, ID_B], auth: {} })
    expect(find.mock.calls[0]?.[0]).toMatchObject({ _id: { $in: [ID_A, ID_B] } })
    expect(out.fileNames).toEqual(['Spring Promo', 'Summer'])
    expect(out.images.map((i) => i.mime)).toEqual(['image/png', 'image/jpeg'])
  })

  it('404s when a picked flyer is missing or not visible', async () => {
    const { model } = flyerModel([])
    await expect(
      resolveAiFlyerLibraryReferences({ Flyer: model, ids: [ID_A], auth: {} })
    ).rejects.toMatchObject({ statusCode: 404 })
  })

  it('keeps a PDF flyer as a named reference without downloading it as an image', async () => {
    const { model } = flyerModel([
      { _id: ID_A, name: 'Sheet', objectPath: 't/a.pdf', contentType: 'application/pdf' }
    ])
    await expect(resolveAiFlyerLibraryReferences({ Flyer: model, ids: [ID_A], auth: {} })).resolves.toEqual({
      images: [],
      fileNames: ['Sheet']
    })
  })

  it('skips the query when nothing was picked', async () => {
    const { model, find } = flyerModel([])
    expect(await resolveAiFlyerLibraryReferences({ Flyer: model, ids: [], auth: {} })).toEqual({
      images: [],
      fileNames: []
    })
    expect(find).not.toHaveBeenCalled()
  })
})
