import { FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX } from '../constants/flyerShareEmailLayout'
import { emailClientSafeImageHtml } from './emailTemplateHtmlImages'

/**
 * Minimal HTML body for sharing a flyer image or attached PDF by email.
 */
export function buildFlyerShareEmailHtml(input: {
  flyerName: string
  imageUrl: string
  isPdf?: boolean
  messageHtml?: string
}): string {
  const name = escapeHtml(input.flyerName.trim() || 'Flyer')
  const url = String(input.imageUrl || '').trim()
  const message = sanitizeFlyerShareMessageHtml(input.messageHtml)
  if (!url) return `${message}<p>${name}</p>`

  if (input.isPdf) {
    return [
      message,
      `<p style="font-family:Arial,sans-serif;font-size:14px;">`,
      `${name} is attached as a PDF.`,
      `</p>`
    ].join('')
  }

  const width = FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX
  const raw = `<img src="${escapeAttr(url)}" alt="${name}" width="${width}" style="display:block;width:100%;max-width:${width}px;height:auto;margin:0 auto;border:0;" />`
  return `${message}${emailClientSafeImageHtml(raw)}`
}

function sanitizeFlyerShareMessageHtml(value: unknown): string {
  return String(value ?? '')
    .slice(0, 20_000)
    .replace(/<\/?(?:script|style)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '')
    .trim()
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
