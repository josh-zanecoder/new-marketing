export type PdfPageBox = { x: number; y: number; width: number; height: number }

export type PdfPageRotation = 0 | 90 | 180 | 270

export type PdfPoint = { x: number; y: number }

/** Normalize any `/Rotate` value to 0 / 90 / 180 / 270. */
export function normalizePdfRotation(angle: number): PdfPageRotation {
  const mod = ((Math.round(angle / 90) * 90) % 360 + 360) % 360
  return mod as PdfPageRotation
}

/** Size of the page as a viewer shows it (rotation applied). */
export function visualPageSize(
  box: PdfPageBox,
  rotation: PdfPageRotation
): { width: number; height: number } {
  return rotation === 90 || rotation === 270
    ? { width: box.height, height: box.width }
    : { width: box.width, height: box.height }
}

/**
 * Map a point on the visual page (points, top-left origin) to PDF user space
 * (bottom-left origin, unrotated). The text rotation to apply is `rotation`.
 */
export function mapVisualPointToPdfPoint(
  visual: PdfPoint,
  box: PdfPageBox,
  rotation: PdfPageRotation
): PdfPoint {
  let local: PdfPoint
  switch (rotation) {
    case 90:
      local = { x: visual.y, y: visual.x }
      break
    case 180:
      local = { x: box.width - visual.x, y: visual.y }
      break
    case 270:
      local = { x: box.width - visual.y, y: box.height - visual.x }
      break
    default:
      local = { x: visual.x, y: box.height - visual.y }
  }
  return { x: box.x + local.x, y: box.y + local.y }
}
