/** Limits for per-tenant AI flyer brand guidelines (no tenant-specific brand values). */
export const AI_FLYER_BRAND_NAME_MAX_LENGTH = 120
export const AI_FLYER_BRAND_FONTS_MAX = 30
export const AI_FLYER_BRAND_FONT_NAME_MAX_LENGTH = 80
export const AI_FLYER_BRAND_COLORS_PRIMARY_MAX = 8
export const AI_FLYER_BRAND_COLORS_SECONDARY_MAX = 12
export const AI_FLYER_BRAND_COLOR_NOTES_MAX_LENGTH = 500
export const AI_FLYER_BRAND_COMPLIANCE_MAX_LENGTH = 4000
export const AI_FLYER_BRAND_REFERENCE_FLYER_IDS_MAX = 10
export const AI_FLYER_BRAND_REFERENCE_FLYER_ID_MAX_LENGTH = 64

/** Brand logo (PNG/JPEG/GIF/WebP) stored on guidelines and attached on every AI create. */
export const AI_FLYER_BRAND_LOGO_MAX_BYTES = 2 * 1024 * 1024
export const AI_FLYER_BRAND_LOGO_FILE_NAME_MAX_LENGTH = 120
export const AI_FLYER_BRAND_LOGO_ACCEPT = 'image/png,image/jpeg,image/jpg,image/gif,image/webp'
/** Max length for a remote brand logo https URL. */
export const AI_FLYER_BRAND_LOGO_URL_MAX_LENGTH = 2048

/** Hex color like #RGB or #RRGGBB (case-insensitive). */
export const AI_FLYER_BRAND_HEX_COLOR_RE = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/

/** Admin UI — dynamic list field copy. */
export const AI_FLYER_BRAND_ADD_FONT_LABEL = 'Add more fonts'
export const AI_FLYER_BRAND_ADD_PRIMARY_COLOR_LABEL = 'Add more primary colors'
export const AI_FLYER_BRAND_ADD_SECONDARY_COLOR_LABEL = 'Add more secondary colors'
export const AI_FLYER_BRAND_REMOVE_ROW_LABEL = 'Remove'
export const AI_FLYER_BRAND_FONT_PLACEHOLDER = 'Pick or type a font, e.g. Lexend'
export const AI_FLYER_BRAND_COLOR_PICKER_LABEL = 'Pick color'
export const AI_FLYER_BRAND_PRIMARY_COLOR_PLACEHOLDER = '#BE1E2D'
export const AI_FLYER_BRAND_SECONDARY_COLOR_PLACEHOLDER = '#231F1F'

export const AI_FLYER_BRAND_NAME_LABEL = 'Brand name'
export const AI_FLYER_BRAND_NAME_HELP =
  'Company or brand title shown on AI flyers (e.g. Sistar Mortgage).'
export const AI_FLYER_BRAND_NAME_PLACEHOLDER = 'e.g. Sistar Mortgage'

export const AI_FLYER_BRAND_LOGO_LABEL = 'Brand logo'
export const AI_FLYER_BRAND_LOGO_HELP =
  'Upload a file or paste an https image link. Attached on every AI flyer generate for this tenant.'
export const AI_FLYER_BRAND_LOGO_UPLOAD_LABEL = 'Upload logo'
export const AI_FLYER_BRAND_LOGO_REPLACE_LABEL = 'Replace logo'
export const AI_FLYER_BRAND_LOGO_CLEAR_LABEL = 'Remove logo'
export const AI_FLYER_BRAND_LOGO_URL_LABEL = 'Or paste image link'
export const AI_FLYER_BRAND_LOGO_URL_PLACEHOLDER = 'https://…/logo.png'
export const AI_FLYER_BRAND_LOGO_URL_APPLY_LABEL = 'Use link'
export const AI_FLYER_BRAND_LOGO_INVALID_MESSAGE =
  'Brand logo must be an image (PNG, JPEG, GIF, or WebP).'
export const AI_FLYER_BRAND_LOGO_TOO_LARGE_MESSAGE =
  'Brand logo must be 2MB or smaller.'
export const AI_FLYER_BRAND_LOGO_URL_INVALID_MESSAGE =
  'Brand logo link must be a public https image URL.'
