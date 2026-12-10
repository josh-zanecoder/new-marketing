/** Max width (px) when rasterizing PDF page 1 for gallery cards (3x a ~480 px card). */
export const FLYER_PDF_THUMBNAIL_MAX_WIDTH = 1400 as const

/** Never render more than this many pixels per PDF point. */
export const FLYER_PDF_THUMBNAIL_MAX_SCALE = 4 as const

/** JPEG quality for PDF thumbnail data URLs (near-lossless; cards keep many in memory). */
export const FLYER_PDF_THUMBNAIL_JPEG_QUALITY = 0.95 as const
