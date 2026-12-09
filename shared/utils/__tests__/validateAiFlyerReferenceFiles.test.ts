import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_CREATE_REFERENCES_TOO_MANY_MESSAGE,
  AI_FLYER_CREATE_REFERENCE_INVALID_MESSAGE
} from '../../constants/aiFlyerCreateCopy'
import { validateAiFlyerReferenceFiles } from '../validateAiFlyerReferenceFiles'

describe('validateAiFlyerReferenceFiles', () => {
  it('accepts valid image references', () => {
    const result = validateAiFlyerReferenceFiles([
      { name: 'sample.png', type: 'image/png', size: 1024 }
    ])
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.files).toHaveLength(1)
  })

  it('rejects invalid mime or oversize', () => {
    expect(
      validateAiFlyerReferenceFiles([
        { name: 'x.txt', type: 'text/plain', size: 10 }
      ])
    ).toEqual({ ok: false, message: AI_FLYER_CREATE_REFERENCE_INVALID_MESSAGE })
    expect(
      validateAiFlyerReferenceFiles([
        { name: 'big.png', type: 'image/png', size: 5 * 1024 * 1024 }
      ])
    ).toEqual({ ok: false, message: AI_FLYER_CREATE_REFERENCE_INVALID_MESSAGE })
  })

  it('enforces max attachment count', () => {
    const files = Array.from({ length: 3 }, (_, i) => ({
      name: `a${i}.png`,
      type: 'image/png',
      size: 10
    }))
    expect(
      validateAiFlyerReferenceFiles(files, { existingCount: 3, maxFiles: 5 })
    ).toEqual({ ok: false, message: AI_FLYER_CREATE_REFERENCES_TOO_MANY_MESSAGE })
  })
})
