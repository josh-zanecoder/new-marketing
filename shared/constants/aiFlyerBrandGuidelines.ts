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

/** Compliance footer strip (Equal Housing + disclaimer + licenses). Same image limits as logo. */
export const AI_FLYER_BRAND_FOOTER_LABEL = 'Compliance footer'
export const AI_FLYER_BRAND_FOOTER_HELP =
  'Upload the full footer strip (Equal Housing, disclaimer, NMLS / licenses) as PNG, JPEG, GIF, or SVG. Placed exactly on every AI flyer when Fixed AI flyer logo and footer is enabled.'
export const AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL = 'Upload footer'
export const AI_FLYER_BRAND_FOOTER_REPLACE_LABEL = 'Replace footer'
export const AI_FLYER_BRAND_FOOTER_CLEAR_LABEL = 'Remove footer'
export const AI_FLYER_BRAND_FOOTER_URL_LABEL = 'Or paste footer image link'
export const AI_FLYER_BRAND_FOOTER_URL_PLACEHOLDER = 'https://…/footer.png'
export const AI_FLYER_BRAND_FOOTER_URL_APPLY_LABEL = 'Use link'
export const AI_FLYER_BRAND_FOOTER_EMPTY_LABEL = 'No footer set yet'
export const AI_FLYER_BRAND_FOOTER_INVALID_MESSAGE =
  'Compliance footer must be an image (PNG, JPEG, GIF, or WebP).'
export const AI_FLYER_BRAND_FOOTER_TOO_LARGE_MESSAGE =
  'Compliance footer must be 2MB or smaller.'
export const AI_FLYER_BRAND_FOOTER_URL_INVALID_MESSAGE =
  'Compliance footer link must be a public https image URL.'
export const AI_FLYER_BRAND_FOOTER_URL_FETCH_FAILED_MESSAGE =
  'Could not download the compliance footer from that link.'
/** Reuse logo accept / size limits for the footer image. */
export const AI_FLYER_BRAND_FOOTER_ACCEPT = AI_FLYER_BRAND_LOGO_ACCEPT
export const AI_FLYER_BRAND_FOOTER_MAX_BYTES = AI_FLYER_BRAND_LOGO_MAX_BYTES
export const AI_FLYER_BRAND_FOOTER_URL_MAX_LENGTH = AI_FLYER_BRAND_LOGO_URL_MAX_LENGTH
