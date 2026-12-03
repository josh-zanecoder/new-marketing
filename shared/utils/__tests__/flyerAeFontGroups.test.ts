import { describe, expect, it } from 'vitest'
import { FLYER_AE_FONTS } from '../../constants/flyerAeFont'
import { flyerAeFontGroupForStack, groupFlyerAeFonts } from '../flyerAeFontGroups'

describe('flyerAeFontGroupForStack', () => {
  it('reads the generic family at the end of the CSS stack', () => {
    expect(flyerAeFontGroupForStack('Arial, Helvetica, sans-serif')).toBe('sans')
    expect(flyerAeFontGroupForStack('Georgia, serif')).toBe('serif')
    expect(flyerAeFontGroupForStack('"Courier New", monospace')).toBe('mono')
    expect(flyerAeFontGroupForStack('Papyrus, fantasy')).toBe('display')
    expect(flyerAeFontGroupForStack('"Brush Script MT", cursive')).toBe('display')
  })
})

describe('groupFlyerAeFonts', () => {
  it('lists every TipTap font exactly once', () => {
    const listed = groupFlyerAeFonts().flatMap((entry) => entry.fonts)
    expect(listed.sort()).toEqual([...FLYER_AE_FONTS].sort())
  })

  it('starts with sans serif so the default (Arial) is at the top', () => {
    const [first] = groupFlyerAeFonts()
    expect(first?.group).toBe('sans')
    expect(first?.fonts[0]).toBe('Arial')
  })
})
