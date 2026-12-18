import { Resvg } from '@resvg/resvg-js'
import type { AiFlyerLogoPosition } from '~~/shared/constants/aiFlyerLogoPosition'
import {
  buildAiFlyerComplianceStampLayout,
  type AiFlyerComplianceStampLayout,
  type AiFlyerStampRect
} from '~~/shared/utils/aiFlyerComplianceStampLayout'
import {
  aiFlyerRgbToHex,
  compactAiFlyerFooterPixels,
  detectAiFlyerAssetBackground,
  knockOutAiFlyerAssetBackground,
  planAiFlyerStampBlend,
  sampleAiFlyerSurroundColor,
  type AiFlyerStampBlendPlan
} from '~~/shared/utils/aiFlyerStampBlend'
import type { AiFlyerGeneratedImage, AiFlyerReferenceImage } from './aiFlyerGenerateTypes'
import {
  decodeAiFlyerRasterToRgba,
  encodeAiFlyerRgbaPngBase64,
  type AiFlyerRgbaImage
} from './aiFlyerRasterPixels'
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
  footer: AiFlyerComplianceStampAsset
}

export type AiFlyerComplianceStampBlend = {
  logo: AiFlyerStampBlendPlan
  footer: AiFlyerStampBlendPlan
}

/** Read sizes for the resolved logo/footer refs; null when either format can't be stamped. */
export function prepareAiFlyerComplianceStampAssets(input: {
  logo: AiFlyerReferenceImage
  footer: AiFlyerReferenceImage
}): AiFlyerComplianceStampAssets | null {
  const toAsset = (ref: AiFlyerReferenceImage): AiFlyerComplianceStampAsset | null => {
    const size = readAiFlyerRasterSize(Buffer.from(ref.base64, 'base64'))
    if (!size || size.width <= 0 || size.height <= 0) return null
    return { base64: ref.base64, mime: size.mime, width: size.width, height: size.height }
  }
  const logo = toAsset(input.logo)
  const footer = toAsset(input.footer)
  return logo && footer ? { logo, footer: compactFooterAsset(footer) } : null
}

/** Cap decode width; the stamped footer is never wider than the flyer. */
const FOOTER_COMPACT_MAX_WIDTH_PX = 2400

/** Trim empty margins and wide empty gaps so the footer renders larger. */
function compactFooterAsset(footer: AiFlyerComplianceStampAsset): AiFlyerComplianceStampAsset {
  const scale = Math.min(1, FOOTER_COMPACT_MAX_WIDTH_PX / footer.width)
  const pixels = decodeAiFlyerRasterToRgba({
    ...footer,
    width: Math.max(1, Math.round(footer.width * scale)),
    height: Math.max(1, Math.round(footer.height * scale))
  })
  const compact = compactAiFlyerFooterPixels(pixels)
  if (!compact) return footer
  return {
    base64: encodeAiFlyerRgbaPngBase64(compact),
    mime: 'image/png',
    width: compact.width,
    height: compact.height
  }
}

function imageTag(rect: AiFlyerStampRect, mime: string, base64: string): string {
  return `<image x="${rect.x}" y="${rect.y}" width="${rect.width}" height="${rect.height}" preserveAspectRatio="none" href="data:${mime};base64,${base64}"/>`
}

