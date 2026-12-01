import mongoose from 'mongoose'

/**
 * Active Retail loan officers (primary or assigned `broker` role) synced for
 * Advanced Recipient Filtering Assign LO. Separate from contact owners so LOs
 * with zero borrowers still appear in the picker.
 */
export const loanOfficerDirectorySchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    firstName: { type: String, default: '', trim: true },
    lastName: { type: String, default: '', trim: true },
    displayName: { type: String, default: '', trim: true },
    externalId: { type: String, default: '', trim: true },
    deletedAt: { type: Date, default: null }
  },
  { timestamps: true, collection: 'loan_officer_directory' }
)

loanOfficerDirectorySchema.index({ email: 1 }, { unique: true })
loanOfficerDirectorySchema.index({ deletedAt: 1, displayName: 1 })

export type LoanOfficerDirectoryDoc = mongoose.InferSchemaType<typeof loanOfficerDirectorySchema>
