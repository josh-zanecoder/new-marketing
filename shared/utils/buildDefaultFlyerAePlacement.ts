import {
  FLYER_AE_ALIGN_LEFT,
  FLYER_AE_COLOR_DEFAULT,
  FLYER_AE_DEFAULT_X,
  FLYER_AE_DEFAULT_Y_START,
  FLYER_AE_DEFAULT_Y_STEP,
  FLYER_AE_FIELDS,
  FLYER_AE_FONT_SIZE_DEFAULT,
  FLYER_AE_WIDTH_DEFAULT,
  type FlyerAeField
} from '../constants/flyerAePlacement'
import { FLYER_AE_FONT_DEFAULT } from '../constants/flyerAeFont'
import type { FlyerAePlacement } from '../types/flyerAePlacement'

/** Starting placement for a field when the editor adds it to a page. */
export function buildDefaultFlyerAePlacement(
  field: FlyerAeField,
  page: number
): FlyerAePlacement {
  const index = Math.max(0, FLYER_AE_FIELDS.indexOf(field))
  return {
    field,
    page,
    x: FLYER_AE_DEFAULT_X,
    y: FLYER_AE_DEFAULT_Y_START + index * FLYER_AE_DEFAULT_Y_STEP,
    width: FLYER_AE_WIDTH_DEFAULT,
    fontSize: FLYER_AE_FONT_SIZE_DEFAULT,
    color: FLYER_AE_COLOR_DEFAULT,
    align: FLYER_AE_ALIGN_LEFT,
    bold: false,
    font: FLYER_AE_FONT_DEFAULT
  }
}
