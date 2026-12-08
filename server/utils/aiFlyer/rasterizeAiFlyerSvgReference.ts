import { Resvg } from '@resvg/resvg-js'
import { AI_FLYER_SVG_MIME } from '~~/shared/constants/aiFlyerReferenceMime'
import { normalizeFlyerMime } from '~~/shared/utils/flyerUpload'
import type { AiFlyerReferenceImage } from './aiFlyerGenerateTypes'

const SVG_RASTER_WIDTH_PX = 1024

export function isAiFlyerSvgReference(image: {
  mime?: string
  base64?: string
}): boolean {
  if (normalizeFlyerMime(String(image.mime || '')) === AI_FLYER_SVG_MIME) return true
  if (!image.base64) return false
  try {
    const text = Buffer.from(image.base64, 'base64').toString('utf8').trimStart()
    return text.startsWith('<svg') || text.includes('<svg')
  } catch {
    return false
  }
}

function pngFileName(fileName: string): string {
  const base = String(fileName || 'brand-logo')
    .trim()
    .replace(/\.svg$/i, '')
  return `${base || 'brand-logo'}.png`
}

/** Rasterize an SVG reference to PNG for providers that reject SVG. */
export function rasterizeAiFlyerSvgReference(
  image: AiFlyerReferenceImage
): AiFlyerReferenceImage {
  const svgText = Buffer.from(image.base64, 'base64').toString('utf8')
  if (!svgText.includes('<svg')) {
    throw new Error('Brand logo SVG content is invalid')
  }
  const resvg = new Resvg(svgText, {
    fitTo: { mode: 'width', value: SVG_RASTER_WIDTH_PX }
  })
  const png = resvg.render().asPng()
  const base64 = Buffer.from(png).toString('base64')
  const fileName = pngFileName(image.fileName)
  return {
    dataUrl: `data:image/png;base64,${base64}`,
    fileName,
    mime: 'image/png',
    base64
  }
}
