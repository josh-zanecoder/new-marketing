import { splitAiFlyerLogoPosition } from '../constants/aiFlyerLogoPosition'
import type { AiFlyerComplianceStampLayout, AiFlyerStampRect } from './aiFlyerComplianceStampLayout'
import type { AiFlyerRgb } from './aiFlyerStampBlend'

type RgbaPixels = { width: number; height: number; data: Uint8Array }

/** RGB distance from the flyer background that counts as AI text / artwork. */
export const AI_FLYER_LOGO_CONTENT_DISTANCE = 60
/** The logo may shrink to this share of its size to sit above the AI content. */
export const AI_FLYER_LOGO_MIN_SHRINK = 0.6
/** When the artwork must move, the logo shrinks to this share first. */
export const AI_FLYER_LOGO_SHRINK_WITH_ART_SCALE = 0.8
/** The AI artwork is never scaled below this. */
export const AI_FLYER_ART_MIN_SCALE = 0.75

export type AiFlyerLogoClearance = {
  layout: AiFlyerComplianceStampLayout
  /** Artwork scale about (W/2, footer top); 1 = artwork untouched. */
  artScale: number
  /** First row (original image) with AI content under the logo; null when clear. */
  contentTop: number | null
}

/** First row in `rect` (x-range, from rect.y down to `maxY`) that holds non-background pixels. */
function firstContentRow(
  canvas: RgbaPixels,
  rect: AiFlyerStampRect,
  maxY: number,
  background: AiFlyerRgb
): number | null {
  const x0 = Math.max(0, Math.round(rect.x))
  const x1 = Math.min(canvas.width, Math.round(rect.x + rect.width))
  const minHits = Math.max(3, Math.round((x1 - x0) * 0.01))
  for (let y = Math.max(0, Math.round(rect.y)); y < Math.min(canvas.height, maxY); y += 1) {
    let hits = 0
    for (let x = x0; x < x1; x += 1) {
      const i = (y * canvas.width + x) * 4
      if (canvas.data[i + 3]! < 16) continue
      const d = Math.hypot(
        canvas.data[i]! - background[0],
        canvas.data[i + 1]! - background[1],
        canvas.data[i + 2]! - background[2]
      )
      if (d > AI_FLYER_LOGO_CONTENT_DISTANCE && ++hits >= minHits) return y
    }
  }
  return null
}

function resizeLogo(layout: AiFlyerComplianceStampLayout, scale: number): AiFlyerComplianceStampLayout {
  if (scale >= 1) return layout
  const plate = layout.logoPlate
  const pad = layout.logo.x - plate.x
  const logoWidth = Math.max(1, Math.round(layout.logo.width * scale))
  const logoHeight = Math.max(1, Math.round(layout.logo.height * scale))
  const plateWidth = logoWidth + pad * 2
  const { horizontal } = splitAiFlyerLogoPosition(layout.logoPosition)
  const plateX =
    horizontal === 'left'
      ? plate.x
      : horizontal === 'right'
        ? plate.x + plate.width - plateWidth
        : Math.round(plate.x + (plate.width - plateWidth) / 2)
  return {
    ...layout,
    logoPlate: { x: plateX, y: plate.y, width: plateWidth, height: logoHeight + pad * 2 },
    logo: { x: plateX + pad, y: plate.y + pad, width: logoWidth, height: logoHeight }
  }
}

/**
 * Keep the stamped logo off the AI's text/artwork (the AI does not always leave
 * the logo area empty). For a top logo: if content sits under the logo card,
 * shrink the logo to fit above it; if there is not enough room, also scale the
 * artwork down toward the footer so the content moves below the logo.
 */
export function fitAiFlyerLogoClearOfContent(
  layout: AiFlyerComplianceStampLayout,
  canvas: RgbaPixels,
  background: AiFlyerRgb
): AiFlyerLogoClearance {
  const unchanged = { layout, artScale: 1, contentTop: null }
  if (splitAiFlyerLogoPosition(layout.logoPosition).vertical !== 'top') return unchanged

  const plate = layout.logoPlate
  const pad = layout.logo.x - plate.x
  const gap = Math.max(pad, Math.round(layout.canvas.height * 0.012))
  const scanBottom = Math.min(layout.footerBand.y, plate.y + plate.height + gap)
  const contentTop = firstContentRow(canvas, plate, scanBottom, background)
  if (contentTop === null) return unchanged

  const roomForLogo = contentTop - gap - plate.y - pad * 2
  const logoScale = roomForLogo / layout.logo.height
  if (logoScale >= AI_FLYER_LOGO_MIN_SHRINK) {
    return { layout: resizeLogo(layout, logoScale), artScale: 1, contentTop }
  }

  const shrunk = resizeLogo(layout, AI_FLYER_LOGO_SHRINK_WITH_ART_SCALE)
  const anchorY = layout.footerBand.y
  const neededTop = shrunk.logoPlate.y + shrunk.logoPlate.height + gap
  const artScale = Math.max(AI_FLYER_ART_MIN_SCALE, (anchorY - neededTop) / (anchorY - contentTop))
  if (artScale >= 1) return { layout: shrunk, artScale: 1, contentTop }
  // At the minimum art scale, shrink the logo further so it still clears the moved content.
  const movedTop = anchorY - (anchorY - contentTop) * artScale
  const fitScale = (movedTop - gap - plate.y - pad * 2) / layout.logo.height
  const finalLayout =
    fitScale < AI_FLYER_LOGO_SHRINK_WITH_ART_SCALE ? resizeLogo(layout, Math.max(0.35, fitScale)) : shrunk
  return { layout: finalLayout, artScale, contentTop }
}
