/** User-facing copy for flyer versions (Original vs edited copies with AE info). */

export const FLYER_VERSION_ORIGINAL_LABEL = 'Original' as const
export const FLYER_VERSION_EDITED_PREFIX = 'Edited v' as const

export const FLYER_VERSION_HISTORY_BUTTON = 'Version history' as const
export const FLYER_VERSION_HISTORY_TITLE = 'Version history' as const
export const FLYER_VERSION_HISTORY_SUBTITLE =
  'Your original upload is always kept. Each time AE info is saved, a new edited copy is added here.' as const

export const FLYER_VERSION_CURRENT_BADGE = 'In use' as const
export const FLYER_VERSION_CURRENT_HINT =
  'The version marked “In use” is the one Print and View use.' as const
export const FLYER_VERSION_ORIGINAL_DESCRIPTION = 'Uploaded file, printed exactly as-is (no AE info).' as const
export const FLYER_VERSION_SAVED_BY_PREFIX = 'Saved by' as const
export const FLYER_VERSION_FOR_PREFIX = 'Info:' as const
export const FLYER_VERSION_UNKNOWN_AUTHOR = 'Unknown' as const
export const FLYER_VERSION_FIELD_COUNT_SINGULAR = 'AE field' as const
export const FLYER_VERSION_FIELD_COUNT_PLURAL = 'AE fields' as const

export const FLYER_VERSION_VIEW_BUTTON = 'View' as const
export const FLYER_VERSION_PRINT_BUTTON = 'Print' as const
export const FLYER_VERSION_EDIT_BUTTON = 'Edit' as const
export const FLYER_VERSION_USE_BUTTON = 'Use this version' as const

export const FLYER_VERSION_USE_CONFIRM_TITLE = 'Switch version?' as const
export const FLYER_VERSION_USE_CONFIRM_TEXT = 'Switch' as const
export const FLYER_VERSION_USE_SUCCESS = 'Version switched' as const
export const FLYER_VERSION_USE_FAILED = 'Could not switch version' as const

export const FLYER_PRINT_POPUP_BLOCKED =
  'Could not open the print dialog. Allow pop-ups and try again.' as const

export function buildFlyerVersionUseConfirmMessage(label: string): string {
  return `Print and View will use “${label}” from now on. Other versions stay in the history.`
}
