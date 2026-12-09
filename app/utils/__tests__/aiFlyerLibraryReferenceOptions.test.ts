import { describe, expect, it } from 'vitest'
import {
  aiFlyerLibraryReferenceOptions,
  filterAiFlyerLibraryReferences
} from '../aiFlyerLibraryReferenceOptions'

const flyers = [
  { id: 'a', name: 'Spring Promo', imageUrl: 'https://x/a.png', contentType: 'image/png', categoryName: 'DSCR' },
  { id: 'b', name: 'Rate sheet', imageUrl: 'https://x/b.pdf', contentType: 'application/pdf' },
  { id: 'c', name: 'Summer', imageUrl: 'https://x/c.jpg', contentType: 'image/jpeg', categoryName: null },
  { id: 'd', name: 'Animated', imageUrl: 'https://x/d.gif', contentType: 'image/gif' }
]

describe('aiFlyerLibraryReferenceOptions', () => {
  it('keeps PNG/JPEG/WebP flyers and drops the revised flyer', () => {
    expect(aiFlyerLibraryReferenceOptions(flyers).map((o) => o.id)).toEqual(['a', 'c'])
    expect(aiFlyerLibraryReferenceOptions(flyers, 'a').map((o) => o.id)).toEqual(['c'])
  })

  it('searches by name or category', () => {
    const options = aiFlyerLibraryReferenceOptions(flyers)
    expect(filterAiFlyerLibraryReferences(options, 'dscr').map((o) => o.id)).toEqual(['a'])
    expect(filterAiFlyerLibraryReferences(options, ' SUM ').map((o) => o.id)).toEqual(['c'])
    expect(filterAiFlyerLibraryReferences(options, '')).toHaveLength(2)
  })
})
