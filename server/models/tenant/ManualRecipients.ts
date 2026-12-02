import mongoose from 'mongoose'

export const MANUAL_RECIPIENT_SOURCE_STATUS_RULE = 'statusRule'

export const manualRecipientSchema = new mongoose.Schema(
  {
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
    contact: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contact',
      required: true
    },
    clientId: { type: String, default: '' },
    /** `statusRule` when Status Automation added this person; empty when the owner picked them. */
    source: { type: String, default: '' }
  },
  { timestamps: true }
)

manualRecipientSchema.index({ campaign: 1 })
manualRecipientSchema.index({ campaign: 1, contact: 1 }, { unique: true })
