import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CUSTOM_MARKETING_FONT_FAMILIES } from '../../customMarketingEditorOptions'
import {
  FLYER_AE_FONT_ASSET_DIR,
  FLYER_AE_FONT_DEFAULT,
  FLYER_AE_FONT_FACE_BY_FONT,
  FLYER_AE_FONT_FACE_IDS,
  FLYER_AE_FONT_GROUP_LABELS,
  FLYER_AE_FONT_GROUPS,
  FLYER_AE_FONTS,
  FLYER_AE_LEGACY_FONTS
} from '../flyerAeFont'
import { FLYER_AE_FONT_FILES } from '../../utils/flyerAeFontFace'

const ASSET_DIR = fileURLToPath(
  new URL(`../../../server/assets/${FLYER_AE_FONT_ASSET_DIR}/`, import.meta.url)
)

describe('flyerAeFont constants', () => {
  it('offers exactly the Custom Marketing TipTap font list, same default', () => {
    expect([...FLYER_AE_FONTS]).toEqual(CUSTOM_MARKETING_FONT_FAMILIES.map((font) => font.label))
    expect(FLYER_AE_FONT_DEFAULT).toBe(CUSTOM_MARKETING_FONT_FAMILIES[0].label)
  })

  it('maps every TipTap font to a bundled face', () => {
    for (const font of FLYER_AE_FONTS) {
      expect(FLYER_AE_FONT_FACE_IDS).toContain(FLYER_AE_FONT_FACE_BY_FONT[font])
    }
  })

  it('uses metric-compatible faces for the common office fonts', () => {
    expect(FLYER_AE_FONT_FACE_BY_FONT.Arial).toBe('arimo')
    expect(FLYER_AE_FONT_FACE_BY_FONT.Helvetica).toBe('arimo')
    expect(FLYER_AE_FONT_FACE_BY_FONT['Times New Roman']).toBe('tinos')
    expect(FLYER_AE_FONT_FACE_BY_FONT.Calibri).toBe('carlito')
    expect(FLYER_AE_FONT_FACE_BY_FONT.Cambria).toBe('caladea')
  })

  it('ships every referenced font file in server/assets', () => {
    for (const file of FLYER_AE_FONT_FILES) {
      expect(existsSync(`${ASSET_DIR}${file}`), file).toBe(true)
    }
  })

  it('maps legacy font ids onto TipTap labels', () => {
    for (const font of Object.values(FLYER_AE_LEGACY_FONTS)) {
      expect(FLYER_AE_FONTS).toContain(font)
    }
  })

  it('labels every picker group', () => {
    for (const group of FLYER_AE_FONT_GROUPS) {
      expect(FLYER_AE_FONT_GROUP_LABELS[group]).toBeTruthy()
    }
  })
})
