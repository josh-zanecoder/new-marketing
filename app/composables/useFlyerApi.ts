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

  async function fetchPendingFlyerApprovals() {
    return $fetch<{ flyers: TenantFlyerRow[] }>(
      '/api/v1/tenant/flyers/approvals',
      tenantFetchInit()
    )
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

  async function saveFlyerApprovalNotes(flyerId: string, notes: string) {
    return $fetch<{ ok: boolean; flyer: TenantFlyerRow }>(
      `/api/v1/tenant/flyers/${encodeURIComponent(flyerId)}/approval-notes`,
      tenantFetchInit({ method: 'POST', body: { notes } })
    )
  }

  async function shareFlyerToContacts(
    flyerId: string,
    body: { contactIds: string[]; subject?: string }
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
    fetchPendingFlyerApprovals,
    approveFlyer,
    rejectFlyer,
    saveFlyerApprovalNotes,
    shareFlyerToContacts
  }
}
