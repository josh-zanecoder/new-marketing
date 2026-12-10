import { describe, expect, it } from 'vitest'
import { renameFlyerFileForMime } from '../renameFlyerFileForMime'

describe('renameFlyerFileForMime', () => {
  it('swaps the extension for the served type', () => {
    expect(renameFlyerFileForMime('spring.promo.png', 'application/pdf')).toBe('spring.promo.pdf')
  })

  it('adds an extension when the name has none', () => {
    expect(renameFlyerFileForMime('flyer', 'application/pdf')).toBe('flyer.pdf')
  })
})
