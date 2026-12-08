import type { EmailPreviewWidthMode } from './emailPreviewViewport'

/** Typical marketing-email table width used when scaling mobile preview to fit. */
export const EMAIL_PREVIEW_DESIGN_WIDTH = 600

/** Phone preview chrome max width (CSS px). */
export const EMAIL_PREVIEW_MOBILE_FRAME_MAX_WIDTH = 390

/**
 * Scale factor so a ~600px email design fits inside the available frame width.
 * Never upscales past 1.
 */
export function emailPreviewFitScale(
  frameWidthPx: number,
  designWidthPx = EMAIL_PREVIEW_DESIGN_WIDTH
): number {
  if (!(frameWidthPx > 0) || !(designWidthPx > 0)) return 1
  return Math.min(1, frameWidthPx / designWidthPx)
}

export type BuildEmailPreviewSrcdocOptions = {
  mode?: EmailPreviewWidthMode
  /** Measured iframe / host width in CSS px (used for mobile scale-to-fit). */
  frameWidthPx?: number
}

/**
 * After the iframe loads, collapse the scaler so layout height matches the
 * visual (scaled) height. Safe to call from the parent with allow-same-origin.
 */
export function applyEmailPreviewMobileFit(doc: Document | null | undefined): void {
  if (!doc?.body) return
  const scaleAttr = doc.body.getAttribute('data-preview-scale')
  const scale = scaleAttr ? Number(scaleAttr) : 1
  if (!(scale > 0) || scale >= 1) return
  const wrap = doc.getElementById('preview-wrap')
  const sizer = doc.getElementById('preview-sizer')
  if (!wrap || !sizer) return
  const contentHeight = Math.max(wrap.scrollHeight, wrap.offsetHeight, 1)
  sizer.style.height = `${Math.ceil(contentHeight * scale)}px`
  sizer.style.overflow = 'hidden'
}

/**
 * Builds iframe srcdoc for campaign / template Full Preview.
 * Mobile mode scales fixed-width email HTML down so it fits the phone frame
 * without horizontal clipping (true cellphone resolution).
 */
export function buildEmailPreviewSrcdoc(
  html: string,
  options: BuildEmailPreviewSrcdocOptions = {}
): string {
  const mode = options.mode ?? 'desktop'
  const isMobile = mode === 'mobile'
  const measured =
    typeof options.frameWidthPx === 'number' && options.frameWidthPx > 0
      ? options.frameWidthPx
      : EMAIL_PREVIEW_MOBILE_FRAME_MAX_WIDTH
  const scale = isMobile ? emailPreviewFitScale(measured) : 1

  if (!isMobile) {
    return `<!DOCTYPE html><html><head><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><style>
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;background:#ffffff}
body{overflow:auto;-webkit-overflow-scrolling:touch}
img{max-width:100%!important;height:auto!important}
table{max-width:100%!important}
</style></head><body data-preview-scale="1">${html}</body></html>`
  }

  // Render at design width, then scale so the full email fits the phone frame.
  return `<!DOCTYPE html><html><head><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><style>
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;padding:0;width:100%;max-width:100%;overflow-x:hidden;background:#ffffff}
body{overflow:auto;-webkit-overflow-scrolling:touch}
#preview-sizer{width:100%;max-width:100%;overflow:hidden}
#preview-wrap{width:${EMAIL_PREVIEW_DESIGN_WIDTH}px;max-width:${EMAIL_PREVIEW_DESIGN_WIDTH}px;transform:scale(${scale});transform-origin:top left}
#preview-wrap img{max-width:100%!important;height:auto!important}
#preview-wrap table{max-width:100%!important}
#preview-wrap td,#preview-wrap th{word-break:break-word;overflow-wrap:anywhere}
</style></head><body data-preview-scale="${scale}"><div id="preview-sizer"><div id="preview-wrap">${html}</div></div></body></html>`
}
