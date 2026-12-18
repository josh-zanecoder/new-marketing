import { Resvg } from '@resvg/resvg-js'
import { AI_FLYER_FOOTER_FONT_FAMILY } from '~~/shared/constants/aiFlyerFooterFontMetrics'
import type { AiFlyerLogoPosition } from '~~/shared/constants/aiFlyerLogoPosition'
import {
  aiFlyerComplianceFooterRowSvg,
  aiFlyerFooterTextColor,
  layoutAiFlyerComplianceFooterRow,
  type AiFlyerFooterRowLayout
} from '~~/shared/utils/aiFlyerComplianceFooterRow'
import {
  aiFlyerComplianceFooterRowWidth,
  buildAiFlyerComplianceStampLayout,
  type AiFlyerComplianceStampLayout,
  type AiFlyerStampRect,
  type AiFlyerStampSize
} from '~~/shared/utils/aiFlyerComplianceStampLayout'
import { fitAiFlyerLogoClearOfContent } from '~~/shared/utils/aiFlyerLogoClearance'
import {
  aiFlyerRgbToHex,
  detectAiFlyerAssetBackground,
  knockOutAiFlyerAssetBackground,
  planAiFlyerStampBlend,
  sampleAiFlyerSurroundColor,
  type AiFlyerStampBlendPlan
} from '~~/shared/utils/aiFlyerStampBlend'
import type { AiFlyerGeneratedImage, AiFlyerReferenceImage } from './aiFlyerGenerateTypes'
import { decodeAiFlyerRasterToRgba, encodeAiFlyerRgbaPngBase64 } from './aiFlyerRasterPixels'
import { readAiFlyerRasterSize } from './readAiFlyerRasterSize'

/** Width of the flyer ring sampled around each zone to pick the blend color. */
const SURROUND_RING_PX = 14

export type AiFlyerComplianceStampAsset = {
  base64: string
  mime: string
  width: number
  height: number
}

export type AiFlyerComplianceStampAssets = {
  logo: AiFlyerComplianceStampAsset
  footer: {
    image: AiFlyerComplianceStampAsset | null
    label: string
    nmls: string
  }
  /** TTF paths for footer text (no system fonts are loaded). */
  fontFiles: string[]
}

export type AiFlyerComplianceStampBlend = {
  logo: AiFlyerStampBlendPlan
  /** Band color behind the footer row. */
  footerFill: string
  footerTextColor: string
  footerImage: AiFlyerStampBlendPlan | null
}

/** Read sizes for the resolved logo/footer image; null when a format can't be stamped. */
export function prepareAiFlyerComplianceStampAssets(input: {
  logo: AiFlyerReferenceImage
  footer: { image: AiFlyerReferenceImage | null; label: string; nmls: string }
  fontFiles: string[]
}): AiFlyerComplianceStampAssets | null {
  const toAsset = (ref: AiFlyerReferenceImage): AiFlyerComplianceStampAsset | null => {
    const size = readAiFlyerRasterSize(Buffer.from(ref.base64, 'base64'))
    if (!size || size.width <= 0 || size.height <= 0) return null
    return { base64: ref.base64, mime: size.mime, width: size.width, height: size.height }
  }
  const logo = toAsset(input.logo)
  const image = input.footer.image ? toAsset(input.footer.image) : null
  if (!logo || (input.footer.image && !image)) return null
  return {
    logo,
    footer: { image, label: input.footer.label, nmls: input.footer.nmls },
    fontFiles: input.fontFiles
  }
}

/** Footer row for a flyer of `canvasWidth`; its size drives the stamp layout. */
export function layoutAiFlyerComplianceStampFooterRow(
  assets: AiFlyerComplianceStampAssets,
  canvasWidth: number
): AiFlyerFooterRowLayout {
  return layoutAiFlyerComplianceFooterRow({
    canvasWidth,
    width: aiFlyerComplianceFooterRowWidth(canvasWidth),
    image: assets.footer.image,
    label: assets.footer.label,
    nmls: assets.footer.nmls
  })
}

function buildLayout(
  canvas: AiFlyerStampSize,
  assets: AiFlyerComplianceStampAssets,
  logoPosition: AiFlyerLogoPosition | null | undefined
) {
  const row = layoutAiFlyerComplianceStampFooterRow(assets, canvas.width)
  const layout = buildAiFlyerComplianceStampLayout({
    canvas,
    logo: assets.logo,
    footer: { width: row.width, height: row.height },
    logoPosition
  })
  return { row, layout }
}

