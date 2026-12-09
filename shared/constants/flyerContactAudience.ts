/** Whose contact info flyers carry: wholesale lenders print AEs, retail lenders print LOs. */
export const FLYER_CONTACT_AUDIENCE_WHOLESALE = 'wholesale' as const
export const FLYER_CONTACT_AUDIENCE_RETAIL = 'retail' as const

export type FlyerContactAudience =
  | typeof FLYER_CONTACT_AUDIENCE_WHOLESALE
  | typeof FLYER_CONTACT_AUDIENCE_RETAIL

export const FLYER_CONTACT_AUDIENCE_STATE_KEY = 'marketing-flyer-contact-audience'
