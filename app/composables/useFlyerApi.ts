import { FLYER_AE_REVISION_PARAM } from '~~/shared/constants/flyerAeRevision'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeDirectoryResponse, FlyerAePrintRequest } from '~~/shared/types/flyerAePrint'
import type {
  FlyerAeRevisionSummary,
  FlyerAeVersionDetail,
  FlyerAeVersionState
} from '~~/shared/types/flyerAeRevision'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'

export type TenantFlyerRow = {
  id: string
  name: string
  categoryId?: string | null
  categoryName?: string | null
  imageUrl: string
  objectPath: string
  fileName?: string
  contentType?: string
  size?: number
  aePlacements?: FlyerAePlacement[]
  aeSource?: FlyerAeSource
  aeCurrentRevision?: number
  aeRevisions?: FlyerAeRevisionSummary[]
  /** `upload` (default) or `ai`. */
  source?: 'upload' | 'ai'
  approvalStatus?: 'pending_approval' | 'approved' | 'rejected'
  approvalSubmittedAt?: string | null
  approvalReviewedAt?: string | null
  approvalReviewedBy?: string
  approvalRejectionReason?: string
  approvalNotes?: string
  canApprove?: boolean
  createdAt?: string | null
  updatedAt?: string | null
}

type FlyerVersionResponse = { ok: boolean } & FlyerAeVersionState

/** Feature-scoped Custom Flyers HTTP client (keeps useTenantMarketingApi thin). */
export function useFlyerApi() {
  const { tenantFetchInit } = useTenantMarketingApi()

  async function fetchFlyers() {
    return $fetch<{ flyers: TenantFlyerRow[] }>(
      '/api/v1/tenant/flyers',
      tenantFetchInit()
    )
  }

  async function createFlyer(body: {
    name: string
    dataUrl: string
    categoryId?: string | null
    originalFileName?: string | null
  }) {
    return $fetch<{ ok: boolean; flyer: TenantFlyerRow }>(
      '/api/v1/tenant/flyers',
      tenantFetchInit({ method: 'POST', body, timeout: 120000 })
    )
  }

  async function deleteFlyer(flyerId: string) {
    return $fetch<{ ok: boolean }>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}`,
      tenantFetchInit({ method: 'DELETE', timeout: 60000 })
    )
  }

  /** Saves layout + whose info as a new edited version (no fields = back to the Original). */
  async function saveAePlacements(
    flyerId: string,
    placements: FlyerAePlacement[],
    source: FlyerAePrintRequest
  ) {
    return $fetch<FlyerVersionResponse>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/ae-placements`,
      tenantFetchInit({ method: 'PUT', body: { placements, source }, timeout: 60000 })
    )
  }

  /** Version Print / View use (0 = Original). */
  async function setAeCurrentRevision(flyerId: string, revision: number) {
    return $fetch<FlyerVersionResponse>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/ae-current-revision`,
      tenantFetchInit({ method: 'PUT', body: { revision }, timeout: 60000 })
    )
  }

  /** Layout + whose info of one saved version (0 = Original), to start the editor from it. */
  async function fetchAeVersion(flyerId: string, revision: number) {
    return $fetch<FlyerAeVersionDetail>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/ae-version`,
      tenantFetchInit({ query: { [FLYER_AE_REVISION_PARAM]: revision }, timeout: 60000 })
    )
  }

  async function fetchAeDirectory() {
    return $fetch<FlyerAeDirectoryResponse>(
      '/api/v1/tenant/flyers/ae-directory',
      tenantFetchInit({ timeout: 60000 })
    )
  }

  async function fetchFlyerApprovals(status: 'pending_approval' | 'rejected' = 'pending_approval') {
    return $fetch<{ flyers: TenantFlyerRow[] }>(
      '/api/v1/tenant/flyers/approvals',
      tenantFetchInit({ query: { status } })
    )
  }

  /** Pending approval count and older callers use the default queue. */
  async function fetchPendingFlyerApprovals() {
    return fetchFlyerApprovals()
  }

  async function approveFlyer(flyerId: string, notes = '') {
    return $fetch<{ ok: boolean; flyer: TenantFlyerRow }>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/approve`,
      tenantFetchInit({ method: 'POST', body: { notes } })
    )
  }

  async function rejectFlyer(flyerId: string, reason: string) {
    return $fetch<{ ok: boolean; flyer: TenantFlyerRow }>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/reject`,
      tenantFetchInit({ method: 'POST', body: { reason } })
    )
  }

  async function resubmitFlyerForApproval(flyerId: string) {
    return $fetch<{ ok: boolean }>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/resubmit-approval`,
      tenantFetchInit({ method: 'POST' })
    )
  }

  async function saveFlyerApprovalNotes(flyerId: string, notes: string) {
    return $fetch<{ ok: boolean; flyer: TenantFlyerRow }>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/approval-notes`,
      tenantFetchInit({ method: 'POST', body: { notes } })
    )
  }

  async function shareFlyerToContacts(
    flyerId: string,
    body: { contactIds: string[]; recipientListIds?: string[]; subject?: string; messageHtml?: string }
  ) {
    return $fetch<{ ok: boolean; sent: number; failed: number; errors: string[] }>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/share`,
      tenantFetchInit({ method: 'POST', body, timeout: 120000 })
    )
  }

  return {
    fetchFlyers,
    createFlyer,
    deleteFlyer,
    saveAePlacements,
    setAeCurrentRevision,
    fetchAeVersion,
    fetchAeDirectory,
    fetchFlyerApprovals,
    fetchPendingFlyerApprovals,
    approveFlyer,
    rejectFlyer,
    resubmitFlyerForApproval,
    saveFlyerApprovalNotes,
    shareFlyerToContacts
  }
}
