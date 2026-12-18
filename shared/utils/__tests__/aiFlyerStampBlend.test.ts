import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_STAMP_FOOTER_MAX_GAP_RATIO,
  compactAiFlyerFooterPixels
} from '../aiFlyerStampBlend'

type Rgba = [number, number, number, number]

const WHITE: Rgba = [255, 255, 255, 255]
const INK: Rgba = [35, 31, 31, 255]
const RED: Rgba = [190, 30, 45, 255]

function image(width: number, height: number, paint: (x: number, y: number) => Rgba) {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.set(paint(x, y), (y * width + x) * 4)
  }
  return { width, height, data }
}

function at(img: { width: number; data: Uint8Array }, x: number, y: number): Rgba {
  const i = (y * img.width + x) * 4
  return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!, img.data[i + 3]!]
}

describe('compactAiFlyerFooterPixels', () => {
  // 400×40 white strip: margins, ink block x 20–59, wide gap, red block x 300–379, rows 10–29.
  const footer = image(400, 40, (x, y) => {
    if (y < 10 || y >= 30) return WHITE
    if (x >= 20 && x < 60) return INK
    if (x >= 300 && x < 380) return RED
    return WHITE
  })

  it('trims margins and shrinks wide empty gaps without touching content', () => {
    const compact = compactAiFlyerFooterPixels(footer)!
    const maxGap = Math.round(20 * AI_FLYER_STAMP_FOOTER_MAX_GAP_RATIO)

    expect(compact.height).toBe(20)
    expect(compact.width).toBe(40 + maxGap + 80)

    for (let y = 0; y < 20; y += 1) {
      for (let x = 0; x < 40; x += 1) expect(at(compact, x, y)).toEqual(INK)
      for (let x = 0; x < 80; x += 1) expect(at(compact, 40 + maxGap + x, y)).toEqual(RED)
    }
  })

  it('leaves busy-background footers alone', () => {
    const busy = image(100, 20, (x) => (x % 2 ? RED : INK))
    expect(compactAiFlyerFooterPixels(busy)).toBeNull()
  })
})
