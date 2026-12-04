import { describe, expect, it } from 'vitest'
import { resolveFlyerAePagePoint } from '../resolveFlyerAePagePoint'

const pages = [
  { index: 0, left: 100, top: 0, width: 600, height: 800 },
  { index: 1, left: 100, top: 816, width: 600, height: 800 }
]

describe('resolveFlyerAePagePoint', () => {
  it('maps the pointer minus grab offset to page fractions', () => {
    expect(resolveFlyerAePagePoint({ x: 410, y: 410 }, { x: 10, y: 10 }, pages)).toEqual({
      page: 0,
      x: 0.5,
      y: 0.5
    })
  })

  it('switches page when dragged onto the next page', () => {
    const point = resolveFlyerAePagePoint({ x: 100, y: 1216 }, { x: 0, y: 0 }, pages)
    expect(point).toEqual({ page: 1, x: 0, y: 0.5 })
  })

  it('snaps to the nearest page in the gap between pages', () => {
    expect(resolveFlyerAePagePoint({ x: 100, y: 812 }, { x: 0, y: 0 }, pages)?.page).toBe(1)
    expect(resolveFlyerAePagePoint({ x: 100, y: 803 }, { x: 0, y: 0 }, pages)?.page).toBe(0)
  })

  it('returns null without measurable pages', () => {
    expect(resolveFlyerAePagePoint({ x: 0, y: 0 }, { x: 0, y: 0 }, [])).toBeNull()
    expect(
      resolveFlyerAePagePoint({ x: 0, y: 0 }, { x: 0, y: 0 }, [
        { index: 0, left: 0, top: 0, width: 0, height: 0 }
      ])
    ).toBeNull()
  })
})