function imageTag(rect: AiFlyerStampRect, mime: string, base64: string): string {
  return `<image x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" preserveAspectRatio="none" href="data:${mime};base64,${base64}"/>`
}

/** Render the asset at its stamped size and drop its background when the plan says so. */
function blendAsset(
  asset: AiFlyerComplianceStampAsset,
  size: AiFlyerStampSize,
  surround: Parameters<typeof planAiFlyerStampBlend>[0]
): { plan: AiFlyerStampBlendPlan; mime: string; base64: string } {
  const pixels = decodeAiFlyerRasterToRgba({
    ...asset,
    width: Math.max(1, Math.round(size.width)),
    height: Math.max(1, Math.round(size.height))
  })
  const plan = planAiFlyerStampBlend(surround, detectAiFlyerAssetBackground(pixels))
  if (!plan.knockOut) return { plan, mime: asset.mime, base64: asset.base64 }
  knockOutAiFlyerAssetBackground(pixels, plan.knockOut)
  return { plan, mime: 'image/png', base64: encodeAiFlyerRgbaPngBase64(pixels) }
}

/** Stamp-resolution footer image: 2× its row size for crisp edges after blending. */
function footerImageRenderSize(row: AiFlyerFooterRowLayout, scale: number): AiFlyerStampSize {
  return { width: row.image!.width * scale * 2, height: row.image!.height * scale * 2 }
}

/**
 * Paint over the logo stamped at `logoPosition` with the surrounding flyer
 * color, so a revise that moves the logo does not keep the old copy.
 */
