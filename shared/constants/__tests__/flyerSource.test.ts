import { describe, expect, it } from 'vitest'
import {
  FLYER_SOURCE_AI,
  FLYER_SOURCE_UPLOAD,
  parseFlyerSource
} from '../flyerSource'

describe('flyerSource', () => {
  it('parses ai vs upload (default)', () => {
    expect(parseFlyerSource('ai')).toBe(FLYER_SOURCE_AI)
    expect(parseFlyerSource('upload')).toBe(FLYER_SOURCE_UPLOAD)
    expect(parseFlyerSource(undefined)).toBe(FLYER_SOURCE_UPLOAD)
  })
})
