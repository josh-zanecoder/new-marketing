import { describe, expect, it } from 'vitest'
import { FLYER_AE_FONT_DEFAULT } from '../../constants/flyerAeFont'
import { buildDefaultFlyerAePlacement } from '../buildDefaultFlyerAePlacement'
import { flyerAeBoxStyle, flyerAeFontSizeCqw } from '../flyerAeEditorStyle'
import { flyerAeFontCssFamily } from '../flyerAeFontCss'

describe('flyerAeEditorStyle', () => {
  it('scales font size to the page width', () => {
    expect(flyerAeFontSizeCqw(12, 600)).toBe('2.0000cqw')
  })

  it('builds percent-based box styles', () => {
    const style = flyerAeBoxStyle(
      { ...buildDefaultFlyerAePlacement('name', 0), x: 0.25, y: 0.5, width: 0.5, bold: true },
      600
    )
    expect(style.left).toBe('25%')
    expect(style.top).toBe('50%')
    expect(style.width).toBe('50%')
    expect(style.fontWeight).toBe('700')
    expect(style.fontFamily).toBe(flyerAeFontCssFamily(FLYER_AE_FONT_DEFAULT))
  })

  it('previews the chosen font with the bundled face the PDF embeds', () => {
    const style = flyerAeBoxStyle(
      { ...buildDefaultFlyerAePlacement('name', 0), font: 'Courier New' },
      600
    )
    expect(style.fontFamily).toBe(flyerAeFontCssFamily('Courier New'))
    expect(style.fontFamily.startsWith('"FlyerAe courier-prime"')).toBe(true)
    expect(style.fontSynthesis).toBe('none')
  })
})
