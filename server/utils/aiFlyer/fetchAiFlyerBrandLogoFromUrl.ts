import { createError } from 'h3'
import {
  AI_FLYER_BRAND_LOGO_MAX_BYTES,
  AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE
} from '~~/shared/constants/aiFlyerBrandGuidelines'
import { isAllowedAiFlyerBrandLogoHttpUrl } from '~~/shared/utils/isAllowedAiFlyerBrandLogoHttpUrl'
import { sanitizeAiFlyerBrandLogoFileName } from '~~/shared/utils/parseAiFlyerBrandLogo'
import { isFlyerImageMime, normalizeFlyerMime } from '~~/shared/utils/flyerUpload'
import type { AiFlyerReferenceImage } from './aiFlyerGenerateTypes'

const FETCH_TIMEOUT_MS = 12_000

function mimeFromContentType(raw: string | null): string {
  if (!raw) return ''
  const mime = normalizeFlyerMime(raw.split(';')[0]?.trim() || '')
  return mime && isFlyerImageMime(mime) ? mime : ''
}

/**
 * Download a public https brand logo for AI generate attachment.
 * Rejects non-https / private hosts and non-image or oversized bodies.
 */
export async function fetchAiFlyerBrandLogoFromUrl(params: {
  url: string
  fileName?: string
}): Promise<AiFlyerReferenceImage> {
  const url = params.url.trim()
  if (!isAllowedAiFlyerBrandLogoHttpUrl(url)) {
    throw createError({
      statusCode: 400,
      message: AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE
    })
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { Accept: 'image/*,*/*;q=0.8' }
    })
  } catch (error) {
    console.error('[aiFlyerBrandLogo] url fetch failed', {
      error: error instanceof Error ? error.message : String(error)
    })
    throw createError({
      statusCode: 502,
      message: AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE
    })
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    console.error('[aiFlyerBrandLogo] url fetch non-ok', {
      status: response.status
    })
    throw createError({
      statusCode: 502,
      message: AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE
    })
  }

  // Re-check final URL after redirects
  if (!isAllowedAiFlyerBrandLogoHttpUrl(response.url || url)) {
    throw createError({
      statusCode: 400,
      message: AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE
    })
  }

  const mime = mimeFromContentType(response.headers.get('content-type'))
  if (!mime) {
    throw createError({
      statusCode: 400,
      message: AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE
    })
  }

  const contentLength = Number(response.headers.get('content-length') || 0)
  if (contentLength > AI_FLYER_BRAND_LOGO_MAX_BYTES) {
    throw createError({
      statusCode: 400,
      message: AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE
    })
  }

  const buffer = Buffer.from(await response.arrayBuffer())
  if (!buffer.length || buffer.length > AI_FLYER_BRAND_LOGO_MAX_BYTES) {
    throw createError({
      statusCode: 400,
      message: AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE
    })
  }

  const base64 = buffer.toString('base64')
  const fileName = sanitizeAiFlyerBrandLogoFileName(
    params.fileName || 'brand-logo.png'
  )
  return {
    dataUrl: `data:${mime};base64,${base64}`,
    fileName,
    mime,
    base64
  }
}
