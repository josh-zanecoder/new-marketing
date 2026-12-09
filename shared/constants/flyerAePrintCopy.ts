import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF,
  type FlyerAePrintSource
} from './flyerAePrintSource'

/** Copy for "whose info goes on this flyer?" — chosen in the AE editor, saved per version. */

export const FLYER_AE_PRINT_STEP_SOURCE = 'Whose info goes on this flyer?' as const

export const FLYER_AE_PRINT_SOURCE_LABELS: Record<FlyerAePrintSource, string> = {
  [FLYER_AE_PRINT_SOURCE_SELF]: 'Whoever prints it',
  [FLYER_AE_PRINT_SOURCE_AE]: 'A specific AE',
  [FLYER_AE_PRINT_SOURCE_MANUAL]: 'Type it in'
}

export const FLYER_AE_PRINT_SOURCE_DESCRIPTIONS: Record<FlyerAePrintSource, string> = {
  [FLYER_AE_PRINT_SOURCE_SELF]: 'Each person sees their own name, number and email when they print.',
  [FLYER_AE_PRINT_SOURCE_AE]: 'Pick a teammate — their info is saved on this version.',
  [FLYER_AE_PRINT_SOURCE_MANUAL]: 'Enter the name, number and email yourself.'
}

export const FLYER_AE_PRINT_SEARCH_PLACEHOLDER = 'Search by name or email' as const
export const FLYER_AE_DIRECTORY_BADGE = 'AE' as const

export const FLYER_AE_PRINT_DIRECTORY_EMPTY = 'No AEs found.' as const
export const FLYER_AE_PRINT_DIRECTORY_NO_MATCH = 'No AEs match your search.' as const
export const FLYER_AE_PRINT_DIRECTORY_FAILED = 'Could not load the AE list.' as const
export const FLYER_AE_PRINT_PICK_AE_HINT = 'Select an AE from the list to save.' as const
export const FLYER_AE_PRINT_MANUAL_HINT =
  'Start from the details below and change anything you need.' as const
export const FLYER_AE_PRINT_TYPED_IN_HINT =
  'Type the name, number and email to print on this version.' as const
export const FLYER_AE_PRINT_MANUAL_EMPTY_HINT = 'Type at least one detail to save.' as const

export const FLYER_AE_PRINT_REQUEST_INVALID = 'Invalid AE info source.' as const
export const FLYER_AE_PRINT_AE_NOT_FOUND = 'That AE is not available to you.' as const
