import type { FlyerAeField } from '../constants/flyerAePlacement'
import type { FlyerAePlacement } from '../types/flyerAePlacement'
import { buildDefaultFlyerAePlacement } from './buildDefaultFlyerAePlacement'
import { normalizeFlyerAePlacements } from './normalizeFlyerAePlacements'

/** Drop point (fractions of the page) the field box should be centered on. */
export type FlyerAeDropCenter = {
  x: number
  y: number
  /** Box height as a fraction of the page height (font size / page height). */
  boxHeight: number
}

/**
 * Add a field to a page; if it is already placed, move it there and keep its style.
 * With a `center`, the box is centered on that point (drag-and-drop from the palette).
 */
export function placeFlyerAeField(
  placements: ReadonlyArray<FlyerAePlacement>,
  field: FlyerAeField,
  page: number,
  center?: FlyerAeDropCenter
): FlyerAePlacement[] {
  const existing = placements.find((placement) => placement.field === field)
  const base = existing
    ? { ...existing, page }
    : buildDefaultFlyerAePlacement(field, page)
  const next = center
    ? { ...base, x: center.x - base.width / 2, y: center.y - center.boxHeight / 2 }
    : base
  return normalizeFlyerAePlacements([
    ...placements.filter((placement) => placement.field !== field),
    next
  ])
}

export function removeFlyerAeField(
  placements: ReadonlyArray<FlyerAePlacement>,
  field: FlyerAeField
): FlyerAePlacement[] {
  return placements.filter((placement) => placement.field !== field)
}

/** Patch one placement; values are re-clamped to the allowed ranges. */
export function patchFlyerAePlacement(
  placements: ReadonlyArray<FlyerAePlacement>,
  field: FlyerAeField,
  patch: Partial<Omit<FlyerAePlacement, 'field'>>
): FlyerAePlacement[] {
  return normalizeFlyerAePlacements(
    placements.map((placement) =>
      placement.field === field ? { ...placement, ...patch } : placement
    )
  )
}
