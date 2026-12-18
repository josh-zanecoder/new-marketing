import {
  AI_FLYER_LOGO_POSITION_DEFAULT,
  AI_FLYER_LOGO_POSITION_PROMPT_LABEL,
  splitAiFlyerLogoPosition,
  type AiFlyerLogoPosition
} from '../constants/aiFlyerLogoPosition'

export type AiFlyerStampSize = { width: number; height: number }

export type AiFlyerStampRect = { x: number; y: number; width: number; height: number }

export type AiFlyerComplianceStampLayout = {
  canvas: AiFlyerStampSize
  logoPosition: AiFlyerLogoPosition
  logoPlate: AiFlyerStampRect
  logo: AiFlyerStampRect
  footerBand: AiFlyerStampRect
  footer: AiFlyerStampRect
}

/** Percent of the canvas the AI must leave empty for the stamped assets. */
export type AiFlyerComplianceReservedZones = {
  logoArea: {
    label: string
    leftPct: number
    rightPct: number
    topPct: number
    bottomPct: number
  }
  footerHeightPct: number
}

export const AI_FLYER_STAMP_LOGO_MAX_WIDTH_RATIO = 0.42
export const AI_FLYER_STAMP_LOGO_MAX_HEIGHT_RATIO = 0.11
export const AI_FLYER_STAMP_LOGO_MARGIN_RATIO = 0.035
export const AI_FLYER_STAMP_LOGO_PLATE_PAD_RATIO = 0.015
/** Extra empty margin (percent of the canvas) the AI must keep around the logo card. */
export const AI_FLYER_STAMP_LOGO_RESERVED_BUFFER_PCT = 4
export const AI_FLYER_STAMP_FOOTER_MAX_HEIGHT_RATIO = 0.22
export const AI_FLYER_STAMP_FOOTER_PAD_X_RATIO = 0.018
/** Fixed padding (px) above and below the footer inside its band. */
export const AI_FLYER_STAMP_FOOTER_PAD_TOP_PX = 16
export const AI_FLYER_STAMP_FOOTER_PAD_BOTTOM_PX = 16

/** Width of the footer row on a flyer `canvasWidth` wide (side padding excluded). */
export function aiFlyerComplianceFooterRowWidth(canvasWidth: number): number {
  return canvasWidth - Math.round(canvasWidth * AI_FLYER_STAMP_FOOTER_PAD_X_RATIO) * 2
}

function fitInside(source: AiFlyerStampSize, maxWidth: number, maxHeight: number) {
  const scale = Math.min(maxWidth / source.width, maxHeight / source.height)
  return {
    width: Math.max(1, Math.round(source.width * scale)),
    height: Math.max(1, Math.round(source.height * scale))
  }
}

function assertPositiveSize(size: AiFlyerStampSize, label: string) {
  if (
    !Number.isFinite(size.width) ||
    !Number.isFinite(size.height) ||
    size.width <= 0 ||
    size.height <= 0
  ) {
    throw new Error(`${label} size is invalid`)
  }
}

/**
 * Placement for the uploaded logo (card at `logoPosition`, default top-left)
 * and compliance footer row (full-width bottom band). Both keep their aspect ratio.
 */
export function buildAiFlyerComplianceStampLayout(input: {
  canvas: AiFlyerStampSize
  logo: AiFlyerStampSize
  footer: AiFlyerStampSize
  logoPosition?: AiFlyerLogoPosition | null
}): AiFlyerComplianceStampLayout {
  assertPositiveSize(input.canvas, 'Flyer')
  assertPositiveSize(input.logo, 'Logo')
  assertPositiveSize(input.footer, 'Footer')
  const { width: W, height: H } = input.canvas
  const logoPosition = input.logoPosition ?? AI_FLYER_LOGO_POSITION_DEFAULT

  const padTop = AI_FLYER_STAMP_FOOTER_PAD_TOP_PX
  const padBottom = AI_FLYER_STAMP_FOOTER_PAD_BOTTOM_PX
  const footerSize = fitInside(
    input.footer,
    aiFlyerComplianceFooterRowWidth(W),
    H * AI_FLYER_STAMP_FOOTER_MAX_HEIGHT_RATIO - padTop - padBottom
  )
  const bandHeight = footerSize.height + padTop + padBottom
  const footerBand: AiFlyerStampRect = {
    x: 0,
    y: H - bandHeight,
    width: W,
    height: bandHeight
  }
  const footer: AiFlyerStampRect = {
    x: Math.round((W - footerSize.width) / 2),
    y: footerBand.y + padTop,
    ...footerSize
  }

  const margin = Math.round(W * AI_FLYER_STAMP_LOGO_MARGIN_RATIO)
  const platePad = Math.round(W * AI_FLYER_STAMP_LOGO_PLATE_PAD_RATIO)
  const logoSize = fitInside(
    input.logo,
    W * AI_FLYER_STAMP_LOGO_MAX_WIDTH_RATIO,
    H * AI_FLYER_STAMP_LOGO_MAX_HEIGHT_RATIO
  )
  const plateWidth = logoSize.width + platePad * 2
  const plateHeight = logoSize.height + platePad * 2
  const { vertical, horizontal } = splitAiFlyerLogoPosition(logoPosition)
  const plateX =
    horizontal === 'left'
      ? margin
      : horizontal === 'right'
        ? W - margin - plateWidth
        : Math.round((W - plateWidth) / 2)
  const plateY =
    vertical === 'top'
      ? margin
      : vertical === 'bottom'
        ? footerBand.y - margin - plateHeight
        : Math.round((footerBand.y - plateHeight) / 2)
  const logoPlate: AiFlyerStampRect = { x: plateX, y: plateY, width: plateWidth, height: plateHeight }
  const logo: AiFlyerStampRect = {
    x: logoPlate.x + platePad,
    y: logoPlate.y + platePad,
    ...logoSize
  }

  return { canvas: { width: W, height: H }, logoPosition, logoPlate, logo, footerBand, footer }
}

export function aiFlyerComplianceReservedZones(
  layout: AiFlyerComplianceStampLayout
): AiFlyerComplianceReservedZones {
  const { width: W, height: H } = layout.canvas
  const plate = layout.logoPlate
  const buffer = AI_FLYER_STAMP_LOGO_RESERVED_BUFFER_PCT
  const startPct = (value: number, total: number) => Math.max(0, Math.floor((value / total) * 100) - buffer)
  const endPct = (value: number, total: number) => Math.min(100, Math.ceil((value / total) * 100) + buffer)
  return {
    logoArea: {
      label: AI_FLYER_LOGO_POSITION_PROMPT_LABEL[layout.logoPosition],
      leftPct: startPct(plate.x, W),
      rightPct: endPct(plate.x + plate.width, W),
      topPct: startPct(plate.y, H),
      bottomPct: endPct(plate.y + plate.height, H)
    },
    footerHeightPct: Math.min(100, Math.ceil((layout.footerBand.height / H) * 100))
  }
}
