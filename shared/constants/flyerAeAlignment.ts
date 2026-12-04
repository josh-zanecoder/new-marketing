/** Screen distance (px) within which a dragged field snaps to an alignment line. */
export const FLYER_AE_ALIGN_SNAP_PX = 6

/** Page-fraction tolerance for "already aligned" (covers float noise after snapping). */
export const FLYER_AE_ALIGN_EPSILON = 0.001

/** Center of the page on either axis (fraction). */
export const FLYER_AE_ALIGN_PAGE_CENTER = 0.5

export const FLYER_AE_ALIGN_AXIS_X = 'x' as const
export const FLYER_AE_ALIGN_AXIS_Y = 'y' as const
export type FlyerAeAlignAxis = typeof FLYER_AE_ALIGN_AXIS_X | typeof FLYER_AE_ALIGN_AXIS_Y

/** Vertical line through the page center: the field is centered left-to-right on the PDF. */
export const FLYER_AE_ALIGN_PAGE_CENTER_LABEL = 'Page center' as const
/** Horizontal line through the page middle: the field is centered top-to-bottom on the PDF. */
export const FLYER_AE_ALIGN_PAGE_MIDDLE_LABEL = 'Page middle' as const

export function buildFlyerAeAlignedWithLabel(fieldLabel: string): string {
  return `Lined up with ${fieldLabel}`
}
