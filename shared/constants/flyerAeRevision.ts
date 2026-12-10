/** Version number of the untouched upload (no AE info stamped). Saved edits are 1, 2, 3… */
export const FLYER_AE_REVISION_ORIGINAL = 0 as const

/** Oldest edited versions are dropped past this many (the Original is never dropped). */
export const FLYER_AE_REVISION_MAX = 50 as const

/** `GET …/print?revision=n` query key and `POST …/print` body key. */
export const FLYER_AE_REVISION_PARAM = 'revision' as const

export const FLYER_AE_REVISION_INVALID_MESSAGE = 'Version must be a whole number.' as const
export const FLYER_AE_REVISION_NOT_FOUND_MESSAGE = 'That version of the flyer no longer exists.' as const
