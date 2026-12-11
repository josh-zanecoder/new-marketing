import {
  AI_FLYER_APPROVAL_APPROVED,
  AI_FLYER_APPROVAL_PENDING,
  AI_FLYER_APPROVAL_REJECTED,
  isAiFlyerApprovalStatus,
  resolveAiFlyerApprovalStatus,
  type AiFlyerApprovalStatus
} from '~~/shared/aiFlyerApproval'
import { FLYER_APPROVE_FORBIDDEN_MESSAGE } from '~~/shared/constants/flyerApprovalCopy'
import { normalizeFlyerApprovalNotes } from '~~/shared/utils/normalizeFlyerApprovalNotes'
import { parseAllowTenantRequireAiFlyerApproval } from '~~/shared/allowTenantRequireAiFlyerApproval'
import { resolveMarketingFlyersAccess } from '~~/shared/utils/marketingFlyersAccess'
import {
  isRegisteredTenantAuthContext,
  isTenantApiKeyAuthContext,
  tenantCreatedByFromAuth,
  tenantUserEmailFromAuth,
  type RegisteredTenantAuthContext
} from '@server/tenant/registry-auth'
import { getRegistryConnection } from '@server/lib/mongoose'

/** Approval workflow only when Superadmin require-AI-flyer-approval flag is on the session. */
export function isAiFlyerApprovalEnabled(auth: unknown): boolean {
  return (
    isTenantApiKeyAuthContext(auth) && auth.allowTenantRequireAiFlyerApproval === true
  )
}

function tenantUserRoleFromAuth(auth: unknown): string {
  if (!isTenantApiKeyAuthContext(auth)) return ''
  return typeof auth.tenantUserRole === 'string' ? auth.tenantUserRole.trim() : ''
}

function canApproveFlyersFromAuth(auth: unknown): boolean {
  if (!isAiFlyerApprovalEnabled(auth)) return false
  if (!isTenantApiKeyAuthContext(auth)) return false
  const hasCodes = auth.permissions !== undefined
  return resolveMarketingFlyersAccess({
    hasCrmPermissionSnapshot: true,
    permissions: hasCodes ? auth.permissions : undefined,
    tenantUserRole: tenantUserRoleFromAuth(auth)
  }).canApproveFlyers
}

export type FlyerApprovalWriteFields = {
  approvalStatus?: AiFlyerApprovalStatus
  approvalSubmittedAt?: Date | null
  approvalReviewedAt?: Date | null
  approvalReviewedBy?: string
  approvalRejectionReason?: string
  approvalNotes?: string
}

/** Stamp pending on AI create / revise when flag is ON. */
export function flyerApprovalFieldsOnAiMutation(auth: unknown): Partial<FlyerApprovalWriteFields> {
  if (!isAiFlyerApprovalEnabled(auth)) return {}
  return {
    approvalStatus: AI_FLYER_APPROVAL_PENDING,
    approvalSubmittedAt: new Date(),
    approvalReviewedAt: null,
    approvalReviewedBy: '',
    approvalRejectionReason: '',
    approvalNotes: ''
  }
}

export type FlyerApprovalApiPayload = {
  approvalStatus: AiFlyerApprovalStatus
  approvalSubmittedAt: string | null
  approvalReviewedAt: string | null
  approvalReviewedBy: string
  approvalRejectionReason: string
  approvalNotes: string
  canApprove: boolean
}

export function flyerApprovalApiPayload(
  doc: {
    approvalStatus?: unknown
    approvalSubmittedAt?: Date | string | null
    approvalReviewedAt?: Date | string | null
    approvalReviewedBy?: string | null
    approvalRejectionReason?: string | null
    approvalNotes?: string | null
  } | null | undefined,
  auth: unknown
): FlyerApprovalApiPayload | null {
  if (!isAiFlyerApprovalEnabled(auth)) return null

  const toIso = (v: Date | string | null | undefined): string | null => {
    if (!v) return null
    if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString()
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  }

  return {
    approvalStatus: resolveAiFlyerApprovalStatus(doc?.approvalStatus),
    approvalSubmittedAt: toIso(doc?.approvalSubmittedAt ?? null),
    approvalReviewedAt: toIso(doc?.approvalReviewedAt ?? null),
    approvalReviewedBy: String(doc?.approvalReviewedBy ?? '').trim(),
    approvalRejectionReason: String(doc?.approvalRejectionReason ?? '').trim(),
    approvalNotes: String(doc?.approvalNotes ?? '').trim(),
    canApprove: canApproveFlyersFromAuth(auth)
  }
}

export function canApproveFlyers(auth: unknown): boolean {
  return canApproveFlyersFromAuth(auth)
}

