import { FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX } from '../constants/flyerShareEmailLayout'
import { emailClientSafeImageHtml } from './emailTemplateHtmlImages'

/**
 * Minimal HTML body for sharing a flyer image (or PDF link) by email.
 * The flyer name is not printed as visible text; it is only the image alt.
 */
export function buildFlyerShareEmailHtml(input: {
  flyerName: string
  imageUrl: string
  isPdf?: boolean
}): string {
  const name = escapeHtml(input.flyerName.trim() || 'Flyer')
  const url = String(input.imageUrl || '').trim()
  if (!url) return `<p>${name}</p>`

  if (input.isPdf) {
    return [
      `<p style="font-family:Arial,sans-serif;font-size:14px;">`,
      `<a href="${escapeAttr(url)}" style="color:#2563eb;">Open PDF flyer</a>`,
      `</p>`
    ].join('')
  }

  const width = FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX
  const raw = `<img src="${escapeAttr(url)}" alt="${name}" width="${width}" style="display:block;width:100%;max-width:${width}px;height:auto;margin:0 auto;border:0;" />`
  return emailClientSafeImageHtml(raw)
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/'/g, '&#39;')
}
