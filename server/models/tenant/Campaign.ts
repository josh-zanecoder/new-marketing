import mongoose from 'mongoose'

const campaignStatusEnum = [
  'Draft',
  'Scheduled',
  'Sending',
  'Paused',
  'Stopped',
  'Sent',
  'Failed'
] as const
const recipientsTypeEnum = ['manual', 'list'] as const

const mergeUserSnapshotSchema = new mongoose.Schema(
  {
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    email: { type: String, trim: true },
    phone: { type: String, trim: true },
    role: { type: String, trim: true },
    nmls: { type: String, trim: true }
  },
  { _id: false }
)

const replyToSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true }
  },
  { _id: false }
)

const campaignMetadataSchema = new mongoose.Schema(
  {
    /** Tenant user id of the owner (ACL / filtering). */
    owner: { type: String, default: '', trim: true },
    /** Lowercased; used with `contactOwnerScope` like contacts. */
    ownerEmail: { type: String, default: '', trim: true, lowercase: true }
  },
  { _id: false }
)

export const campaignSchema = new mongoose.Schema({
  name: { type: String, required: true },
  sender: {
    name: { type: String, required: true },
    email: { type: String, required: true }
  },
  /**
   * `selected` = send as stored LO sender (only when tenant Edit sender is ON at send).
   * Missing / `contact_owner` = existing per-contact owner From rewrite.
   */
  senderMode: {
    type: String,
    enum: ['contact_owner', 'selected'],
    default: 'contact_owner'
  },
  recipientsType: { type: String, enum: recipientsTypeEnum, default: 'manual' },
  recipientsListId: { type: String, default: '' },
  /**
   * When true (Advanced Recipient Filtering), send resolves the live list membership
   * instead of a ManualRecipient snapshot so contact/filter changes apply before send.
   */
  liveListAudience: { type: Boolean, default: false },
  emailTemplate: { type: mongoose.Schema.Types.ObjectId, ref: 'EmailTemplate' },
  subject: { type: String, default: '' },
  /** Inbox line shown under the subject. Hidden in the message body. */
  previewText: { type: String, default: '', trim: true },
  status: { type: String, enum: campaignStatusEnum, default: 'Draft' },
  /** When set, campaign is intended to start sending at this instant (UTC). Typically used with status `Scheduled`. */
  scheduledAt: { type: Date, required: false },
  clientId: { type: String, default: '' },
  /** CRM user profile at last save; used at send time for {{ user.* }} when worker has no session. */
  mergeUserSnapshot: { type: mergeUserSnapshotSchema, required: false },
  /**
   * Selected-LO signature fields (phone/NMLS) frozen at send-start while auth/AES is available.
   * Workers merge this into the LO signature when contact metadata lacks phone.
   */
  signatureLoSnapshot: { type: mergeUserSnapshotSchema, required: false },
  /** Reply-To header from the user who created the campaign (frozen at create). */
  replyTo: { type: replyToSchema, required: false },
  metadata: { type: campaignMetadataSchema, default: () => ({}) },
  /** Tenant user id who created the campaign. */
  createdBy: { type: String, default: '', trim: true },
  /** Tenant user id who last edited the campaign (owner fields above are not changed on edit). */
  updatedBy: { type: String, default: '', trim: true },
  /**
   * UUID for the active async send run. New value on each send/retry invalidates in-flight BullMQ jobs
   * (same pattern as mortdash-crm ratesheet `queueRunId`).
   */
  sendRunId: { type: String, default: '', trim: true },
  /** Last completed chunk page index (observability). */
  sendPage: { type: Number, default: 0 },
  /**
   * Buttons in the email at send time. `md_cta` on each link matches `id`, so two buttons
   * that share an address stay separate. Empty for campaigns sent before CTA tracking.
   */
  ctaLinks: {
    type: [
      new mongoose.Schema(
        {
          id: { type: String, required: true, trim: true },
          label: { type: String, default: '', trim: true },
          href: { type: String, default: '', trim: true }
        },
        { _id: false }
      )
    ],
    default: undefined
  }
}, { timestamps: true })

campaignSchema.index({ 'metadata.owner': 1 })
campaignSchema.index({ 'metadata.ownerEmail': 1 })
