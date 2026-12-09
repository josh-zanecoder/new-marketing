import { describe, expect, it } from 'vitest'
import {
  mapVisualPointToPdfPoint,
  normalizePdfRotation,
  visualPageSize
} from '../flyerPdfPageCoordinates'

const box = { x: 0, y: 0, width: 600, height: 800 }

describe('flyerPdfPageCoordinates', () => {
  it('normalizes rotation values', () => {
    expect(normalizePdfRotation(0)).toBe(0)
    expect(normalizePdfRotation(90)).toBe(90)
    expect(normalizePdfRotation(-90)).toBe(270)
    expect(normalizePdfRotation(450)).toBe(90)
  })

  it('swaps width/height for sideways pages', () => {
    expect(visualPageSize(box, 0)).toEqual({ width: 600, height: 800 })
    expect(visualPageSize(box, 90)).toEqual({ width: 800, height: 600 })
    expect(visualPageSize(box, 270)).toEqual({ width: 800, height: 600 })
  })

  it('flips y for an upright page', () => {
    expect(mapVisualPointToPdfPoint({ x: 100, y: 50 }, box, 0)).toEqual({ x: 100, y: 750 })
  })

  it('maps the visual top-left corner for each rotation', () => {
    expect(mapVisualPointToPdfPoint({ x: 0, y: 0 }, box, 90)).toEqual({ x: 0, y: 0 })
    expect(mapVisualPointToPdfPoint({ x: 0, y: 0 }, box, 180)).toEqual({ x: 600, y: 0 })
    expect(mapVisualPointToPdfPoint({ x: 0, y: 0 }, box, 270)).toEqual({ x: 600, y: 800 })
  })

  it('applies the crop box origin offset', () => {
    expect(
      mapVisualPointToPdfPoint({ x: 10, y: 10 }, { x: 20, y: 30, width: 600, height: 800 }, 0)
    ).toEqual({ x: 30, y: 820 })
  })
})