export function flyerLibraryExcludePendingFilter(
  auth: unknown
): { approvalStatus: { $ne: typeof AI_FLYER_APPROVAL_PENDING } } | null {
  if (!canApproveFlyers(auth)) return null
  return { approvalStatus: { $ne: AI_FLYER_APPROVAL_PENDING } }
}

function flyerApprovalReviewerStamp(auth: unknown): {
  approvalReviewedBy: string
  approvalReviewedAt: Date
} {
  const by =
    tenantCreatedByFromAuth(auth) ||
    tenantUserEmailFromAuth(auth) ||
    ''
  return {
    approvalReviewedBy: by,
    approvalReviewedAt: new Date()
  }
}

export async function requireFlyerApprover(
  event: { context: { auth?: unknown } },
  message = FLYER_APPROVE_FORBIDDEN_MESSAGE
): Promise<{ auth: RegisteredTenantAuthContext }> {
  const auth = event.context.auth
  if (!isRegisteredTenantAuthContext(auth)) {
    throw createError({ statusCode: 403, message: 'Missing or invalid tenant context' })
  }

  let gatedAuth: unknown = auth
  if (
    isTenantApiKeyAuthContext(auth) &&
    auth.allowTenantRequireAiFlyerApproval !== true
  ) {
    const registry = await getRegistryConnection()
    const regDoc = await registry.collection('clients').findOne(
      { dbName: auth.dbName },
      { projection: { allowTenantRequireAiFlyerApproval: 1 } }
    )
    if (!parseAllowTenantRequireAiFlyerApproval(regDoc?.allowTenantRequireAiFlyerApproval)) {
      throw createError({
        statusCode: 403,
        message: 'AI flyer approval is disabled for this tenant'
      })
    }
    gatedAuth = { ...auth, allowTenantRequireAiFlyerApproval: true as const }
  } else if (!isAiFlyerApprovalEnabled(auth)) {
    throw createError({
      statusCode: 403,
      message: 'AI flyer approval is disabled for this tenant'
    })
  }

  if (!canApproveFlyers(gatedAuth)) {
    throw createError({ statusCode: 403, message })
  }

  return { auth: gatedAuth as RegisteredTenantAuthContext }
}

export function flyerApprovalFieldsOnApprove(
  auth: unknown,
  notes: string = ''
): FlyerApprovalWriteFields {
  const reviewer = flyerApprovalReviewerStamp(auth)
  const normalizedNotes = normalizeFlyerApprovalNotes(notes)
  return {
    approvalStatus: AI_FLYER_APPROVAL_APPROVED,
    approvalReviewedAt: reviewer.approvalReviewedAt,
    approvalReviewedBy: reviewer.approvalReviewedBy,
    approvalRejectionReason: '',
    approvalNotes: normalizedNotes
  }
}

export function flyerApprovalFieldsOnReject(
  auth: unknown,
  reason: string
): FlyerApprovalWriteFields {
  const reviewer = flyerApprovalReviewerStamp(auth)
  const normalizedReason = normalizeFlyerApprovalNotes(reason)
  return {
    approvalStatus: AI_FLYER_APPROVAL_REJECTED,
    approvalReviewedAt: reviewer.approvalReviewedAt,
    approvalReviewedBy: reviewer.approvalReviewedBy,
    approvalRejectionReason: normalizedReason,
    // Keep the same text on approvalNotes so creators see feedback without reject-only field.
    approvalNotes: normalizedReason
  }
}

/** Put a rejected flyer back into the approver queue as a fresh review. */
export function flyerApprovalFieldsOnResubmit(): FlyerApprovalWriteFields {
  return {
    approvalStatus: AI_FLYER_APPROVAL_PENDING,
    approvalSubmittedAt: new Date(),
    approvalReviewedAt: null,
    approvalReviewedBy: '',
    approvalRejectionReason: '',
    approvalNotes: ''
  }
}

/**
 * Save approver notes without changing status (e.g. while still pending).
 */
export function flyerApprovalFieldsOnNotesOnly(
  auth: unknown,
  notes: string
): FlyerApprovalWriteFields {
  const reviewer = flyerApprovalReviewerStamp(auth)
  return {
    approvalNotes: normalizeFlyerApprovalNotes(notes),
    approvalReviewedAt: reviewer.approvalReviewedAt,
    approvalReviewedBy: reviewer.approvalReviewedBy
  }
}

export function assertAiFlyerApprovalStatus(value: unknown): AiFlyerApprovalStatus {
  if (!isAiFlyerApprovalStatus(value)) {
    throw createError({ statusCode: 400, message: 'Invalid approval status' })
  }
  return value
}
