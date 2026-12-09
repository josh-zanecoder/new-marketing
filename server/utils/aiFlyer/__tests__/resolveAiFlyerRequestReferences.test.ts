import { describe, expect, it, vi } from 'vitest'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { resolveAiFlyerRequestReferences } from '../resolveAiFlyerRequestReferences'

vi.mock('../resolveAiFlyerLibraryReferences', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../resolveAiFlyerLibraryReferences')>()
  return {
    ...actual,
    resolveAiFlyerLibraryReferences: vi.fn(async ({ ids }: { ids: string[] }) => ({
      images: ids.map((id) => ({ dataUrl: '', fileName: id, mime: 'image/png', base64: '' })),
      fileNames: ids
    }))
  }
})

const PNG = 'data:image/png;base64,iVBORw0KGgo='
const ID = '64b7f0c2a1b2c3d4e5f60001'
const Flyer = {} as FlyerModel

describe('resolveAiFlyerRequestReferences', () => {
  it('merges library picks before uploads', async () => {
    const out = await resolveAiFlyerRequestReferences({
      body: { references: [{ dataUrl: PNG, fileName: 'up.png' }], referenceFlyerIds: [ID] },
      Flyer,
      auth: {}
    })
    expect(out.fileNames).toEqual([ID, 'up.png'])
    expect(out.images).toHaveLength(2)
  })

  it('caps uploads + library picks together at 5', async () => {
    const references = Array.from({ length: 5 }, () => ({ dataUrl: PNG, fileName: 'x.png' }))
    await expect(
      resolveAiFlyerRequestReferences({ body: { references, referenceFlyerIds: [ID] }, Flyer, auth: {} })
    ).rejects.toMatchObject({ statusCode: 400 })
  })
})
