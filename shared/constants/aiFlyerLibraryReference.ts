/**
 * Create / Revise with AI — reference flyers picked from the tenant's own Marketing Flyers library.
 * The client sends ids only; the server loads the files from tenant storage.
 */

export const AI_FLYER_LIBRARY_REFERENCE_BODY_KEY = 'referenceFlyerIds' as const

export const AI_FLYER_LIBRARY_REFERENCE_PICK_LABEL = 'Choose from my flyers' as const

export const AI_FLYER_LIBRARY_REFERENCE_PICKER_TITLE = 'Choose reference flyers' as const

export const AI_FLYER_LIBRARY_REFERENCE_PICKER_SUBTITLE =
  'Pick flyers from your Marketing Flyers library for the AI to match.' as const

export const AI_FLYER_LIBRARY_REFERENCE_SEARCH_PLACEHOLDER = 'Search flyers by name or category' as const

export const AI_FLYER_LIBRARY_REFERENCE_EMPTY = 'No flyers in your library yet.' as const

export const AI_FLYER_LIBRARY_REFERENCE_NO_MATCH = 'No flyers match your search.' as const

export const AI_FLYER_LIBRARY_REFERENCE_IMAGE_ONLY_HINT =
  'PDF and image flyers from your library can be used as AI references.' as const

export const AI_FLYER_LIBRARY_REFERENCE_DONE_LABEL = 'Use selected' as const

export const AI_FLYER_LIBRARY_REFERENCE_CANCEL_LABEL = 'Cancel' as const

export const AI_FLYER_LIBRARY_REFERENCE_BADGE = 'From library' as const

export const AI_FLYER_LIBRARY_REFERENCE_INVALID_MESSAGE =
  'Reference flyers must be valid flyer ids.' as const

export const AI_FLYER_LIBRARY_REFERENCE_NOT_FOUND_MESSAGE =
  'One or more reference flyers no longer exist.' as const

export const AI_FLYER_LIBRARY_REFERENCE_NOT_IMAGE_MESSAGE =
  'Only PDF and image flyers can be used as AI references.' as const

export function aiFlyerLibraryReferenceSelectedLabel(selected: number, remaining: number): string {
  return `${selected} selected · ${remaining} slot${remaining === 1 ? '' : 's'} left`
}
