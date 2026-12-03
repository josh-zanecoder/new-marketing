import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF,
  type FlyerAePrintSource
} from './flyerAePrintSource'

export const FLYER_AE_EDITOR_TITLE = 'Add AE info' as const

export const FLYER_AE_EDITOR_SUBTITLE =
  'Choose whose info goes on the flyer and place the name, number and email. Saving adds a new edited version — your original file is always kept.' as const

export const FLYER_AE_EDITOR_HINT =
  'Drag a field from the list onto the flyer (or click it to drop it in the middle). Drag placed fields to move them, even to another page. Fields snap to the page center and to each other (pink line = lined up with the page, blue = lined up with another field); hold Alt to place freely.' as const

export const FLYER_AE_PALETTE_TITLE = 'Drag fields onto the flyer' as const
export const FLYER_AE_PALETTE_PLACED = 'Placed' as const
export const FLYER_AE_STYLE_EMPTY = 'Click a field on the flyer to change its font, size and color.' as const
export const FLYER_AE_STYLE_FONT_LABEL = 'Font' as const
export const FLYER_AE_STYLE_SIZE_LABEL = 'Text size' as const
export const FLYER_AE_STYLE_SIZE_HINT =
  'Long names shrink automatically to fit the box width.' as const
export const FLYER_AE_STYLE_COLOR_LABEL = 'Color' as const
export const FLYER_AE_STYLE_ALIGN_LABEL = 'Alignment' as const
export const FLYER_AE_STYLE_BOLD_LABEL = 'Bold' as const
export const FLYER_AE_FONT_SEARCH_PLACEHOLDER = 'Search fonts' as const
export const FLYER_AE_FONT_NO_MATCH = 'No fonts match.' as const
export const FLYER_AE_FONT_HINT =
  'Same fonts as the email editor. What you see here is exactly what prints.' as const

/** Note under the flyer, per "whose info" choice. */
export const FLYER_AE_EDITOR_VALUES_NOTES: Record<FlyerAePrintSource, string> = {
  [FLYER_AE_PRINT_SOURCE_SELF]:
    'Showing your info — each person who prints this version sees their own.',
  [FLYER_AE_PRINT_SOURCE_AE]: 'This is exactly what prints on this version.',
  [FLYER_AE_PRINT_SOURCE_MANUAL]: 'This is exactly what prints on this version.'
}

export const FLYER_AE_EDITOR_LOAD_FAILED = 'Could not load this flyer for editing.' as const
export const FLYER_AE_EDITOR_LOADING_LABEL = 'Loading flyer…' as const

export function buildFlyerAeEditorRenderingLabel(pageNumber: number, total: number): string {
  return `Rendering page ${pageNumber} of ${total}…`
}

/** Shown when the editor starts from a saved version instead of the one in use. */
export function buildFlyerAeEditorBaseNote(versionLabel: string): string {
  return `Starting from ${versionLabel}. Saving adds a new version — ${versionLabel} stays in the history.`
}

export const FLYER_AE_EDITOR_VERSION_LOAD_FAILED = 'Could not load that version for editing.' as const
export const FLYER_AE_EDITOR_SAVE_FAILED = 'Could not save AE info placement.' as const
export const FLYER_AE_EDITOR_CLEARED = 'AE info removed — Print now uses the Original' as const

export function buildFlyerAeEditorSavedMessage(versionLabel: string): string {
  return `Saved as ${versionLabel} — the Original is kept`
}

export const FLYER_AE_EDITOR_ADD_BUTTON = 'Add AE info' as const
export const FLYER_AE_EDITOR_EDIT_BUTTON = 'Edit AE info' as const
