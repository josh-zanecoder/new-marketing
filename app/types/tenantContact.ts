/**
 * Tenant contact shapes returned by marketing APIs (JSON).
 * `ContactKind` is a tenant `contact_types` key string (see `@server/types/tenant/contact.model`).
 */
import type { ContactKind, ContactProfile } from '@server/types/tenant/contact.model'

export type { ContactKind, ContactProfile }

/** Registry option from `contact_types` (GET contacts / recipient-list). */
export interface TenantContactTypeOption {
  key: string
  label: string
  sortOrder: number
  enabled?: boolean
}

/** GET `/api/v1/tenant/contacts` — one row. */
export interface TenantContactListRow {
  id: string
  externalId: string
  source: string
  contactType: string[]
  contactTypeLabels: string[]
  /** Label for the first type key (single-chip fallback). */
  primaryTypeLabel: string
  firstName: string
  lastName: string
  name: string
  email: string
  phone: string
  company: string
  channel: string
  ownerEmail?: string
  /** Prospect heat from CRM (`HOT`, `WARM`, `COLD`). Empty when the contact has none. */
  priority?: string
  /** Member broker roles from CRM, comma-separated when there is more than one. */
  brokerRole?: string
  /** LendingQB loan status (exact value from LOS); populated when LendingQB integration is ON. */
  loanStatus?: string
  /** Mapped marketing category key for `loanStatus`, or null when unmapped / absent. */
  loanStatusCategory?: string | null
  /** Display label for `loanStatusCategory` (empty when unmapped / absent). */
  loanStatusCategoryLabel?: string
  /** ISO timestamp when `loanStatus` was last updated. */
  loanStatusUpdatedAt?: string | null
  is_unsubscribe: boolean
  address: {
    street: string
    unit: string
    city: string
    state: string
    zip: string
    county: string
  }
  /** Subject-property address of the loan file that produced `loanStatus`. */
  loanPropertyAddress?: {
    street: string
    city: string
    state: string
    zip: string
  }
  /** Loan number of the loan file behind `loanStatus` (Retail Origination). */
  loanNumber?: string
  /** Retail loan application number (`APP…`). Shown as "Loan application" when there is no loan status. */
  applicationNumber?: string
  /** Every loan file of the contact, the one behind `loanStatus` first. */
  loanFiles?: TenantContactLoanFile[]
  /** Present when contact is a partner with retail type / subtype keys. */
  contactProfile?: ContactProfile | null
  createdAt: string | null
  updatedAt: string | null
}

/** One loan file of a borrower contact (tooltip rows and the "+N" count). */
export interface TenantContactLoanFile {
  loanNumber: string
  status: string
  address: { street: string; city: string; state: string; zip: string }
}

/** GET `/api/v1/tenant/contacts/:id` — full contact for detail view. */
export interface TenantContactDetail extends TenantContactListRow {
  status: string
  stage: string
  metadata: Record<string, unknown>
  deletedAt: string | null
}

/** GET `/api/v1/tenant/contacts/:id` response body. */
export interface TenantContactDetailPayload {
  contact: TenantContactDetail
}

/** GET `/api/v1/tenant/contacts` response body. */
export interface TenantContactsListPayload {
  contacts: TenantContactListRow[]
  contactTypes?: TenantContactTypeOption[]
  total: number
  truncated: boolean
  /** True when the tenant's LendingQB loan-status integration toggle is ON. */
  lendingQbEnabled?: boolean
}

/** Contact row from GET `/api/v1/tenant/recipient-list` (picker / catalog). */
export interface TenantRecipientListCatalogContact {
  id: string
  name?: string
  email?: string
  company?: string
  contactType?: string[]
  contactProfile?: ContactProfile | null
}

/** GET `/api/v1/tenant/recipient-list/:id` — one member row. */
export interface TenantRecipientListMemberRow {
  id: string
  firstName: string
  lastName: string
  name: string
  email: string
  phone: string
  contactType?: string[]
  company: string
  channel: string
  source: string
  address: Record<string, unknown>
  contactProfile?: ContactProfile | null
}

/** GET `/api/v1/tenant/recipient-list` resource wrapper (lists + contacts catalog). */
export interface TenantRecipientListResourcePayload {
  lists?: Array<{ id: string; name: string; memberCount?: number }>
  contacts?: TenantRecipientListCatalogContact[]
  contactsTruncated?: boolean
  /** Counts per `contactType` key (union of registry types, filters, and distinct contact values). */
  contactCounts?: Record<string, number>
  contactTypes?: TenantContactTypeOption[]
}

export interface TenantRecipientListCriterion {
  property: string
  value: string
}

export interface TenantRecipientListFilterRow {
  recipientFilterId: string
  listPropertyValue: string
}

/** List header from GET `/api/v1/tenant/recipient-list/:id`. */
export interface TenantRecipientListDetailList {
  id: string
  name: string
  listType: string
  audience: string
  filters: TenantRecipientListCriterion[]
  filterMode?: 'and' | 'or'
  criterionJoins?: ('and' | 'or')[]
  criteriaChain?: {
    rows: TenantRecipientListCriterion[]
    joins: ('and' | 'or')[] | null
  } | null
  filterRows?: TenantRecipientListFilterRow[]
  filterGroups?: {
    rows: TenantRecipientListFilterRow[]
    joins: ('and' | 'or')[]
  }[]
  groupJoins?: ('and' | 'or')[]
  filterGroupChain?: {
    groups: {
      rows: TenantRecipientListCriterion[]
      joins: ('and' | 'or')[]
    }[]
    groupJoins: ('and' | 'or')[]
  } | null
  membershipScope?: 'tenant' | 'owner_emails'
  membershipOwnerEmails?: string[]
  associatedLoanOfficerEmail?: string
  associatedLoanOfficerName?: string
  /** Soft-excluded contact ids (unchecked borrowers on LO lists). */
  excludedContactIds?: string[]
  createdAt: string | null
  updatedAt: string | null
}

/** GET `/api/v1/tenant/recipient-list/:id` — full response. */
export interface TenantRecipientListDetailPayload {
  list: TenantRecipientListDetailList
  members: {
    items: TenantRecipientListMemberRow[]
    total: number
    page: number
    pageSize: number
    totalPages: number
  }
  /** Soft-removed recipients (excluded from active list; restorable). */
  removedMembers?: {
    items: TenantRecipientListMemberRow[]
    total: number
  }
}

/** Manual campaign contact picker (subset of catalog with required name/email). */
export interface CampaignContactPickerRow {
  id: string
  name: string
  email: string
  company?: string
  contactType?: string[]
}
