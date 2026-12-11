import {
  type UserMergeSnapshot,
  userMergeSnapshotFromContactOwnerMetadata
} from '../../../shared/utils/emailTemplateMerge'
import {
  isFirebaseTenantAuthContext,
  isTenantApiKeyAuthContext,
  tenantUserEmailFromAuth
} from '@server/tenant/registry-auth'

/**
 * Maps the current tenant session to `user.*` merge fields (sender / operator).
 * Does not query the database — reads `event.context.auth` shape only.
 */
export function tenantUserFieldsFromAuth(auth: unknown): UserMergeSnapshot | undefined {
  const out: UserMergeSnapshot = {}
  const emailFromAuth = tenantUserEmailFromAuth(auth)
  if (emailFromAuth) out.email = emailFromAuth

  if (isTenantApiKeyAuthContext(auth)) {
    const a = auth
    const raw = a as Record<string, unknown>
    const firstName = a.tenantUserFirstName || (typeof raw.firstName === 'string' ? raw.firstName : '')
    const lastName = a.tenantUserLastName || (typeof raw.lastName === 'string' ? raw.lastName : '')
    const phone = a.tenantUserPhone || (typeof raw.phone === 'string' ? raw.phone : '')
    const nmls =
      a.tenantUserNmls ||
      (typeof raw.nmls === 'string' ? raw.nmls : '') ||
      (typeof raw.tenantUserNmls === 'string' ? raw.tenantUserNmls : '')
    const crmRole =
      a.tenantUserRole
      || (typeof raw.tenantRole === 'string' ? raw.tenantRole : '')
    if (!out.email) {
      const rawEmail = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : ''
      if (rawEmail) out.email = rawEmail
    }
    if (firstName) out.firstName = firstName
    if (lastName) out.lastName = lastName
    if (phone) out.phone = phone
    if (typeof nmls === 'string' && nmls.trim()) out.nmls = nmls.trim()
    if (crmRole && crmRole !== 'tenant') out.role = crmRole
  } else if (isFirebaseTenantAuthContext(auth) && auth.email?.trim()) {
    if (!out.email) out.email = auth.email.trim().toLowerCase()
  }

  return Object.keys(out).length ? out : undefined
}

/** NMLS for a From email from Retail AES / launcher handoff (when contact metadata has none). */
export function nmlsFromHandoffLoDirectory(
  auth: unknown,
  email: string
): string {
  const emailLower = String(email ?? '')
    .trim()
    .toLowerCase()
  if (!emailLower.includes('@') || !isTenantApiKeyAuthContext(auth)) return ''
  const map = auth.handoffLoNmlsByEmail
  if (map && typeof map === 'object') {
    const fromMap = map[emailLower]
    if (typeof fromMap === 'string' && fromMap.trim()) return fromMap.trim()
  }
  const fromAes = auth.handoffAes?.find(
    (entry) => String(entry.email ?? '').trim().toLowerCase() === emailLower
  )
  if (fromAes?.nmls?.trim()) return fromAes.nmls.trim()
  // Session user: launcher NMLS from Retail licenseNumber.
  const selfEmail = String(auth.tenantUserEmail ?? '')
    .trim()
    .toLowerCase()
  if (selfEmail && selfEmail === emailLower && auth.tenantUserNmls?.trim()) {
    return auth.tenantUserNmls.trim()
  }
  return ''
}

/** Phone for a From email from Retail AES / launcher handoff (when contact metadata has none). */
export function phoneFromHandoffLoDirectory(
  auth: unknown,
  email: string
): string {
  const emailLower = String(email ?? '')
    .trim()
    .toLowerCase()
  if (!emailLower.includes('@') || !isTenantApiKeyAuthContext(auth)) return ''
  const fromAes = auth.handoffAes?.find(
    (entry) => String(entry.email ?? '').trim().toLowerCase() === emailLower
  )
  if (fromAes?.phone?.trim()) return fromAes.phone.trim()
  // Session user: launcher phone from Retail User.phone (JWT / session).
  const selfEmail = String(auth.tenantUserEmail ?? '')
    .trim()
    .toLowerCase()
  if (selfEmail && selfEmail === emailLower && auth.tenantUserPhone?.trim()) {
    return auth.tenantUserPhone.trim()
  }
  return ''
}

/** Phone + NMLS gap-fill from Retail handoff for LO email signatures. */
export function handoffLoDirectoryFieldsForEmail(
  auth: unknown,
  email: string
): { phone?: string; nmls?: string } | undefined {
  const phone = phoneFromHandoffLoDirectory(auth, email)
  const nmls = nmlsFromHandoffLoDirectory(auth, email)
  if (!phone && !nmls) return undefined
  return {
    ...(phone ? { phone } : {}),
    ...(nmls ? { nmls } : {})
  }
}

/** Prefer session fields; fill gaps from campaign snapshot (e.g. phone saved at campaign create). */
export function mergeUserSnapshotsForEmail(
  ...sources: Array<UserMergeSnapshot | null | undefined>
): UserMergeSnapshot | undefined {
  const out: UserMergeSnapshot = {}
  for (const src of sources) {
    if (!src) continue
    if (!out.firstName && src.firstName) out.firstName = src.firstName
    if (!out.lastName && src.lastName) out.lastName = src.lastName
    if (!out.email && src.email) out.email = src.email
    if (!out.phone && src.phone) out.phone = src.phone
    if (!out.role && src.role) out.role = src.role
    if (!out.nmls && src.nmls) out.nmls = src.nmls
  }
  return Object.keys(out).length ? out : undefined
}

/** CRM account owner fields synced on the contact (`metadata.ownerFirstName`, etc.). */
export function userMergeSnapshotFromContactOwner(
  contact: { metadata?: Record<string, unknown> } | null | undefined
): UserMergeSnapshot | undefined {
  return userMergeSnapshotFromContactOwnerMetadata(contact?.metadata)
}

/**
 * Account owner on the recipient contact only (for template `user.*` merge).
 * Per-variable `fallbackValue` in `email_dynamic_variables` applies when owner fields are empty.
 */
export function mergeUserSnapshotForContact(
  contact: { metadata?: Record<string, unknown> } | null | undefined
): UserMergeSnapshot | undefined {
  return userMergeSnapshotFromContactOwner(contact)
}
