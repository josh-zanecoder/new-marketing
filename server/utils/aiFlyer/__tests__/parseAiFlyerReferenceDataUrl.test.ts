import { describe, expect, it } from 'vitest'
import { AI_FLYER_CREATE_REFERENCE_MAX_BYTES } from '~~/shared/constants/aiFlyerCreateSecurity'
import { parseAiFlyerReferenceDataUrl } from '../parseAiFlyerReferenceDataUrl'

describe('parseAiFlyerReferenceDataUrl', () => {
  it('accepts a small PNG data URL', () => {
    const base64 = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64')
    const parsed = parseAiFlyerReferenceDataUrl(`data:image/png;base64,${base64}`)
    expect(parsed).toMatchObject({ mime: 'image/png', isImage: true })
    expect(parsed?.byteLength).toBeGreaterThan(0)
  })

  it('rejects disallowed mime and oversized payloads', () => {
    expect(parseAiFlyerReferenceDataUrl('data:text/plain;base64,YQ==')).toBeNull()
    const huge = 'A'.repeat(Math.ceil((AI_FLYER_CREATE_REFERENCE_MAX_BYTES * 4) / 3) + 8)
    expect(parseAiFlyerReferenceDataUrl(`data:image/png;base64,${huge}`)).toBeNull()
  })
})
