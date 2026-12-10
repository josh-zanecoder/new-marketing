export type FlyerAePageRect = {
  index: number
  left: number
  top: number
  width: number
  height: number
}

export type FlyerAePagePoint = {
  page: number
  /** Fractions (0–1) of that page, top-left origin. Callers clamp. */
  x: number
  y: number
}

function verticalDistance(rect: FlyerAePageRect, y: number): number {
  if (y < rect.top) return rect.top - y
  if (y > rect.top + rect.height) return y - (rect.top + rect.height)
  return 0
}

/**
 * Which page a dragged field is over, and where its top-left lands on that page.
 * `pointer` is the cursor (client px); `grabOffset` is where inside the box it was grabbed.
 * Pointers between / beyond pages snap to the nearest page vertically.
 */
export function resolveFlyerAePagePoint(
  pointer: { x: number; y: number },
  grabOffset: { x: number; y: number },
  pages: ReadonlyArray<FlyerAePageRect>
): FlyerAePagePoint | null {
  const usable = pages.filter((rect) => rect.width > 0 && rect.height > 0)
  if (!usable.length) return null

  let target = usable[0]!
  let best = verticalDistance(target, pointer.y)
  for (const rect of usable) {
    const distance = verticalDistance(rect, pointer.y)
    if (distance < best) {
      best = distance
      target = rect
    }
  }

  return {
    page: target.index,
    x: (pointer.x - grabOffset.x - target.left) / target.width,
    y: (pointer.y - grabOffset.y - target.top) / target.height
  }
}
