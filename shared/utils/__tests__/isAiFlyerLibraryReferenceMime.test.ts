import { describe, expect, it } from 'vitest'
import { isAiFlyerLibraryReferenceMime } from '../isAiFlyerLibraryReferenceMime'

describe('isAiFlyerLibraryReferenceMime', () => {
  it('accepts PNG, JPEG and WebP only', () => {
    expect(isAiFlyerLibraryReferenceMime('image/png')).toBe(true)
    expect(isAiFlyerLibraryReferenceMime('IMAGE/JPEG')).toBe(true)
    expect(isAiFlyerLibraryReferenceMime('image/webp')).toBe(true)
    expect(isAiFlyerLibraryReferenceMime('image/gif')).toBe(false)
    expect(isAiFlyerLibraryReferenceMime('application/pdf')).toBe(false)
    expect(isAiFlyerLibraryReferenceMime(undefined)).toBe(false)
  })
})
