/** Max AEs in the handoff `aes` claim / session cookie (aligned with CRM `MARKETING_HANDOFF_AE_CAP`). */
export const MAX_HANDOFF_AES_IN_SESSION = 30

/**
 * Compact AES-overflow phones (`loPhones` claim) kept in the session cookie.
 * Aligned with Retail `MARKETING_HANDOFF_LO_PHONES_MAX`.
 */
export const MAX_HANDOFF_LO_PHONES_IN_SESSION = 80

/** Per-field caps keep the httpOnly session JWT cookie small. */
export const HANDOFF_AE_NAME_MAX_LENGTH = 80
export const HANDOFF_AE_PHONE_MAX_LENGTH = 24
export const HANDOFF_AE_NMLS_MAX_LENGTH = 20
