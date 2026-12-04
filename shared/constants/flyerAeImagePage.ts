/**
 * Image flyers have no page size, so the AE editor and the print copy treat an image as one
 * PDF page this wide (US Letter width, in points). Field sizes (pt) are relative to it, so the
 * editor preview and the stamped print copy match exactly.
 */
export const FLYER_AE_IMAGE_PAGE_WIDTH_PT = 612 as const

/** Images the AE editor supports (pdf-lib embeds these natively; GIF / WebP are not decoded). */
export const FLYER_AE_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg'] as const

export const FLYER_AE_IMAGE_TYPES_LABEL = 'PNG or JPG' as const