export function coverAiFlyerStampedLogo(
  image: { base64: string; mime: string },
  assets: AiFlyerComplianceStampAssets,
  logoPosition: AiFlyerLogoPosition
): { base64: string; mime: 'image/png' } {
  const base = readAiFlyerRasterSize(Buffer.from(image.base64, 'base64'))
  if (!base) throw new Error(`Flyer format ${image.mime} cannot be prepared for revise`)
  const { layout } = buildLayout({ width: base.width, height: base.height }, assets, logoPosition)
  const { width: W, height: H } = layout.canvas
  const canvas = decodeAiFlyerRasterToRgba({ base64: image.base64, mime: base.mime, width: W, height: H })
  const plate = layout.logoPlate
  const pad = layout.logo.x - plate.x
  const cover = {
    x: plate.x - pad,
    y: plate.y - pad,
    width: plate.width + pad * 2,
    height: plate.height + pad * 2
  }
  const fill = aiFlyerRgbToHex(sampleAiFlyerSurroundColor(canvas, cover, SURROUND_RING_PX))
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<defs><filter id="coverSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${Math.max(2, pad / 2)}"/></filter></defs>`,
    imageTag({ x: 0, y: 0, width: W, height: H }, base.mime, image.base64),
    `<rect x="${cover.x}" y="${cover.y}" width="${cover.width}" height="${cover.height}" fill="${fill}" filter="url(#coverSoft)"/>`,
    `<rect x="${plate.x}" y="${plate.y}" width="${plate.width}" height="${plate.height}" fill="${fill}"/>`,
    '</svg>'
  ].join('')
  const png = new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng()
  return { base64: Buffer.from(png).toString('base64'), mime: 'image/png' }
}

/**
 * Composite the exact uploaded logo (at `logoPosition`, default top-left) and the
 * compliance footer row (image left, label middle, NMLS right) over the AI image,
 * blended into the surrounding flyer color. Output is always PNG at the generated size.
 */
export function stampAiFlyerComplianceAssets(
  generated: AiFlyerGeneratedImage,
  assets: AiFlyerComplianceStampAssets,
  options: { logoPosition?: AiFlyerLogoPosition | null } = {}
): {
  image: AiFlyerGeneratedImage
  layout: AiFlyerComplianceStampLayout
  row: AiFlyerFooterRowLayout
  /** < 1 when the artwork was scaled down to clear AI content from under the logo. */
  artScale: number
  blend: AiFlyerComplianceStampBlend
} {
  const base = readAiFlyerRasterSize(Buffer.from(generated.base64, 'base64'))
  if (!base) {
    throw new Error(`Generated flyer format ${generated.mime} cannot be stamped`)
  }

  const built = buildLayout({ width: base.width, height: base.height }, assets, options.logoPosition)
  const { row } = built
  const { width: W, height: H } = built.layout.canvas
  const canvas = decodeAiFlyerRasterToRgba({
    base64: generated.base64,
    mime: base.mime,
    width: W,
    height: H
  })

  const logoSurround = sampleAiFlyerSurroundColor(canvas, built.layout.logoPlate, SURROUND_RING_PX)
  const clearance = fitAiFlyerLogoClearOfContent(built.layout, canvas, logoSurround)
  const layout = clearance.layout
  const logo = blendAsset(assets.logo, layout.logo, logoSurround)
  const logoFill = aiFlyerRgbToHex(logo.plan.fill)

  const band = layout.footerBand
  const bandColor = sampleAiFlyerSurroundColor(canvas, band, SURROUND_RING_PX, true)
  const footerFill = aiFlyerRgbToHex(bandColor)
  const footerTextColor = aiFlyerFooterTextColor(bandColor)
  const rowScale = layout.footer.width / row.width
  const footerImage =
    assets.footer.image && row.image
      ? blendAsset(assets.footer.image, footerImageRenderSize(row, rowScale), bandColor)
      : null
  const footerImageFill = footerImage ? aiFlyerRgbToHex(footerImage.plan.fill) : null
  const rowSvg = aiFlyerComplianceFooterRowSvg(row, {
    textColor: footerTextColor,
    fontFamily: AI_FLYER_FOOTER_FONT_FAMILY,
    imageHref: footerImage ? `data:${footerImage.mime};base64,${footerImage.base64}` : null,
    imageCard: footerImageFill && footerImageFill !== footerFill ? footerImageFill : null
  })

  const plate = layout.logoPlate
  const platePad = layout.logo.x - plate.x
  const plateRadius = Math.round(plate.height * 0.12)
  const feather = Math.max(8, Math.round((layout.footer.y - band.y) / 2))
  const footer = layout.footer
  const s = clearance.artScale
  const artwork =
    s < 1
      ? [
          `<rect width="${W}" height="${H}" fill="${aiFlyerRgbToHex(logoSurround)}"/>`,
          imageTag(
            { x: (W - W * s) / 2, y: band.y - band.y * s, width: W * s, height: H * s },
            base.mime,
            generated.base64
          )
        ].join('')
      : imageTag({ x: 0, y: 0, width: W, height: H }, base.mime, generated.base64)

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    '<defs>',
    `<filter id="plateSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${Math.max(2, platePad / 2)}"/></filter>`,
    `<linearGradient id="footerFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${footerFill}" stop-opacity="0"/><stop offset="1" stop-color="${footerFill}" stop-opacity="1"/></linearGradient>`,
    '</defs>',
    artwork,
    `<rect x="${plate.x}" y="${plate.y}" width="${plate.width}" height="${plate.height}" rx="${plateRadius}" fill="${logoFill}" filter="url(#plateSoft)"/>`,
    `<rect x="${plate.x + platePad / 2}" y="${plate.y + platePad / 2}" width="${plate.width - platePad}" height="${plate.height - platePad}" rx="${plateRadius}" fill="${logoFill}"/>`,
    imageTag(layout.logo, logo.mime, logo.base64),
    `<rect x="0" y="${band.y - feather}" width="${W}" height="${feather}" fill="url(#footerFade)"/>`,
    `<rect x="0" y="${band.y}" width="${W}" height="${band.height}" fill="${footerFill}"/>`,
    `<svg x="${footer.x}" y="${footer.y}" width="${footer.width}" height="${footer.height}" viewBox="0 0 ${row.width} ${row.height}" overflow="visible">${rowSvg}</svg>`,
    '</svg>'
  ].join('')

  const png = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: {
      fontFiles: assets.fontFiles,
      loadSystemFonts: false,
      defaultFontFamily: AI_FLYER_FOOTER_FONT_FAMILY
    }
  })
    .render()
    .asPng()
  return {
    image: { ...generated, mime: 'image/png', base64: Buffer.from(png).toString('base64') },
    layout,
    row,
    artScale: clearance.artScale,
    blend: {
      logo: logo.plan,
      footerFill,
      footerTextColor,
      footerImage: footerImage?.plan ?? null
    }
  }
}
