import { createError } from 'h3'
import type { AiFlyerBrandLogo } from '~~/shared/utils/parseAiFlyerBrandLogo'
import { parseAiFlyerBrandLogo } from '~~/shared/utils/parseAiFlyerBrandLogo'
import { fetchAiFlyerBrandLogoFromUrl } from './fetchAiFlyerBrandLogoFromUrl'
import type { AiFlyerReferenceImage } from './aiFlyerGenerateTypes'
import {
  isAiFlyerSvgReference,
  rasterizeAiFlyerSvgReference
} from './rasterizeAiFlyerSvgReference'

function ensureRasterBrandLogo(
  ref: AiFlyerReferenceImage | null
): AiFlyerReferenceImage | null {
  if (!ref) return null
  if (!isAiFlyerSvgReference(ref)) return ref
  try {
    return rasterizeAiFlyerSvgReference(ref)
  } catch (error) {
    console.error('[aiFlyerBrandLogo] SVG rasterize failed', {
      fileName: ref.fileName,
      error: error instanceof Error ? error.message : String(error)
    })
    throw createError({
      statusCode: 400,
      message:
        'Brand logo SVG could not be converted for image generation. Use a PNG or JPEG logo.'
    })
  }
}

/** Sync resolve for uploaded (data URL) logos only. */
export function resolveAiFlyerBrandLogoReference(
  logo: AiFlyerBrandLogo | null | undefined
): AiFlyerReferenceImage | null {
  const parsed = parseAiFlyerBrandLogo(logo)
  if (!parsed?.dataUrl) return null
  const match = /^data:([^;,]+);base64,(.+)$/s.exec(parsed.dataUrl)
  if (!match) return null
  const base64 = (match[2] || '').replace(/\s/g, '')
  if (!base64) return null
  return {
    dataUrl: parsed.dataUrl,
    fileName: parsed.fileName,
    mime: parsed.mime,
    base64
  }
}

/**
 * Resolve brand logo for generate/revise: data URL sync, or fetch https URL.
 * Returns null when no logo is configured.
 */
export async function resolveAiFlyerBrandLogoReferenceForGenerate(
  logo: AiFlyerBrandLogo | null | undefined
): Promise<AiFlyerReferenceImage | null> {
  const parsed = parseAiFlyerBrandLogo(logo)
  if (!parsed) return null

  const fromData = resolveAiFlyerBrandLogoReference(parsed)
  if (fromData) return ensureRasterBrandLogo(fromData)

  if (!parsed.url) return null
  const fetched = await fetchAiFlyerBrandLogoFromUrl({
    url: parsed.url,
    fileName: parsed.fileName
  })
  return ensureRasterBrandLogo(fetched)
}
