import type { FlyerAeFont } from '../constants/flyerAeFont'
import type { FlyerAeAlign, FlyerAeField } from '../constants/flyerAePlacement'

/**
 * One AE field stamped onto a flyer PDF.
 * `x`, `y`, `width` are fractions (0–1) of the visual page (top-left origin),
 * so the same placement works at any render scale. `page` is zero-based.
 */
export type FlyerAePlacement = {
  field: FlyerAeField
  page: number
  x: number
  y: number
  width: number
  /** PDF points. */
  fontSize: number
  /** `#rrggbb`. */
  color: string
  align: FlyerAeAlign
  bold: boolean
  font: FlyerAeFont
}

export type FlyerAeValues = Record<FlyerAeField, string>
