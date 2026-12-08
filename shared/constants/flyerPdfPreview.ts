/** Target CSS width (px) when rasterizing PDF preview pages (before devicePixelRatio). */
export const FLYER_PDF_PREVIEW_MAX_WIDTH = 1400 as const

/** JPEG quality for PDF preview page images (text stays readable at high res). */
export const FLYER_PDF_PREVIEW_JPEG_QUALITY = 0.94 as const

/** Cap pdf.js scale so large pages do not explode canvas memory. */
export const FLYER_PDF_PREVIEW_MAX_SCALE = 3 as const

/** Cap retina multiplier used when rasterizing preview pages. */
export const FLYER_PDF_PREVIEW_MAX_DEVICE_PIXEL_RATIO = 2 as const
