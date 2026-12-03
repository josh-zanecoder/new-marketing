/**
 * Max width (px) when rasterizing PDF pages for the preview modal and AE editor. Pages are shown
 * up to ~1000 CSS px wide, so this is 3x that: sharp on retina screens and when zooming in.
 */
export const FLYER_PDF_PREVIEW_MAX_WIDTH = 3000 as const

/** Never render more than this many pixels per PDF point (keeps small pages from over-rendering). */
export const FLYER_PDF_PREVIEW_MAX_SCALE = 4 as const

/** Lossless, so small text and thin lines get no JPEG artifacts. */
export const FLYER_PDF_PREVIEW_IMAGE_TYPE = 'image/png' as const
