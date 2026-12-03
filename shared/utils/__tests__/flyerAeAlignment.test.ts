import { describe, expect, it } from 'vitest'
import { alignFlyerAeBox, flyerAeBoxOf, type FlyerAeBox } from '../flyerAeAlignment'
import {
  FLYER_AE_ALIGN_PAGE_CENTER_LABEL,
  FLYER_AE_ALIGN_PAGE_MIDDLE_LABEL
} from '../../constants/flyerAeAlignment'

const SNAP = { x: 0.01, y: 0.01 }
const NONE = { x: 0, y: 0 }
const box = (left: number, top: number, width = 0.2, height = 0.02): FlyerAeBox => ({
  left,
  top,
  width,
  height
})

describe('flyerAeBoxOf', () => {
  it('uses the font size as the box height (line-height 1)', () => {
    expect(flyerAeBoxOf({ x: 0.1, y: 0.2, width: 0.4, fontSize: 14 }, 700)).toEqual({
      left: 0.1,
      top: 0.2,
      width: 0.4,
      height: 0.02
    })
  })
})

describe('alignFlyerAeBox', () => {
  it('snaps a nearly centered field to the page center and labels it', () => {
    const result = alignFlyerAeBox(box(0.395, 0.1), [], SNAP)
    expect(result.dx).toBeCloseTo(0.005)
    expect(result.dy).toBe(0)
    expect(result.guides).toEqual([
      { axis: 'x', at: 0.5, from: 0, to: 1, page: true, labels: [FLYER_AE_ALIGN_PAGE_CENTER_LABEL] }
    ])
  })

  it('reports the page middle on the vertical axis', () => {
    const result = alignFlyerAeBox(box(0.05, 0.49), [], NONE)
    expect(result.guides.map((guide) => [guide.axis, guide.labels])).toEqual([
      ['y', [FLYER_AE_ALIGN_PAGE_MIDDLE_LABEL]]
    ])
  })

  it('snaps left edges together and spans the guide across both fields', () => {
    const other = { box: box(0.3, 0.5, 0.15), label: 'Email' }
    const result = alignFlyerAeBox(box(0.305, 0.2, 0.3), [other], SNAP)
    expect(result.dx).toBeCloseTo(-0.005)
    const guide = result.guides.find((entry) => entry.axis === 'x')
    expect(guide).toMatchObject({ at: 0.3, page: false, labels: ['Email'] })
    expect(guide?.from).toBeCloseTo(0.2)
    expect(guide?.to).toBeCloseTo(0.52)
  })

  it('shows one line (the middle) for same-size fields in a row', () => {
    const other = { box: box(0.6, 0.3), label: 'Contact number' }
    const result = alignFlyerAeBox(box(0.05, 0.304), [other], SNAP)
    expect(result.dy).toBeCloseTo(-0.004)
    expect(result.guides).toEqual([
      expect.objectContaining({ axis: 'y', at: 0.31, page: false, labels: ['Contact number'] })
    ])
  })

  it('lines up tops when the fields differ in size', () => {
    const other = { box: box(0.6, 0.3, 0.2, 0.04), label: 'Email' }
    const result = alignFlyerAeBox(box(0.05, 0.3), [other], NONE)
    expect(result.guides).toEqual([expect.objectContaining({ axis: 'y', at: 0.3, labels: ['Email'] })])
  })

  it('merges a page and field line at the same spot into one guide', () => {
    const other = { box: box(0.4, 0.7), label: 'AE name' }
    const result = alignFlyerAeBox(box(0.4, 0.1), [other], NONE)
    const center = result.guides.find((guide) => guide.axis === 'x' && guide.at === 0.5)
    expect(center).toMatchObject({ page: true, labels: [FLYER_AE_ALIGN_PAGE_CENTER_LABEL, 'AE name'] })
  })

  it('does not move or report anything outside the threshold', () => {
    expect(alignFlyerAeBox(box(0.1, 0.1), [{ box: box(0.5, 0.6), label: 'Email' }], SNAP)).toEqual({
      dx: 0,
      dy: 0,
      guides: []
    })
  })
})
