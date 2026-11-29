import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { buildContactEngagementTimeline } from '@server/utils/tracking/contactEngagementTimeline'
import { resolveTrackingTenantContext } from '@server/utils/tracking/resolveTrackingTenantContext'
import { getRegistryConnection } from '@server/lib/mongoose'
import { parseAllowTenantCtaClickTracking } from '~~/shared/allowTenantCtaClickTracking'
import { linkLabelForClick, type CampaignCtaLink } from '~~/shared/campaignCtaLinks'

export default defineEventHandler(async (event) => {
  const rawId = getRouterParam(event, 'id')
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid contact id' })
  }

  const conn = await getTenantConnectionFromEvent(event)
  const { Contact, BrevoTrackingEvent, Campaign } = getTenantClientModels(conn)
  const auth = event.context.auth as unknown
  const contact = await Contact.findOne(
    mergeTenantOwnerEmailScopeFilter({ _id: rawId }, auth)
  )
    .select('email')
    .lean<{ email?: string } | null>()
    .exec()

  if (!contact) throw createError({ statusCode: 404, message: 'Contact not found' })

  const email = String(contact.email || '').trim().toLowerCase()
  if (!email) {
    return {
      events: [],
      summary: { sent: 0, delivered: 0, opened: 0, clicked: 0 }
    }
  }

  const tracking = await resolveTrackingTenantContext(event)
  const match: Record<string, unknown> = {
    email: { $regex: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
  }
  if (tracking.userEmails != null) {
    match.userEmail = { $in: tracking.userEmails.map((value) => value.trim().toLowerCase()) }
  }

  const docs = await BrevoTrackingEvent.find(match)
    .select('event eventAt date messageId subject campaignId link reason')
    .sort({ eventAt: -1 })
    .limit(400)
    .lean<
      {
        _id: unknown
        event?: string
        eventAt?: Date | null
        date?: string
        messageId?: string
        subject?: string
        campaignId?: string
        link?: string
        reason?: string
      }[]
    >()
    .exec()

  const campaignIds = [
    ...new Set(
      docs
        .map((row) => String(row.campaignId || '').trim())
        .filter((id) => mongoose.isValidObjectId(id))
    )
  ]
  const campaignNames = new Map<string, string>()
  if (campaignIds.length) {
    const campaigns = await Campaign.find({
      _id: { $in: campaignIds.map((id) => new mongoose.Types.ObjectId(id)) }
    })
      .select('name')
      .lean<{ _id: unknown; name?: string }[]>()
      .exec()
    for (const campaign of campaigns) {
      const name = String(campaign.name || '').trim()
      if (name) campaignNames.set(String(campaign._id), name)
    }
  }

  const timeline = buildContactEngagementTimeline(
    docs.map((row) => ({
      id: String(row._id),
      event: String(row.event || ''),
      eventAt: row.eventAt,
      date: row.date,
      messageId: row.messageId,
      subject: row.subject,
      campaignId: row.campaignId,
      link: row.link,
      reason: row.reason
    })),
    campaignNames
  )

  if (!(await ctaClickTrackingEnabled(conn.name)) || !timeline.events.some((row) => row.kind === 'clicked')) {
    return timeline
  }

  const clickedCampaignIds = [
    ...new Set(timeline.events.filter((row) => row.kind === 'clicked').map((row) => row.campaignId))
  ].filter((campaignId) => mongoose.isValidObjectId(campaignId))
  const linksByCampaign = new Map<string, CampaignCtaLink[]>()
  if (clickedCampaignIds.length) {
    const withLinks = await Campaign.find({
      _id: { $in: clickedCampaignIds.map((campaignId) => new mongoose.Types.ObjectId(campaignId)) }
    })
      .select('ctaLinks')
      .lean<{ _id: unknown; ctaLinks?: CampaignCtaLink[] }[]>()
    for (const campaign of withLinks) {
      linksByCampaign.set(String(campaign._id), campaign.ctaLinks ?? [])
    }
  }

  return {
    ...timeline,
    events: timeline.events.map((row) => {
      if (row.kind !== 'clicked' || !row.link) return row
      const linkLabel = linkLabelForClick(linksByCampaign.get(row.campaignId) ?? [], row.link)
      return linkLabel ? { ...row, linkLabel } : row
    })
  }
})

async function ctaClickTrackingEnabled(dbName: string): Promise<boolean> {
  const name = String(dbName || '').trim()
  if (!name) return false
  try {
    const registry = await getRegistryConnection()
    const doc = await registry.collection('clients').findOne(
      { dbName: name },
      { projection: { allowTenantCtaClickTracking: 1 } }
    )
    return parseAllowTenantCtaClickTracking(doc?.allowTenantCtaClickTracking)
  } catch {
    return false
  }
}
