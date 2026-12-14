import type {
  CampaignSendRecipientReport,
  CampaignSendRecipientReportStatus,
  SendStatus
} from '~/types/campaign'
import { ADMIN_TENANT_DB_HEADER } from '~/constants/adminTenantProxy'
import type { AdvancedRecipientFiltersInitial } from '~~/shared/campaignAdvancedRecipientFilters'
import type { RegistryFilterRow } from '~/composables/useRecipientListForm'
import type {
  TenantContactLoanFile,
  TenantRecipientListDetailPayload,
  TenantRecipientListMemberRow,
  TenantRecipientListResourcePayload
} from '~/types/tenantContact'

/** Response from GET `/api/v1/tenant/campaigns/:id` */
export interface TenantCampaignDetail {
  id: string
  name: string
  sender: { name: string; email: string }
  /** `selected` = fixed LO From; missing/`contact_owner` = per-contact rewrite. */
  senderMode?: 'contact_owner' | 'selected'
  recipientsType: 'manual' | 'list'
  recipientsListId?: string
  /** Filter-built campaign: audience follows its list at send time. */
  liveListAudience?: boolean
  /** Saved filter values, present when `liveListAudience` is true. */
  advancedRecipientFilters?: AdvancedRecipientFiltersInitial
  subject: string
  /** Inbox line under the subject. */
  previewText?: string
  status: string
  /** ISO 8601 when status is `Scheduled` (or after reschedule). */
  scheduledAt?: string
  /** Server time the `recipients` list was read; sent back on save (see the campaign PUT). */
  recipientsLoadedAt?: string
  recipients: Array<{
    email: string
    contactId?: string
    name?: string
    status?: string
    sentAt?: string
    error?: string
  }>
  emailTemplate?: { name: string; html: string }
  emailTemplateId?: string
  templateHtml?: string | null
  /** `upload` = raw HTML file; `editor` = GrapesJS; `custom` = plain personal compose */
  templateHtmlSource?: 'editor' | 'upload' | 'custom'
  /** Whether the linked template is visible in Email templates / design library. */
  saveHtmlToLibrary?: boolean
  /** Present when LO recipient-lists flag is ON and a library template is linked. */
  emailTemplateApprovalStatus?: 'pending_approval' | 'approved' | 'rejected'
  emailTemplateSendable?: boolean
  emailTemplateCanApprove?: boolean
  mergeUserSnapshot?: Record<string, unknown>
  replyTo?: { email: string; name: string }
  /** Email of the user who owns the campaign. */
  ownerEmail?: string
  /** Creator id, or email when the session had no user id. */
  createdBy?: string
  createdAt: string
  updatedAt: string
}

/** @deprecated Use `TenantRecipientListResourcePayload` from `~/types/tenantContact`. */
export type TenantRecipientListResponse = TenantRecipientListResourcePayload

/** @deprecated Use `TenantRecipientListMemberRow` from `~/types/tenantContact`. */
export type TenantRecipientListMemberItem = TenantRecipientListMemberRow

/** @deprecated Use `TenantRecipientListDetailPayload` from `~/types/tenantContact`. */
export type TenantRecipientListDetailResponse = TenantRecipientListDetailPayload

export interface TenantDynamicVariableItem {
  id?: string
  key: string
  label: string
  sourceType?: 'recipient' | 'user'
  scopes?: Array<'subject' | 'body'>
  enabled?: boolean
}

export interface TenantEmailTemplateRow {
  id: string
  name: string
  htmlTemplate: string
  subject?: string
  description?: string
  categoryId?: string | null
  categoryName?: string | null
  /** False when this session cannot edit the template. Library Edit is Admin-only. */
  canEdit?: boolean
  /** False for shared company templates when the user is owner-scoped. */
  canDelete?: boolean
  createdAt?: string | null
  updatedAt?: string | null
  /** Present when LO recipient-lists flag is ON. */
  approvalStatus?: 'pending_approval' | 'approved' | 'rejected'
  approvalSubmittedAt?: string | null
  approvalReviewedAt?: string | null
  approvalReviewedBy?: string
  approvalRejectionReason?: string
  canApprove?: boolean
  createdBy?: string
  ownerEmail?: string
}

