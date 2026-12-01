import type { Model, Types } from 'mongoose'

/** Per-tenant `contact_types.key` (e.g. lead, buyer); not a fixed global enum. */
export type ContactKind = string

/** Optional structured address; all fields optional for partial CRM sync. */
export interface ContactAddress {
  street?: string
  unit?: string
  city?: string
  state?: string
  zip?: string
  county?: string
}

/**
 * Segmentation profile on a contact (e.g. retail partner type + subtypes).
 * Keys are stable lowercase ids from Kafka-synced tenant catalog.
 */
export interface ContactProfile {
  /** Top-level profile type key (e.g. real_estate). */
  typeKey: string
  /** Subtype keys under `typeKey`; empty when none assigned. */
  subtypeKeys: string[]
}

export interface ContactLean {
  _id: Types.ObjectId
  externalId?: string
  source?: string
  /** Keys aligned with tenant `ContactType.key`; at least one after sync / save hooks. */
  contactType?: string[]
  firstName: string
  lastName: string
  email: string
  /** Preferred outreach channel (e.g. email for campaigns). */
  channel: string
  phone?: string
  address?: ContactAddress
  company?: string
  status?: string
  stage?: string
  /** LendingQB loan status exactly as reported by the LOS (never rewritten). */
  loanStatus?: string
  /** Normalized `loanStatus` used for marketing-category matching. */
  loanStatusKey?: string
  loanStatusUpdatedAt?: Date | null
  /** Subject-property address of the loan file that produced `loanStatus`. */
  loanPropertyAddress?: ContactAddress | null
  /** Loan number of the loan file behind `loanStatus`. */
  loanNumber?: string
  /** Every loan file of the borrower, newest first. */
  loanFiles?: Array<{
    loanNumber?: string
    loanStatus?: string
    loanStatusKey?: string
    updatedAt?: Date | null
    loanPropertyAddress?: ContactAddress | null
  }>
  /** When `loanStatusKey` last changed to a different status. */
  loanStatusChangedAt?: Date | null
  /** Optional structured segment (type + subtypes), e.g. synced from retail partners. */
  contactProfile?: ContactProfile | null
  /** CRM / Kafka idempotency; optional until integrations land. */
  /** Arbitrary key-value data from CRM/Kafka (not indexed by default). */
  metadata?: Record<string, unknown>
  isUnsubscribe?: boolean
  createdAt?: Date
  updatedAt?: Date
  deletedAt?: Date | null
}

export type ContactModel = Model<ContactLean>
