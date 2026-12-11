import { describe, expect, it } from 'vitest'
import { isAiFlyerLibraryReferenceMime } from '../isAiFlyerLibraryReferenceMime'

describe('isAiFlyerLibraryReferenceMime', () => {
  it('accepts every format supported by Marketing Flyers', () => {
    expect(isAiFlyerLibraryReferenceMime('image/png')).toBe(true)
    expect(isAiFlyerLibraryReferenceMime('IMAGE/JPEG')).toBe(true)
    expect(isAiFlyerLibraryReferenceMime('image/webp')).toBe(true)
    expect(isAiFlyerLibraryReferenceMime('image/gif')).toBe(true)
    expect(isAiFlyerLibraryReferenceMime('application/pdf')).toBe(true)
    expect(isAiFlyerLibraryReferenceMime(undefined)).toBe(false)
  })
})
