import { ref } from 'vue'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { FlyerGroupItem } from '../../../shared/utils/groupFlyersByCategory'

vi.stubGlobal('ref', ref)

let useFlyerPrintPreview: typeof import('../useFlyerPrintPreview').useFlyerPrintPreview

beforeAll(async () => {
  ;({ useFlyerPrintPreview } = await import('../useFlyerPrintPreview'))
})

function flyer(overrides: Partial<FlyerGroupItem>): FlyerGroupItem {
  return {
    id: 'f1',
    name: 'Spring Promo.png',
    imageUrl: 'https://cdn.example.com/f1.png',
    contentType: 'image/png',
    ...overrides
  } as FlyerGroupItem
}

describe('useFlyerPrintPreview', () => {
  it('opens PNG flyers in the in-page PDF viewer via the print endpoint (no new tab)', () => {
    const preview = useFlyerPrintPreview()
    expect(preview.openPreview(flyer({}))).toBe(true)
    expect(preview.open.value).toBe(true)
    expect(preview.target.value).toMatchObject({
      url: '/api/v1/tenant/flyers/f1/print',
      fileName: 'Spring Promo.pdf'
    })
  })

  it('opens plain PDFs on the upload URL', () => {
    const preview = useFlyerPrintPreview()
    preview.openPreview(flyer({ name: 'Rates.pdf', contentType: 'application/pdf' }))
    expect(preview.target.value).toMatchObject({ url: '/api/v1/tenant/flyers/f1/file' })
  })

  it('leaves non-PDF-able images to the print tab', () => {
    const preview = useFlyerPrintPreview()
    expect(preview.openPreview(flyer({ contentType: 'image/gif' }))).toBe(false)
    expect(preview.open.value).toBe(false)
  })
})