export const AI_FLYER_BRAND_LOGO_URL_FETCH_FAILED_MESSAGE =
  'Could not download the brand logo from that link.'

/**
 * Compliance footer: one row stamped at the bottom of every AI flyer —
 * image (left, e.g. Equal Housing), label / disclaimer (middle), NMLS info (right).
 */
export const AI_FLYER_BRAND_FOOTER_LABEL = 'Compliance footer'
export const AI_FLYER_BRAND_FOOTER_HELP =
  'Stamped as one row at the bottom of every AI flyer when AI flyer logo and footer is enabled: image on the left, label in the middle, NMLS info on the right.'
export const AI_FLYER_BRAND_FOOTER_TEXT_MAX_LENGTH = 800
export const AI_FLYER_BRAND_FOOTER_NMLS_MAX_LENGTH = 400

export const AI_FLYER_BRAND_FOOTER_IMAGE_LABEL = 'Left — image'
export const AI_FLYER_BRAND_FOOTER_IMAGE_HELP = 'e.g. Equal Housing Lender logo.'
export const AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL = 'Upload image'
export const AI_FLYER_BRAND_FOOTER_REPLACE_LABEL = 'Replace'
export const AI_FLYER_BRAND_FOOTER_CLEAR_LABEL = 'Remove'
export const AI_FLYER_BRAND_FOOTER_URL_LABEL = 'Or paste image link'
export const AI_FLYER_BRAND_FOOTER_URL_PLACEHOLDER = 'https://…/equal-housing.png'
export const AI_FLYER_BRAND_FOOTER_URL_APPLY_LABEL = 'Use link'
export const AI_FLYER_BRAND_FOOTER_EMPTY_LABEL = 'No image set yet'

export const AI_FLYER_BRAND_FOOTER_TEXT_LABEL = 'Middle — label'
export const AI_FLYER_BRAND_FOOTER_TEXT_HELP = 'Disclaimer or description. Wraps to fit the row.'
export const AI_FLYER_BRAND_FOOTER_TEXT_PLACEHOLDER =
  'e.g. Sistar Mortgage is an Equal Housing Lender. Not a commitment to lend. Terms subject to change.'

export const AI_FLYER_BRAND_FOOTER_NMLS_LABEL = 'Right — NMLS info'
export const AI_FLYER_BRAND_FOOTER_NMLS_HELP = 'One per line, up to 6 lines.'
export const AI_FLYER_BRAND_FOOTER_NMLS_PLACEHOLDER =
  'Corporate NMLS#: 68434\nAZ License#: BK-0945946\nCA License#: 603F241'

export const AI_FLYER_BRAND_FOOTER_PREVIEW_LABEL = 'Footer preview'
export const AI_FLYER_BRAND_FOOTER_PREVIEW_HELP =
  'Same layout as stamped on the flyer. Text size adjusts to keep one row; text turns white on dark flyers.'
export const AI_FLYER_BRAND_FOOTER_PREVIEW_EMPTY = 'Add an image, label, or NMLS info to see the footer.'
export const AI_FLYER_BRAND_FOOTER_INVALID_MESSAGE =
  'Footer image must be an image (PNG, JPEG, GIF, or WebP).'
export const AI_FLYER_BRAND_FOOTER_TOO_LARGE_MESSAGE =
  'Footer image must be 2MB or smaller.'
export const AI_FLYER_BRAND_FOOTER_URL_INVALID_MESSAGE =
  'Footer image link must be a public https image URL.'
export const AI_FLYER_BRAND_FOOTER_URL_FETCH_FAILED_MESSAGE =
  'Could not download the footer image from that link.'
/** Reuse logo accept / size limits for the footer image. */
export const AI_FLYER_BRAND_FOOTER_ACCEPT = AI_FLYER_BRAND_LOGO_ACCEPT
export const AI_FLYER_BRAND_FOOTER_MAX_BYTES = AI_FLYER_BRAND_LOGO_MAX_BYTES
export const AI_FLYER_BRAND_FOOTER_URL_MAX_LENGTH = AI_FLYER_BRAND_LOGO_URL_MAX_LENGTH
