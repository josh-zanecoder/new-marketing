/** Whose contact info is stamped on a flyer when it is printed. */
export const FLYER_AE_PRINT_SOURCE_SELF = 'self' as const
export const FLYER_AE_PRINT_SOURCE_AE = 'ae' as const
export const FLYER_AE_PRINT_SOURCE_MANUAL = 'manual' as const

export const FLYER_AE_PRINT_SOURCES = [
  FLYER_AE_PRINT_SOURCE_SELF,
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL
] as const

export type FlyerAePrintSource = (typeof FLYER_AE_PRINT_SOURCES)[number]

export const FLYER_AE_PRINT_SOURCE_DEFAULT: FlyerAePrintSource = FLYER_AE_PRINT_SOURCE_SELF

/** Max characters per manually typed value (name / phone / email). */
export const FLYER_AE_MANUAL_VALUE_MAX_LENGTH = 120 as const

/** Max AEs returned by the print-dialog directory. */
export const FLYER_AE_DIRECTORY_LIMIT = 500 as const
