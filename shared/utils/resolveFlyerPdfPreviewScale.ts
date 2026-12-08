/**
 * pdf.js scale so the rasterized page is sharp at `maxWidth` CSS px on retina.
 * Caps device pixel ratio and absolute scale to keep canvas memory bounded.
 */
export function resolveFlyerPdfPreviewScale(input: {
  pageWidth: number
  maxWidth: number
  devicePixelRatio: number
  maxDevicePixelRatio: number
  maxScale: number
}): number {
  const pageWidth = Number(input.pageWidth)
  if (!Number.isFinite(pageWidth) || pageWidth <= 0) return 1

  const dpr = Math.min(
    Math.max(Number(input.devicePixelRatio) || 1, 1),
    Math.max(Number(input.maxDevicePixelRatio) || 1, 1)
  )
  const targetWidth = Math.max(Number(input.maxWidth) || 1, 1) * dpr
  const raw = targetWidth / pageWidth
  const capped = Math.min(raw, Math.max(Number(input.maxScale) || 1, 1))
  return capped > 0 ? capped : 1
}
