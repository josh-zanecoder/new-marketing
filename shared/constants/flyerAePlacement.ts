/** AE contact fields that can be stamped onto a flyer PDF at print time. */
export const FLYER_AE_FIELD_NAME = 'name' as const
export const FLYER_AE_FIELD_PHONE = 'phone' as const
export const FLYER_AE_FIELD_EMAIL = 'email' as const
/** Loan originator NMLS id — offered on retail (LO) tenants only. */
export const FLYER_AE_FIELD_NMLS = 'nmls' as const

export const FLYER_AE_FIELDS = [
  FLYER_AE_FIELD_NAME,
  FLYER_AE_FIELD_PHONE,
  FLYER_AE_FIELD_EMAIL,
  FLYER_AE_FIELD_NMLS
] as const

/** Fields offered on wholesale (AE) tenants. */
export const FLYER_AE_WHOLESALE_FIELDS = [
  FLYER_AE_FIELD_NAME,
  FLYER_AE_FIELD_PHONE,
  FLYER_AE_FIELD_EMAIL
] as const

export type FlyerAeField = (typeof FLYER_AE_FIELDS)[number]

export const FLYER_AE_FIELD_LABELS: Record<FlyerAeField, string> = {
  [FLYER_AE_FIELD_NAME]: 'AE name',
  [FLYER_AE_FIELD_PHONE]: 'Contact number',
  [FLYER_AE_FIELD_EMAIL]: 'Email',
  [FLYER_AE_FIELD_NMLS]: 'NMLS #'
}

/** Sample text shown in the editor only (never real user data). */
export const FLYER_AE_FIELD_SAMPLES: Record<FlyerAeField, string> = {
  [FLYER_AE_FIELD_NAME]: 'Jane Doe',
  [FLYER_AE_FIELD_PHONE]: '(555) 123-4567',
  [FLYER_AE_FIELD_EMAIL]: 'jane.doe@example.com',
  [FLYER_AE_FIELD_NMLS]: 'NMLS #123456'
}

export const FLYER_AE_ALIGN_LEFT = 'left' as const
export const FLYER_AE_ALIGN_CENTER = 'center' as const
export const FLYER_AE_ALIGN_RIGHT = 'right' as const

export const FLYER_AE_ALIGNMENTS = [
  FLYER_AE_ALIGN_LEFT,
  FLYER_AE_ALIGN_CENTER,
  FLYER_AE_ALIGN_RIGHT
] as const

export type FlyerAeAlign = (typeof FLYER_AE_ALIGNMENTS)[number]

/** Font size bounds in PDF points. */
export const FLYER_AE_FONT_SIZE_MIN = 6 as const
export const FLYER_AE_FONT_SIZE_MAX = 72 as const
export const FLYER_AE_FONT_SIZE_DEFAULT = 14 as const

export const FLYER_AE_COLOR_DEFAULT = '#111827' as const

/** Box width as a fraction (0–1) of the visual page width. */
export const FLYER_AE_WIDTH_MIN = 0.05 as const
export const FLYER_AE_WIDTH_DEFAULT = 0.4 as const

/** Where a newly added field lands (fractions of the page, top-left origin). */
export const FLYER_AE_DEFAULT_X = 0.1 as const
export const FLYER_AE_DEFAULT_Y_START = 0.8 as const
export const FLYER_AE_DEFAULT_Y_STEP = 0.05 as const

export const FLYER_AE_HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/

/** `dataTransfer` format + payload marker for palette drag-and-drop. */
export const FLYER_AE_DRAG_MIME = 'text/plain' as const
export const FLYER_AE_DRAG_DATA_TYPE = 'flyer-ae-field' as const

/** Click-to-add (no drag) drops the field at the page center. */
export const FLYER_AE_CLICK_ADD_CENTER = 0.5 as const

/** Upper bound on placements per flyer (one per field). */
export const FLYER_AE_MAX_PLACEMENTS = FLYER_AE_FIELDS.length

/**
 * Baseline distance from the top of a field box, as a fraction of the font size.
 * Matches a CSS `line-height: 1` Helvetica/Arial line, so the editor preview and the
 * stamped PDF line up.
 */
export const FLYER_AE_BASELINE_RATIO = 0.85 as const
