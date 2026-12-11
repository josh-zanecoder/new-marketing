import type { Model, Types } from 'mongoose'

/** Persisted CRM user fields for template tokens {{ user.firstName }}, etc. */
export interface CampaignMergeUserSnapshot {
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
  role?: string
  /** LO NMLS id when known at campaign create/send. */
  nmls?: string
}

/** Tenant-scoped ownership; extend keys here if you add schema fields. */
export interface CampaignMetadata {
  owner?: string
  ownerEmail?: string
}

/** Reply-To header snapshot from the user who created the campaign. */
export interface CampaignReplyTo {
  email: string
  name: string
}

export interface CampaignLean {
  _id: Types.ObjectId
  name: string
  sender: { name: string; email: string }
  /**
   * `selected` = fixed LO From from `sender`. Missing/`contact_owner` = per-contact rewrite.
   */
  senderMode?: 'contact_owner' | 'selected'
  recipientsType: 'manual' | 'list'
  recipientsListId?: string
  /** Prefer live recipient-list membership at send (Advanced Recipient Filtering). */
  liveListAudience?: boolean
  subject: string
  /** Inbox line under the subject. */
  previewText?: string
  status: string
  /** Fire time for scheduled send (stored in Mongo as UTC). */
  scheduledAt?: Date
  emailTemplate?: Types.ObjectId
  createdAt?: Date
  updatedAt?: Date
  clientId?: string
  mergeUserSnapshot?: CampaignMergeUserSnapshot
  /**
   * Selected-LO phone/NMLS for the email signature, frozen at send-start (auth/AES available).
   * Workers use this when contact owner metadata has no phone.
   */
  signatureLoSnapshot?: CampaignMergeUserSnapshot
  /** Set at create from creator session; not updated on edit. */
  replyTo?: CampaignReplyTo
  metadata?: CampaignMetadata
  createdBy?: string
  updatedBy?: string
  sendRunId?: string
  sendPage?: number
  /** Buttons tagged when the campaign was sent. */
  ctaLinks?: { id: string; label: string; href: string }[]
}

export interface CampaignDoc {
  _id: Types.ObjectId
}

/** Documents that store a reference to a campaign. */
export interface WithCampaignRef {
  campaign: Types.ObjectId
}

export type CampaignModel = Model<CampaignLean>
