import mongoose from 'mongoose'
import type { Connection } from 'mongoose'
import { normalizeContactTypeInput } from '@server/utils/contact/contactTypeWrite'
import { resolveDefaultContactTypeKey } from '@server/utils/contact/resolveDefaultContactTypeKey'

const addressSchema = new mongoose.Schema(
  {
    street: { type: String, default: '' },
    unit: { type: String, default: '' },
    city: { type: String, default: '' },
    state: { type: String, default: '' },
    zip: { type: String, default: '' },
    county: { type: String, default: '' }
  },
  { _id: false }
)

/** Contact segment profile (type + subtypes); keys align with Kafka-synced tenant catalog. */
const contactProfileSchema = new mongoose.Schema(
  {
    typeKey: { type: String, trim: true, lowercase: true, default: '' },
    subtypeKeys: {
      type: [{ type: String, trim: true, lowercase: true }],
      default: () => []
    }
  },
  { _id: false }
)

export const contactSchema = new mongoose.Schema(
  {
    externalId: { type: String, default: '' },
    source: { type: String, default: '' },
    /** Tenant marketing contact-type keys (same vocabulary as `contact_types.key`); multiple allowed. */
    contactType: {
      type: [{ type: String, trim: true, lowercase: true }],
      default: () => []
    },
    firstName: { type: String, required: true, trim: true, default: '' },
    lastName: { type: String, required: true, trim: true, default: '' },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '', trim: true },
    address: { type: addressSchema, default: () => ({}) },
    company: { type: String, default: '', trim: true },
    channel: { type: String, default: '', trim: true },
    status: { type: String, default: '', trim: true },
    stage: { type: String, default: '', trim: true },
    /** LendingQB loan status exactly as reported by the LOS (never rewritten). */
    loanStatus: { type: String, trim: true },
    /** Normalized `loanStatus` used for marketing-category matching (see lendingQbStatusCategories). */
    loanStatusKey: { type: String, trim: true },
    loanStatusUpdatedAt: { type: Date },
    /** Subject-property address of the loan file that produced `loanStatus`. */
    loanPropertyAddress: { type: addressSchema, default: undefined },
    /** Loan number (Retail Origination `LoanFile.meridianLoanNumber`) of the loan behind `loanStatus`. */
    loanNumber: { type: String, trim: true },
    /** Retail loan application number (`APP…`). Shown when there is no loan status yet. */
    applicationNumber: { type: String, trim: true },
    /** Every loan file of this borrower, newest first. `loanNumber` above is the newest one. */
    loanFiles: {
      type: [
        new mongoose.Schema(
          {
            loanNumber: { type: String, trim: true },
            loanStatus: { type: String, trim: true },
            loanStatusKey: { type: String, trim: true },
            updatedAt: { type: Date },
            loanPropertyAddress: { type: addressSchema, default: undefined }
          },
          { _id: false }
        )
      ],
      default: undefined
    },
    /**
     * When `loanStatusKey` last changed to a different status (set by the inbound write, never by
     * a repeat of the same status). Status-based campaign rules enroll on this, not on the event time.
     */
    loanStatusChangedAt: { type: Date },
    contactProfile: { type: contactProfileSchema, default: undefined },
    metadata: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    isUnsubscribe: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
)

contactSchema.index({ email: 1 })
contactSchema.index({ contactType: 1 })
contactSchema.index({ externalId: 1, source: 1 }, { sparse: true })
contactSchema.index({ company: 1 })
contactSchema.index({ deletedAt: 1 })
contactSchema.index({ isUnsubscribe: 1, deletedAt: 1 })
contactSchema.index({ loanStatusKey: 1, deletedAt: 1 }, { sparse: true })
contactSchema.index({ 'contactProfile.typeKey': 1, deletedAt: 1 })
contactSchema.index({ 'contactProfile.subtypeKeys': 1, deletedAt: 1 })
contactSchema.index({ 'metadata.relationships.partnerExternalIds': 1, deletedAt: 1 })
contactSchema.index({ 'metadata.relationships.partnerTypeKeys': 1, deletedAt: 1 })

contactSchema.pre('save', async function syncContactTypes(this: mongoose.Document) {
  let types = normalizeContactTypeInput(this.get('contactType'))
  if (!types.length) {
    const key = await resolveDefaultContactTypeKey(this.db as Connection)
    types = [key]
  }
  this.set('contactType', types)
})
