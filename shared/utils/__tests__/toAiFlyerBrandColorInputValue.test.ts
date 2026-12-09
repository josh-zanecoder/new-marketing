import { describe, expect, it } from 'vitest'
import { toAiFlyerBrandColorInputValue } from '../toAiFlyerBrandColorInputValue'

describe('toAiFlyerBrandColorInputValue', () => {
  it('lowercases full hex for the native color input', () => {
    expect(toAiFlyerBrandColorInputValue('#BE1E2D')).toBe('#be1e2d')
    expect(toAiFlyerBrandColorInputValue('  #FBB040 ')).toBe('#fbb040')
  })

  it('expands short hex', () => {
    expect(toAiFlyerBrandColorInputValue('#F0a')).toBe('#ff00aa')
  })

  it('falls back to black for empty or partial text', () => {
    expect(toAiFlyerBrandColorInputValue('')).toBe('#000000')
    expect(toAiFlyerBrandColorInputValue('#BE1')).toBe('#bbee11')
    expect(toAiFlyerBrandColorInputValue('#BE1E')).toBe('#000000')
    expect(toAiFlyerBrandColorInputValue('red')).toBe('#000000')
  })
})
