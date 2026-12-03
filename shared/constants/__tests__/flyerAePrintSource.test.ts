import { describe, expect, it } from 'vitest'
import {
  FLYER_AE_PRINT_SOURCE_DESCRIPTIONS,
  FLYER_AE_PRINT_SOURCE_LABELS
} from '../flyerAePrintCopy'
import {
  FLYER_AE_PRINT_SOURCE_DEFAULT,
  FLYER_AE_PRINT_SOURCE_SELF,
  FLYER_AE_PRINT_SOURCES
} from '../flyerAePrintSource'

describe('flyerAePrintSource constants', () => {
  it('defaults to the signed-in user', () => {
    expect(FLYER_AE_PRINT_SOURCE_DEFAULT).toBe(FLYER_AE_PRINT_SOURCE_SELF)
  })

  it('has plain-language copy for every source', () => {
    expect(FLYER_AE_PRINT_SOURCES).toEqual(['self', 'ae', 'manual'])
    for (const source of FLYER_AE_PRINT_SOURCES) {
      expect(FLYER_AE_PRINT_SOURCE_LABELS[source]).toBeTruthy()
      expect(FLYER_AE_PRINT_SOURCE_DESCRIPTIONS[source]).toBeTruthy()
    }
  })
})
