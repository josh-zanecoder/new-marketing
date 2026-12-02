import mongoose from 'mongoose'

/**
 * Status-based campaign rule (see `shared/campaignStatusRules.ts`).
 * - `enroll`: contacts entering `statuses` are added to `campaignId`.
 * - `exclude`: contacts in `statuses` are kept out of the protected campaigns.
 */
export const campaignStatusRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ['enroll', 'exclude'], required: true },
    enabled: { type: Boolean, default: false },
    /** Tokens: `category:<key>` or `status:<normalized LendingQB status>`. */
    statuses: { type: [String], default: () => [] },
    /** Enroll only: campaign that contacts are added to. */
    campaignId: { type: String, default: '', trim: true },
    /** Exclude only. */
    campaignScope: { type: String, enum: ['all', 'selected'], default: 'all' },
    campaignIds: { type: [String], default: () => [] },
    /** Enroll only: also enroll contacts already in the status when the rule is turned on. */
    includeExisting: { type: Boolean, default: false },
    /** Set each time the rule is turned on; only statuses entered after this time enroll. */
    enabledAt: { type: Date, default: null },
    /** Lowercased owner emails the rule is limited to (creator's contact scope); empty = all. */
    contactOwnerEmails: { type: [String], default: () => [] },
    createdBy: { type: String, default: '', trim: true },
    updatedBy: { type: String, default: '', trim: true },
    lastRunAt: { type: Date, default: null },
    lastError: { type: String, default: '' },
    /** Running totals of what this rule has done (for the Status Automation page). */
    totalEnrolled: { type: Number, default: 0 },
    totalRemoved: { type: Number, default: 0 }
  },
  { timestamps: true, collection: 'campaign_status_rules' }
)

campaignStatusRuleSchema.index({ enabled: 1, kind: 1 })
