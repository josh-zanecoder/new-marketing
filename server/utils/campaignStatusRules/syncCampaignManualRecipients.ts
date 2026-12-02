import type { Connection, Model, Types } from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type {
  ManualRecipientInsertManyCast,
  ManualRecipientLean,
  ManualRecipientModel
} from '@server/types/tenant/manualRecipient.model'
import {
  planManualRecipientSync,
  type ManualRecipientSyncPlan
} from '@server/utils/campaignStatusRules/manualRecipientSync'

const CHUNK = 1000

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

type ContactRef = { campaign: Types.ObjectId | string; contact: Types.ObjectId | string }

/**
 * Makes a campaign's saved recipient list equal to `desired` by applying only the differences
 * (instead of deleting everything and re-inserting). That keeps people a status rule added after
 * the edit page loaded, never leaves a moment with an empty list for a rule to trip over, and
 * remembers who the owner took out so Auto Enroll does not put them straight back.
 */
export async function syncCampaignManualRecipients(
  conn: Connection,
  campaignId: Types.ObjectId,
  desired: readonly Types.ObjectId[],
  opts: { loadedAt?: string | null } = {}
): Promise<ManualRecipientSyncPlan> {
  const { ManualRecipient, CampaignStatusRule, CampaignStatusRuleOptOut } = getTenantClientModels(conn)
  const Recipient = ManualRecipient as ManualRecipientModel
  const OptOut = CampaignStatusRuleOptOut as unknown as Model<ContactRef>

  const existing = await Recipient.find({ campaign: campaignId })
    .select('contact source createdAt')
    .lean<Array<Pick<ManualRecipientLean, 'contact' | 'source' | 'createdAt'>>>()
  const feedingRule = await (CampaignStatusRule as unknown as Model<{ kind: string }>)
    .exists({ kind: 'enroll', campaignId: String(campaignId) })

  const plan = planManualRecipientSync({
    existing: existing.map((r) => ({
      contact: String(r.contact),
      source: r.source,
      createdAt: r.createdAt
    })),
    desired: desired.map(String),
    loadedAt: opts.loadedAt,
    trackOptOuts: Boolean(feedingRule)
  })

  for (const part of chunk(plan.toRemove, CHUNK)) {
    await Recipient.deleteMany({ campaign: campaignId, contact: { $in: part } })
  }

  for (const part of chunk(plan.toAdd, CHUNK)) {
    try {
      await Recipient.insertMany(
        part.map((contact) => ({ campaign: campaignId, contact, clientId: '' })) as unknown as
          ManualRecipientInsertManyCast[],
        { ordered: false }
      )
    } catch (err) {
      // A status rule listed the same person a moment ago: the unique index keeps it single.
      const code = (err as { code?: number }).code
      if (code !== 11000 && !String((err as Error)?.message).includes('E11000')) throw err
    }
  }

  if (feedingRule) {
    for (const part of chunk(plan.optOut, CHUNK)) {
      await OptOut.bulkWrite(
        part.map((contact) => ({
          updateOne: {
            filter: { campaign: campaignId, contact },
            update: { $setOnInsert: { campaign: campaignId, contact } },
            upsert: true
          }
        }))
      )
    }
    for (const part of chunk(plan.clearOptOut, CHUNK)) {
      await OptOut.deleteMany({ campaign: campaignId, contact: { $in: part } })
    }
  }

  return plan
}
