import { describe, expect, it } from 'vitest'
import { FLYER_AE_FONT_DEFAULT } from '../../constants/flyerAeFont'
import {
  flyerAeFontFaceWeight,
  flyerAeFontFileFor,
  isFlyerAeFontFile,
  normalizeFlyerAeFont,
  resolveFlyerAeFontFace
} from '../flyerAeFontFace'

describe('normalizeFlyerAeFont', () => {
  it('keeps TipTap labels', () => {
    expect(normalizeFlyerAeFont('Georgia')).toBe('Georgia')
  })

  it('maps legacy ids from the first font picker', () => {
    expect(normalizeFlyerAeFont('sans')).toBe('Helvetica')
    expect(normalizeFlyerAeFont('serif')).toBe('Times New Roman')
    expect(normalizeFlyerAeFont('mono')).toBe('Courier New')
  })

  it('falls back to the TipTap default for unknown values', () => {
    expect(normalizeFlyerAeFont('Wingdings')).toBe(FLYER_AE_FONT_DEFAULT)
    expect(normalizeFlyerAeFont(undefined)).toBe(FLYER_AE_FONT_DEFAULT)
  })
})

describe('flyerAeFontFileFor', () => {
  it('resolves the look-alike face and weight file', () => {
    expect(resolveFlyerAeFontFace('Calibri')).toBe('carlito')
    expect(flyerAeFontFileFor('Arial', false)).toBe('arimo-400.woff')
    expect(flyerAeFontFileFor('Arial', true)).toBe('arimo-700.woff')
  })

  it('uses the regular file when a face has no bold', () => {
    expect(flyerAeFontFaceWeight('anton', true)).toBe(400)
    expect(flyerAeFontFileFor('Impact', true)).toBe('anton-400.woff')
  })
})

describe('isFlyerAeFontFile', () => {
  it('only allows bundled file names', () => {
    expect(isFlyerAeFontFile('tinos-700.woff')).toBe(true)
    expect(isFlyerAeFontFile('anton-700.woff')).toBe(false)
    expect(isFlyerAeFontFile('../../nuxt.config.ts')).toBe(false)
    expect(isFlyerAeFontFile(undefined)).toBe(false)
  })
})
