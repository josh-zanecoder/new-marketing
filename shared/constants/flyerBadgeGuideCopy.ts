import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF
} from './flyerAePrintSource'

/** Client-facing explainer for the badges on flyer cards (shown on the Marketing Flyers page). */

export const FLYER_BADGE_GUIDE_TITLE = 'What do the badges on my flyers mean?' as const

export const FLYER_BADGE_GUIDE_SUBTITLE = 'Tap to see what each label on a flyer card means.' as const

export const FLYER_BADGE_GUIDE_INTRO =
  'Some flyers have your name, number and email printed on them. These badges tell you which copy you are looking at and whose details it carries.' as const

export const FLYER_BADGE_GUIDE_VERSION_HEADING = 'Top-right: which copy' as const
export const FLYER_BADGE_GUIDE_VERSION_ITEMS = [
  {
    badge: 'Original',
    meaning: 'The file exactly as it was uploaded. Nothing is added to it when you print.'
  },
  {
    badge: 'Edited v1, v2…',
    meaning:
      'A copy with name, number and email placed on it. Every save adds a new version, and your original is always kept. Print and View use the version marked “In use” in Version history.'
  }
] as const

export const FLYER_BADGE_GUIDE_SOURCE_HEADING = 'Next to the name: whose details are printed' as const
export const FLYER_BADGE_GUIDE_SOURCE_ITEMS = [
  {
    source: FLYER_AE_PRINT_SOURCE_SELF,
    badge: 'Whoever prints it',
    meaning: 'Each person who prints the flyer gets their own name, number and email on it.'
  },
  {
    source: FLYER_AE_PRINT_SOURCE_AE,
    badge: 'A specific AE: name',
    meaning: 'Everyone who prints it gets that AE’s details, no matter who is logged in.'
  },
  {
    source: FLYER_AE_PRINT_SOURCE_MANUAL,
    badge: 'Type it in: name',
    meaning: 'Everyone who prints it gets the details that were typed in when the version was saved.'
  }
] as const

export const FLYER_BADGE_GUIDE_FOOTER =
  'No second badge means no details are placed on the flyer yet. Use the Edit AE info button on the card to add them.' as const