export interface TenantEmailTemplateCategoryRow {
  id: string
  name: string
  description?: string
  sortOrder?: number
  createdAt?: string | null
  updatedAt?: string | null
}

export interface TenantDashboardStats {
  totalCampaigns: number
  sentThisMonth: number
  scheduledCampaigns: number
  recipientLists: number
  contacts: number
  /** Share of sends that reached `sent` vs `failed` (excludes `pending`). Null when none finished. */
  deliveryRatePercent: number | null
  emailsDeliveredTotal: number
  emailsFailedTotal: number
  emailsPendingTotal: number
}

export interface TenantDashboardRecentCampaign {
  id: string
  name: string
  subject: string
  status: string
  scheduledAt?: string
  updatedAt: string
}

export interface TenantDashboardResponse {
  stats: TenantDashboardStats
  statusBreakdown: Record<string, number>
  recentCampaigns: TenantDashboardRecentCampaign[]
}

export type EmailMergeContextBody =
  | { campaignId: string }
  | {
      recipientsType: 'manual' | 'list'
      recipientsListId?: string
      recipientsManual?: string[]
    }

/**
 * Tenant marketing API: SSR cookie forwarding + `credentials: 'include'` on the client.
 * Pass `adminTenantDb` when an admin session should act on a specific tenant (see auth middleware).
 */
