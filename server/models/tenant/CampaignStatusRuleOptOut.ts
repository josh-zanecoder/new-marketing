import mongoose from 'mongoose'

/**
 * A person the owner took out of a campaign that a status rule feeds. Auto Enroll never adds them
 * back to that campaign (until the owner adds them by hand again), so a manual removal sticks.
 */
export const campaignStatusRuleOptOutSchema = new mongoose.Schema(
  {
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
    contact: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true }
  },
  { timestamps: true, collection: 'campaign_status_rule_opt_outs' }
)

campaignStatusRuleOptOutSchema.index({ campaign: 1, contact: 1 }, { unique: true })