/** Render the asset at its stamped size and drop its background when the plan says so. */
function blendAsset(
  asset: AiFlyerComplianceStampAsset,
  rect: AiFlyerStampRect,
  canvas: AiFlyerRgbaImage,
  surroundRect: AiFlyerStampRect,
  sampleInterior: boolean
): { plan: AiFlyerStampBlendPlan; mime: string; base64: string } {
  const pixels = decodeAiFlyerRasterToRgba({ ...asset, width: rect.width, height: rect.height })
  const plan = planAiFlyerStampBlend(
    sampleAiFlyerSurroundColor(canvas, surroundRect, SURROUND_RING_PX, sampleInterior),
    detectAiFlyerAssetBackground(pixels)
  )
  if (!plan.knockOut) return { plan, mime: asset.mime, base64: asset.base64 }
  knockOutAiFlyerAssetBackground(pixels, plan.knockOut)
  return { plan, mime: 'image/png', base64: encodeAiFlyerRgbaPngBase64(pixels) }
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
  const layout = buildAiFlyerComplianceStampLayout({
    canvas: { width: base.width, height: base.height },
    logo: assets.logo,
    footer: assets.footer,
    logoPosition
  })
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
 * Composite the exact uploaded logo (at `logoPosition`, default top-left) and compliance footer
 * (full-width bottom) over the AI image, blended into the surrounding flyer
 * color. Output is always PNG at the generated image's pixel size.
 */
export function stampAiFlyerComplianceAssets(
  generated: AiFlyerGeneratedImage,
  assets: AiFlyerComplianceStampAssets,
  options: { logoPosition?: AiFlyerLogoPosition | null } = {}
): {
  image: AiFlyerGeneratedImage
  layout: AiFlyerComplianceStampLayout
  blend: AiFlyerComplianceStampBlend
} {
  const base = readAiFlyerRasterSize(Buffer.from(generated.base64, 'base64'))
  if (!base) {
    throw new Error(`Generated flyer format ${generated.mime} cannot be stamped`)
  }

  const layout = buildAiFlyerComplianceStampLayout({
    canvas: { width: base.width, height: base.height },
    logo: assets.logo,
    footer: assets.footer,
    logoPosition: options.logoPosition
  })
  const { width: W, height: H } = layout.canvas
  const canvas = decodeAiFlyerRasterToRgba({
    base64: generated.base64,
    mime: base.mime,
    width: W,
    height: H
  })

  const logo = blendAsset(assets.logo, layout.logo, canvas, layout.logoPlate, false)
  const footer = blendAsset(assets.footer, layout.footer, canvas, layout.footerBand, true)
  const logoFill = aiFlyerRgbToHex(logo.plan.fill)
  const footerFill = aiFlyerRgbToHex(footer.plan.fill)

  const plate = layout.logoPlate
  const platePad = layout.logo.x - plate.x
  const plateRadius = Math.round(plate.height * 0.12)
  const band = layout.footerBand
  const feather = Math.max(8, Math.round((layout.footer.y - band.y) / 2))

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    '<defs>',
    `<filter id="plateSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${Math.max(2, platePad / 2)}"/></filter>`,
    `<linearGradient id="footerFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${footerFill}" stop-opacity="0"/><stop offset="1" stop-color="${footerFill}" stop-opacity="1"/></linearGradient>`,
    '</defs>',
    imageTag({ x: 0, y: 0, width: W, height: H }, base.mime, generated.base64),
    `<rect x="${plate.x}" y="${plate.y}" width="${plate.width}" height="${plate.height}" rx="${plateRadius}" fill="${logoFill}" filter="url(#plateSoft)"/>`,
    `<rect x="${plate.x + platePad / 2}" y="${plate.y + platePad / 2}" width="${plate.width - platePad}" height="${plate.height - platePad}" rx="${plateRadius}" fill="${logoFill}"/>`,
    imageTag(layout.logo, logo.mime, logo.base64),
    `<rect x="0" y="${band.y - feather}" width="${W}" height="${feather}" fill="url(#footerFade)"/>`,
    `<rect x="0" y="${band.y}" width="${W}" height="${band.height}" fill="${footerFill}"/>`,
    imageTag(layout.footer, footer.mime, footer.base64),
    '</svg>'
  ].join('')

  const png = new Resvg(svg, { fitTo: { mode: 'original' } }).render().asPng()
  return {
    image: { ...generated, mime: 'image/png', base64: Buffer.from(png).toString('base64') },
    layout,
    blend: { logo: logo.plan, footer: footer.plan }
  }
}