export function useTenantMarketingApi(options?: { adminTenantDb?: MaybeRef<string> }) {
  const adminTenantDb = options?.adminTenantDb ? toRef(options.adminTenantDb) : null

  function serverAuthHeaders(): { headers?: HeadersInit } {
    if (!import.meta.server) return {}
    try {
      return { headers: useRequestHeaders(['cookie']) as HeadersInit }
    } catch {
      return {}
    }
  }

  function adminProxyHeaders(): HeadersInit | undefined {
    const db = adminTenantDb?.value?.trim()
    if (!db) return undefined
    return { [ADMIN_TENANT_DB_HEADER]: db }
  }

  function tenantFetchInit(init?: Record<string, unknown>): Record<string, unknown> {
    const proxyHeaders = adminProxyHeaders()
    const serverHeaders = serverAuthHeaders().headers
    const mergedHeaders =
      proxyHeaders || serverHeaders
        ? {
            ...(typeof serverHeaders === 'object' && serverHeaders !== null ? serverHeaders : {}),
            ...(proxyHeaders ?? {})
          }
        : undefined
    return {
      credentials: 'include' as RequestCredentials,
      ...(mergedHeaders ? { headers: mergedHeaders } : {}),
      ...init
    }
  }

  async function fetchCampaignById(campaignId: string) {
    return $fetch<{ campaign: TenantCampaignDetail }>(
      `/api/v1/tenant/campaigns/${campaignId}`,
      tenantFetchInit()
    )
  }

  async function fetchEmailMergeContext(body: EmailMergeContextBody) {
    return $fetch<{ mergeRoot: Record<string, unknown> }>(
      '/api/v1/tenant/email/merge-context',
      tenantFetchInit({ method: 'POST', body })
    )
  }

  async function fetchEmailMergeContextOrEmpty(body: EmailMergeContextBody): Promise<Record<string, unknown>> {
    try {
      const r = await fetchEmailMergeContext(body)
      return r.mergeRoot ?? {}
    } catch {
      return {}
    }
  }

  /** Live LO signature permission + template (for campaign previews). */
  async function fetchLoEmailSignatureConfig() {
    return $fetch<{
      ok: true
      allowTenantLoEmailSignature: boolean
      loEmailSignatureHtml: string | null
      defaultHtml: string
      effectiveHtml: string
    }>('/api/v1/tenant/lo-email-signature', tenantFetchInit())
  }

  async function fetchRecipientListResource(opts?: { scope?: 'index' | 'form' }) {
    const scope = opts?.scope
    return $fetch<TenantRecipientListResponse>(
      '/api/v1/tenant/recipient-list',
      tenantFetchInit(scope ? { query: { scope } } : undefined)
    )
  }

  async function fetchRecipientListById(listId: string, opts?: { page?: number; limit?: number }) {
    const limit = Math.min(100, Math.max(1, opts?.limit ?? 50))
    const page = Math.max(1, opts?.page ?? 1)
    return $fetch<TenantRecipientListDetailResponse>(
      `/api/v1/tenant/recipient-list/${encodeURIComponent(listId)}`,
      tenantFetchInit({ query: { page, limit } })
    )
  }

  /** Advanced Recipient Filtering: count + sample for a filter body (no list created). */
  async function previewRecipientFilters(body: Record<string, unknown>) {
    return $fetch<{
      total: number
      page: number
      limit: number
      contacts: {
        id: string
        email: string
        name: string
        status: string
        city: string
        state: string
        address?: string
        loanNumber?: string
        applicationNumber?: string
        loanFiles?: TenantContactLoanFile[]
      }[]
    }>(
      '/api/v1/tenant/recipient-list/preview',
      tenantFetchInit({ method: 'POST', body, timeout: 20000 })
    )
  }

  /** Advanced Recipient Filtering pickers: loan officers + borrower statuses on this tenant's contacts. */
  async function fetchAdvancedAudienceOptions(q = '') {
    return $fetch<{
      loanOfficers: { email: string; name: string }[]
      statuses: {
        value: string
        label: string
        count: number
        /** Specific LendingQB statuses inside this group (only with the toggle ON). */
        children?: { value: string; label: string; count: number }[]
      }[]
      /** `lendingqb` when the tenant's LendingQB loan-status toggle drives the categories. */
      source?: 'lendingqb' | 'borrower-status'
      /** LendingQB statuses that match no category (only with the toggle ON). */
      unmappedLoanStatuses?: { status: string; count: number }[]
    }>('/api/v1/tenant/recipient-list/audience-options', {
      ...tenantFetchInit(),
      query: { q: q.trim() || undefined }
    })
  }

  /** Advanced Recipient Filtering: standard contact fields (state, city, ZIP, …) for one contact type. */
  async function fetchAdvancedBuiltinFilters(audience: string) {
    return $fetch<{ filters: RegistryFilterRow[] }>(
      '/api/v1/tenant/recipient-list/builtin-filters',
      { ...tenantFetchInit(), query: { audience } }
    )
  }

  /** Advanced Recipient Filtering: emails to pick from for "Specific email". */
  async function fetchAdvancedEmailOptions(audience: string, q = '') {
    return $fetch<{ emails: { email: string; name: string }[] }>(
      '/api/v1/tenant/recipient-list/email-options',
      { ...tenantFetchInit(), query: { audience, q } }
    )
  }

  async function removeRecipientListMember(listId: string, contactId: string) {
    return $fetch<{ ok: boolean; removed: boolean; contactId: string; listId: string }>(
      `/api/v1/tenant/recipient-list/${encodeURIComponent(listId)}/members/${encodeURIComponent(contactId)}`,
      tenantFetchInit({ method: 'DELETE', timeout: 30000 })
    )
  }

  /** LO recipient-list flag path only — soft-remove many members in one request. */
  async function bulkRemoveRecipientListMembers(listId: string, contactIds: string[]) {
    return $fetch<{
      ok: boolean
      removedCount: number
      contactIds: string[]
      listId: string
    }>(
      `/api/v1/tenant/recipient-list/${encodeURIComponent(listId)}/members/bulk-remove`,
      tenantFetchInit({
        method: 'POST',
        body: { contactIds },
        timeout: 60000
      })
    )
  }

  async function restoreRecipientListMember(listId: string, contactId: string) {
    return $fetch<{ ok: boolean; restored: boolean; contactId: string; listId: string }>(
      `/api/v1/tenant/recipient-list/${encodeURIComponent(listId)}/members/${encodeURIComponent(contactId)}/restore`,
      tenantFetchInit({ method: 'POST', timeout: 30000 })
    )
  }

  async function fetchDynamicVariables() {
    return $fetch<{ variables?: TenantDynamicVariableItem[] }>(
      '/api/v1/tenant/dynamic-variables',
      tenantFetchInit()
    )
  }

  async function createContact(body: {
    firstName?: string
    lastName?: string
    email: string
    phone?: string
    company?: string
    contactType?: string | string[]
    channel?: string
    status?: string
    stage?: string
    address?: {
      street?: string
      unit?: string
      city?: string
      state?: string
      zip?: string
      county?: string
    }
  }) {
    return $fetch<{ ok: boolean; contact: { id: string; firstName: string; lastName: string; email: string } }>(
      '/api/v1/tenant/contacts',
      tenantFetchInit({ method: 'POST', body, timeout: 30000 })
    )
  }

  /** Needs the superadmin "Add contact types" permission; the server rejects it otherwise. */
  async function createContactType(label: string) {
    return $fetch<{
      ok: boolean
      contactType: { key: string; label: string; sortOrder: number; enabled: boolean }
    }>('/api/v1/tenant/contact-types', tenantFetchInit({ method: 'POST', body: { label }, timeout: 30000 }))
  }

  async function updateContact(
    contactId: string,
    body: {
      firstName?: string
      lastName?: string
      email: string
      phone?: string
      company?: string
      contactType?: string | string[]
      channel?: string
      status?: string
      stage?: string
      address?: {
        street?: string
        unit?: string
        city?: string
        state?: string
        zip?: string
        county?: string
      }
    }
  ) {
    return $fetch<{ ok: boolean; contact: { id: string; firstName: string; lastName: string; email: string } }>(
      `/api/v1/tenant/contacts/${encodeURIComponent(contactId)}`,
      tenantFetchInit({ method: 'PATCH', body, timeout: 30000 })
    )
  }

  async function fetchEmailTemplates() {
    return $fetch<{ templates: TenantEmailTemplateRow[] }>(
      '/api/v1/tenant/email-templates',
      tenantFetchInit()
    )
  }

  async function fetchEmailTemplateById(templateId: string) {
    return $fetch<{ template: TenantEmailTemplateRow & { htmlSource?: 'editor' | 'upload' } }>(
      `/api/v1/tenant/email-templates/${encodeURIComponent(templateId)}`,
      tenantFetchInit()
    )
  }

  async function createEmailTemplate(body: {
    name: string
    subject: string
    htmlTemplate: string
    description?: string
    htmlSource?: 'editor' | 'upload'
    saveToLibrary?: boolean
    categoryId?: string | null
  }) {
    // Longer timeout when LO Lists flag hosts images on save; flag-off saves are unchanged/fast.
    return $fetch<{
      ok: boolean
      template: TenantEmailTemplateRow
      imagesHostedCount?: number
      imagesSkippedRemoteCount?: number
      imagesSkippedUnsupportedCount?: number
    }>(
      '/api/v1/tenant/email-templates',
      tenantFetchInit({ method: 'POST', body, timeout: 120000 })
    )
  }

  async function updateEmailTemplate(
    templateId: string,
    body: {
      name?: string
      subject?: string
      htmlTemplate?: string
      description?: string
      htmlSource?: 'editor' | 'upload'
      saveToLibrary?: boolean
      categoryId?: string | null
    }
  ) {
    return $fetch<{
      ok: boolean
      template: TenantEmailTemplateRow
      imagesHostedCount?: number
      imagesSkippedRemoteCount?: number
      imagesSkippedUnsupportedCount?: number
    }>(
      `/api/v1/tenant/email-templates/${encodeURIComponent(templateId)}`,
      tenantFetchInit({ method: 'PUT', body, timeout: 120000 })
    )
  }

  async function deleteEmailTemplate(templateId: string) {
    return $fetch<{ ok: boolean; alreadyDeleted: boolean }>(
      `/api/v1/tenant/email-templates/${encodeURIComponent(templateId)}`,
      tenantFetchInit({ method: 'DELETE', timeout: 30000 })
    )
  }

  async function fetchPendingEmailTemplateApprovals() {
    return $fetch<{ templates: TenantEmailTemplateRow[] }>(
      '/api/v1/tenant/email-templates/approvals',
      tenantFetchInit()
    )
  }

  async function approveEmailTemplate(templateId: string) {
    return $fetch<{ ok: boolean; template: TenantEmailTemplateRow }>(
      `/api/v1/tenant/email-templates/${encodeURIComponent(templateId)}/approve`,
      tenantFetchInit({ method: 'POST', timeout: 30000 })
    )
  }

  async function rejectEmailTemplate(templateId: string, reason?: string) {
    return $fetch<{ ok: boolean; template: TenantEmailTemplateRow }>(
      `/api/v1/tenant/email-templates/${encodeURIComponent(templateId)}/reject`,
      tenantFetchInit({
        method: 'POST',
        body: reason?.trim() ? { reason: reason.trim() } : {},
        timeout: 30000
      })
    )
  }

  async function fetchEmailTemplateCategories() {
    return $fetch<{ categories: TenantEmailTemplateCategoryRow[] }>(
      '/api/v1/tenant/email-template-categories',
      tenantFetchInit()
    )
  }

  async function createEmailTemplateCategory(body: {
    name: string
    description?: string
    sortOrder?: number
  }) {
    return $fetch<{ ok: boolean; category: TenantEmailTemplateCategoryRow }>(
      '/api/v1/tenant/email-template-categories',
      tenantFetchInit({ method: 'POST', body, timeout: 30000 })
    )
  }

  async function updateEmailTemplateCategory(
    categoryId: string,
    body: { name?: string; description?: string; sortOrder?: number }
  ) {
    return $fetch<{ ok: boolean; category: TenantEmailTemplateCategoryRow }>(
      `/api/v1/tenant/email-template-categories/${encodeURIComponent(categoryId)}`,
      tenantFetchInit({ method: 'PUT', body, timeout: 30000 })
    )
  }

  async function deleteEmailTemplateCategory(categoryId: string) {
    return $fetch<{ ok: boolean; templatesCleared: number }>(
      `/api/v1/tenant/email-template-categories/${encodeURIComponent(categoryId)}`,
      tenantFetchInit({ method: 'DELETE', timeout: 30000 })
    )
  }

  async function fetchTenantMe() {
    return $fetch<unknown>('/api/v1/tenant/me', tenantFetchInit())
  }

  async function fetchCampaignSenderCandidates(q = '') {
    return $fetch<{
      candidates: Array<{
        email: string
        firstName: string
        lastName: string
        displayName: string
        avatarUrl: string
      }>
    }>('/api/v1/tenant/campaign-sender-candidates', {
      ...tenantFetchInit(),
      query: { q: q.trim() || undefined, limit: 12 }
    })
  }

  async function fetchDashboard() {
    return $fetch<TenantDashboardResponse>('/api/v1/tenant/dashboard', tenantFetchInit())
  }

  async function fetchSendCampaignStatus(campaignId: string) {
    return $fetch<SendStatus>(`/api/v1/tenant/send-campaign/status/${campaignId}`, {
      timeout: 60000,
      ...tenantFetchInit()
    })
  }

  async function fetchCampaignSendRecipients(
    campaignId: string,
    opts?: {
      status?: CampaignSendRecipientReportStatus
      page?: number
      limit?: number
      search?: string
    }
  ) {
    const limit = Math.min(100, Math.max(1, opts?.limit ?? 50))
    const page = Math.max(1, opts?.page ?? 1)
    return $fetch<CampaignSendRecipientReport>(
      `/api/v1/tenant/send-campaign/recipients/${encodeURIComponent(campaignId)}`,
      tenantFetchInit({
        query: {
          status: opts?.status ?? 'all',
          page,
          limit,
          ...(opts?.search?.trim() ? { search: opts.search.trim() } : {})
        },
        timeout: 60000
      })
    )
  }

  async function createCampaign(body: Record<string, unknown>) {
    return $fetch<{ id: string }>('/api/v1/tenant/campaigns', tenantFetchInit({ method: 'POST', body }))
  }

  async function updateCampaign(campaignId: string, body: Record<string, unknown>) {
    return $fetch(`/api/v1/tenant/campaigns/${campaignId}`, tenantFetchInit({ method: 'PUT', body }))
  }

  async function scheduleCampaignSend(campaignId: string, scheduledAt: string) {
    return $fetch<{
      ok: boolean
      campaignId: string
      scheduledAt: string
      rescheduled?: boolean
    }>('/api/v1/tenant/send-campaign/schedule', tenantFetchInit({
      method: 'POST',
      body: { campaignId, scheduledAt },
      timeout: 30000
    }))
  }

  async function unscheduleCampaignSend(campaignId: string) {
    return $fetch<{ ok: boolean; campaignId: string }>(
      `/api/v1/tenant/send-campaign/schedule/${campaignId}`,
      tenantFetchInit({ method: 'DELETE', timeout: 15000 })
    )
  }

  async function pauseCampaignSend(campaignId: string) {
    return $fetch<{
      ok: boolean
      campaignId: string
      status: string
      pending: number
      sent: number
      failed: number
    }>('/api/v1/tenant/send-campaign/pause', tenantFetchInit({
      method: 'POST',
      body: { campaignId },
      timeout: 30000
    }))
  }

  async function stopCampaignSend(campaignId: string) {
    return $fetch<{
      ok: boolean
      campaignId: string
      status: string
      pending: number
      sent: number
      failed: number
    }>('/api/v1/tenant/send-campaign/stop', tenantFetchInit({
      method: 'POST',
      body: { campaignId },
      timeout: 30000
    }))
  }

  async function stopAllCampaignSends() {
    return $fetch<{
      ok: boolean
      halted: Array<{
        campaignId: string
        status: string
        pending: number
        sent: number
        failed: number
      }>
    }>('/api/v1/tenant/send-campaign/stop-all', tenantFetchInit({
      method: 'POST',
      timeout: 60000
    }))
  }

  async function resumeCampaignSend(campaignId: string) {
    return $fetch<{
      ok: boolean
      total: number
      queued: number
      sent: number
      failed: number
      pending: number
      sendRunId: string
      resumed?: boolean
    }>('/api/v1/tenant/send-campaign/resume', tenantFetchInit({
      method: 'POST',
      body: { campaignId },
      timeout: 30000
    }))
  }

  async function restartCampaignSend(campaignId: string) {
    return $fetch<{
      ok: boolean
      total: number
      queued: number
      sent: number
      failed: number
      pending: number
      sendRunId: string
      resumed?: boolean
    }>('/api/v1/tenant/send-campaign/restart', tenantFetchInit({
      method: 'POST',
      body: { campaignId },
      timeout: 30000
    }))
  }

  async function abortCampaignRecipients(campaignId: string, emails: string[]) {
    return $fetch<{
      ok: boolean
      campaignId: string
      aborted: number
      skipped: number
      notFound: number
      pending: number
      sent: number
      failed: number
    }>('/api/v1/tenant/send-campaign/recipients/abort', tenantFetchInit({
      method: 'POST',
      body: { campaignId, emails },
      timeout: 30000
    }))
  }

  async function sendTestEmail(body: {
    recipient: string
    campaignId?: string
    subject?: string
    previewText?: string
    senderName?: string
    senderEmail?: string
    senderMode?: string
    templateHtml?: string
    templateHtmlSource?: 'editor' | 'upload'
    recipientsType?: 'list' | 'manual'
    recipientsListId?: string
    recipientsManual?: string[]
  }) {
    return $fetch<{ ok: boolean; messageId?: string }>(
      '/api/v1/tenant/send-campaign/test-email',
      tenantFetchInit({ method: 'POST', body, timeout: 30000 })
    )
  }

  /** Compress client-side, then host on GCS under tenant + recipient-list (or `no-list`) folders. */
  async function uploadCustomMarketingImage(body: {
    dataUrl: string
    recipientListId?: string
  }) {
    return $fetch<{ ok: boolean; url: string; objectPath: string }>(
      '/api/v1/tenant/custom-marketing/images',
      tenantFetchInit({ method: 'POST', body, timeout: 60000 })
    )
  }

  /** Images already uploaded for email templates (Insert image permission). */
  async function fetchEmailTemplateImages() {
    return $fetch<{
      ok: boolean
      items: Array<{
        id: string
        url: string
        objectPath: string
        fileName: string
        contentType: string
        size: number
        createdAt: string
        canDelete?: boolean
      }>
      total: number
    }>('/api/v1/tenant/email-templates/images', tenantFetchInit({ timeout: 60000 }))
  }

  /** Delete one uploaded template image. 409 when a template or campaign still uses it. */
  async function deleteEmailTemplateImage(objectPath: string) {
    return $fetch<{ ok: boolean; deleted: string }>(
      '/api/v1/tenant/email-templates/images',
      tenantFetchInit({ method: 'DELETE', body: { objectPath }, timeout: 60000 })
    )
  }

  /** Host an image for HTML email templates; returns public HTTPS URL for img src. */
  async function uploadEmailTemplateImage(body: { dataUrl: string }) {
    return $fetch<{ ok: boolean; url: string; objectPath: string }>(
      '/api/v1/tenant/email-templates/images',
      tenantFetchInit({ method: 'POST', body, timeout: 60000 })
    )
  }

  /** LO-flag Images gallery — list hosted tenant images (HTTPS URLs). */
  async function fetchTenantHostedImages() {
    return $fetch<{
      ok: boolean
      items: Array<{
        id: string
        url: string
        objectPath: string
        fileName: string
        contentType: string
        size: number
        createdAt: string
      }>
      total: number
    }>('/api/v1/tenant/images', tenantFetchInit({ timeout: 60000 }))
  }

  /** LO-flag Images gallery — upload into `library/` and return public HTTPS URL. */
  async function uploadTenantHostedImage(body: { dataUrl: string }) {
    return $fetch<{ ok: boolean; url: string; objectPath: string; id: string }>(
      '/api/v1/tenant/images',
      tenantFetchInit({ method: 'POST', body, timeout: 60000 })
    )
  }

  /** LO-flag Images gallery — delete one or more hosted objects. */
  async function deleteTenantHostedImages(objectPaths: string[]) {
    return $fetch<{
      ok: boolean
      deletedCount: number
      deleted: string[]
      skipped: string[]
    }>('/api/v1/tenant/images', {
      ...tenantFetchInit({
        method: 'DELETE',
        body: { objectPaths },
        timeout: 60000
      })
    })
  }

  return {
    serverAuthHeaders,
    tenantFetchInit,
    fetchCampaignById,
    fetchEmailMergeContext,
    fetchEmailMergeContextOrEmpty,
    fetchLoEmailSignatureConfig,
    fetchRecipientListResource,
    fetchRecipientListById,
    previewRecipientFilters,
    fetchAdvancedAudienceOptions,
    fetchAdvancedBuiltinFilters,
    fetchAdvancedEmailOptions,
    removeRecipientListMember,
    bulkRemoveRecipientListMembers,
    restoreRecipientListMember,
    fetchDynamicVariables,
    createContact,
    createContactType,
    updateContact,
    fetchEmailTemplates,
    fetchEmailTemplateById,
    createEmailTemplate,
    updateEmailTemplate,
    deleteEmailTemplate,
    fetchPendingEmailTemplateApprovals,
    approveEmailTemplate,
    rejectEmailTemplate,
    fetchEmailTemplateCategories,
    createEmailTemplateCategory,
    updateEmailTemplateCategory,
    deleteEmailTemplateCategory,
    fetchTenantMe,
    fetchCampaignSenderCandidates,
    fetchDashboard,
    fetchSendCampaignStatus,
    fetchCampaignSendRecipients,
    createCampaign,
    updateCampaign,
    scheduleCampaignSend,
    unscheduleCampaignSend,
    pauseCampaignSend,
    stopCampaignSend,
    stopAllCampaignSends,
    resumeCampaignSend,
    restartCampaignSend,
    abortCampaignRecipients,
    sendTestEmail,
    uploadCustomMarketingImage,
    fetchEmailTemplateImages,
    uploadEmailTemplateImage,
    deleteEmailTemplateImage,
    fetchTenantHostedImages,
    uploadTenantHostedImage,
    deleteTenantHostedImages
  }
}
