import {
  FLYER_AE_ALIGN_AXIS_X,
  FLYER_AE_ALIGN_AXIS_Y,
  FLYER_AE_ALIGN_EPSILON,
  FLYER_AE_ALIGN_PAGE_CENTER,
  FLYER_AE_ALIGN_PAGE_CENTER_LABEL,
  FLYER_AE_ALIGN_PAGE_MIDDLE_LABEL,
  type FlyerAeAlignAxis
} from '../constants/flyerAeAlignment'
import type { FlyerAePlacement } from '../types/flyerAePlacement'

/** Field box in page fractions, top-left origin. */
export type FlyerAeBox = { left: number; top: number; width: number; height: number }

export type FlyerAeAlignTarget = { box: FlyerAeBox; label: string }

/** One alignment line to draw: `at` on `axis`, spanning `from`–`to` on the other axis. */
export type FlyerAeGuide = {
  axis: FlyerAeAlignAxis
  at: number
  from: number
  to: number
  /** True when the line is the page center / middle (aligned to the PDF itself). */
  page: boolean
  labels: string[]
}

export type FlyerAeAlignResult = { dx: number; dy: number; guides: FlyerAeGuide[] }

/**
 * `target` is the field index (`-1` = page); each target contributes at most one guide.
 * `kind` is the anchor index (0 start, 1 center, 2 end) so like-for-like matches win.
 */
type Line = {
  at: number
  from: number
  to: number
  page: boolean
  label: string
  target: number
  kind: number
}

const PAGE_TARGET = -1
const CENTER_KIND = 1
/** Like-for-like anchors first (center↔center, start↔start…), then any anchor. */
const MATCH_PASSES = [true, false] as const

/** Box of a placement; text uses line-height 1, so its height is the font size. */
export function flyerAeBoxOf(
  placement: Pick<FlyerAePlacement, 'x' | 'y' | 'width' | 'fontSize'>,
  pageHeightPt: number
): FlyerAeBox {
  const height = pageHeightPt > 0 ? placement.fontSize / pageHeightPt : 0
  return { left: placement.x, top: placement.y, width: placement.width, height }
}

function xAnchors(box: FlyerAeBox): number[] {
  return [box.left, box.left + box.width / 2, box.left + box.width]
}

function yAnchors(box: FlyerAeBox): number[] {
  return [box.top, box.top + box.height / 2, box.top + box.height]
}

function linesFor(axis: FlyerAeAlignAxis, targets: ReadonlyArray<FlyerAeAlignTarget>): Line[] {
  const isX = axis === FLYER_AE_ALIGN_AXIS_X
  const pageLine: Line = {
    at: FLYER_AE_ALIGN_PAGE_CENTER,
    from: 0,
    to: 1,
    page: true,
    label: isX ? FLYER_AE_ALIGN_PAGE_CENTER_LABEL : FLYER_AE_ALIGN_PAGE_MIDDLE_LABEL,
    target: PAGE_TARGET,
    kind: CENTER_KIND
  }
  const fieldLines = targets.flatMap(({ box, label }, target) => {
    const anchors = isX ? xAnchors(box) : yAnchors(box)
    // Center first: same-size fields in a row / column report one line, not three.
    return [CENTER_KIND, 0, 2].map((kind) => ({
      at: anchors[kind]!,
      from: isX ? box.top : box.left,
      to: isX ? box.top + box.height : box.left + box.width,
      page: false,
      label,
      target,
      kind
    }))
  })
  return [pageLine, ...fieldLines]
}

/** Smallest shift that puts one of `anchors` on a line within `threshold`, else 0. */
function snapShift(anchors: number[], lines: Line[], threshold: number): number {
  let best = 0
  let bestDistance = threshold
  for (const anchor of anchors) {
    for (const line of lines) {
      const distance = Math.abs(line.at - anchor)
      if (distance <= bestDistance) {
        bestDistance = distance
        best = line.at - anchor
      }
    }
  }
  return best
}

function guidesOn(axis: FlyerAeAlignAxis, box: FlyerAeBox, lines: Line[]): FlyerAeGuide[] {
  const isX = axis === FLYER_AE_ALIGN_AXIS_X
  const anchors = isX ? xAnchors(box) : yAnchors(box)
  const boxFrom = isX ? box.top : box.left
  const boxTo = isX ? box.top + box.height : box.left + box.width
  const guides: FlyerAeGuide[] = []
  const matchedTargets = new Set<number>()

  for (const likeForLike of MATCH_PASSES) {
    for (const line of lines) {
      if (matchedTargets.has(line.target)) continue
      const candidates = likeForLike ? [anchors[line.kind]!] : anchors
      if (!candidates.some((anchor) => Math.abs(anchor - line.at) <= FLYER_AE_ALIGN_EPSILON)) continue
      matchedTargets.add(line.target)
      addGuide(guides, axis, line, boxFrom, boxTo)
    }
  }
  return guides
}

function addGuide(
  guides: FlyerAeGuide[],
  axis: FlyerAeAlignAxis,
  line: Line,
  boxFrom: number,
  boxTo: number
): void {
  const from = Math.min(line.from, boxFrom)
  const to = Math.max(line.to, boxTo)
  const same = guides.find((guide) => Math.abs(guide.at - line.at) <= FLYER_AE_ALIGN_EPSILON)
  if (!same) {
    guides.push({ axis, at: line.at, from, to, page: line.page, labels: [line.label] })
    return
  }
  same.from = Math.min(same.from, from)
  same.to = Math.max(same.to, to)
  same.page = same.page || line.page
  if (!same.labels.includes(line.label)) same.labels.push(line.label)
}

/**
 * Where `box` lines up with the page center / middle or with other fields' edges and centers.
 * Within `threshold` (page fractions per axis) it returns the snap shift; `guides` are the
 * lines the box sits on after that shift. Pass a zero threshold to only report alignment.
 */
export function alignFlyerAeBox(
  box: FlyerAeBox,
  targets: ReadonlyArray<FlyerAeAlignTarget>,
  threshold: { x: number; y: number }
): FlyerAeAlignResult {
  const xLines = linesFor(FLYER_AE_ALIGN_AXIS_X, targets)
  const yLines = linesFor(FLYER_AE_ALIGN_AXIS_Y, targets)
  const dx = snapShift(xAnchors(box), xLines, threshold.x)
  const dy = snapShift(yAnchors(box), yLines, threshold.y)
  const snapped = { ...box, left: box.left + dx, top: box.top + dy }
  return {
    dx,
    dy,
    guides: [
      ...guidesOn(FLYER_AE_ALIGN_AXIS_X, snapped, xLines),
      ...guidesOn(FLYER_AE_ALIGN_AXIS_Y, snapped, yLines)
    ]
  }
}
