import {
  buildFlyerAeAlignedWithLabel,
  FLYER_AE_ALIGN_SNAP_PX
} from '~~/shared/constants/flyerAeAlignment'
import { FLYER_AE_FIELD_LABELS, type FlyerAeField } from '~~/shared/constants/flyerAePlacement'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import {
  alignFlyerAeBox,
  flyerAeBoxOf,
  type FlyerAeAlignTarget,
  type FlyerAeGuide
} from '~~/shared/utils/flyerAeAlignment'
import type { FlyerAePagePoint, FlyerAePageRect } from '~~/shared/utils/resolveFlyerAePagePoint'
import type { FlyerPdfPageSnapshot } from '~/utils/renderFlyerPdfPages'

const NO_THRESHOLD = { x: 0, y: 0 }

/**
 * Smart guides for the AE editor: snaps a dragged field to the page center / middle and to
 * other fields' edges, and lists the alignment lines for the selected field per page.
 */
export function useFlyerAeAlignment(options: {
  pages: () => ReadonlyArray<FlyerPdfPageSnapshot>
  placementsForPage: (index: number) => FlyerAePlacement[]
  selectedField: () => FlyerAeField | null
  getPageRects: () => FlyerAePageRect[]
}) {
  const { contactCopy } = useFlyerContactCopy()

  function findPlacement(field: FlyerAeField): FlyerAePlacement | undefined {
    return options
      .pages()
      .flatMap((_, index) => options.placementsForPage(index))
      .find((placement) => placement.field === field)
  }

  function targetsOn(page: number, except: FlyerAeField, pageHeightPt: number): FlyerAeAlignTarget[] {
    return options
      .placementsForPage(page)
      .filter((placement) => placement.field !== except)
      .map((placement) => ({
        box: flyerAeBoxOf(placement, pageHeightPt),
        label: buildFlyerAeAlignedWithLabel(contactCopy(FLYER_AE_FIELD_LABELS[placement.field]))
      }))
  }

  /** Nudge a move target onto the nearest alignment line within a few screen pixels. */
  function snapMove(field: FlyerAeField, point: FlyerAePagePoint): FlyerAePagePoint {
    const placement = findPlacement(field)
    const pageHeightPt = options.pages()[point.page]?.heightPt ?? 0
    const rect = options.getPageRects().find((pageRect) => pageRect.index === point.page)
    if (!placement || !rect || rect.width <= 0 || rect.height <= 0) return point

    const box = flyerAeBoxOf({ ...placement, x: point.x, y: point.y }, pageHeightPt)
    const { dx, dy } = alignFlyerAeBox(box, targetsOn(point.page, field, pageHeightPt), {
      x: FLYER_AE_ALIGN_SNAP_PX / rect.width,
      y: FLYER_AE_ALIGN_SNAP_PX / rect.height
    })
    return { page: point.page, x: point.x + dx, y: point.y + dy }
  }

  /** Lines the selected field currently sits on, if it is on `page`. */
  function guidesForPage(page: number): FlyerAeGuide[] {
    const field = options.selectedField()
    const placement = field ? findPlacement(field) : undefined
    if (!field || !placement || placement.page !== page) return []
    const pageHeightPt = options.pages()[page]?.heightPt ?? 0
    return alignFlyerAeBox(
      flyerAeBoxOf(placement, pageHeightPt),
      targetsOn(page, field, pageHeightPt),
      NO_THRESHOLD
    ).guides
  }

  return { snapMove, guidesForPage }
}
