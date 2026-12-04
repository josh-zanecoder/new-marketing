import { describe, expect, it } from 'vitest'
import { FLYER_AE_FONT_FILES } from '../flyerAeFontFace'
import { buildFlyerAeFontFaceCss, flyerAeFontCssFamily } from '../flyerAeFontCss'

describe('flyerAeFontCssFamily', () => {
  it('puts the bundled face first, then the TipTap stack', () => {
    expect(flyerAeFontCssFamily('Georgia')).toBe(
      '"FlyerAe gelasio", Georgia, "Times New Roman", serif'
    )
  })

  it('normalizes legacy and unknown fonts', () => {
    expect(flyerAeFontCssFamily('mono')).toContain('"FlyerAe courier-prime"')
    expect(flyerAeFontCssFamily('nope')).toContain('"FlyerAe arimo"')
  })
})

describe('buildFlyerAeFontFaceCss', () => {
  it('declares one @font-face per bundled file, served from the public route', () => {
    const css = buildFlyerAeFontFaceCss()
    expect(css.match(/@font-face/g)).toHaveLength(FLYER_AE_FONT_FILES.size)
    for (const file of FLYER_AE_FONT_FILES) {
      expect(css).toContain(`url("/flyer-fonts/${file}")`)
    }
  })
})
