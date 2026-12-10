import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_LIBRARY_REFERENCE_BODY_KEY,
  aiFlyerLibraryReferenceSelectedLabel
} from '../aiFlyerLibraryReference'

describe('aiFlyerLibraryReference', () => {
  it('uses a stable request body key', () => {
    expect(AI_FLYER_LIBRARY_REFERENCE_BODY_KEY).toBe('referenceFlyerIds')
  })

  it('labels selection and remaining slots', () => {
    expect(aiFlyerLibraryReferenceSelectedLabel(2, 3)).toBe('2 selected · 3 slots left')
    expect(aiFlyerLibraryReferenceSelectedLabel(4, 1)).toBe('4 selected · 1 slot left')
  })
})
