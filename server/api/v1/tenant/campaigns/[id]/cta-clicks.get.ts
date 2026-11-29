import mongoose from 'mongoose'
import { getRegistryConnection } from '@server/lib/mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import type { CampaignModel } from '@server/types/tenant/campaign.model'
import type { EmailTemplateDoc, EmailTemplateModel } from '@server/types/tenant/emailTemplate.model'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { materializeEmailTemplateHtmlIfNeeded } from '@server/utils/emailTemplate/materializeEmailTemplateHtmlIfNeeded'
import { parseAllowTenantCtaClickTracking } from '~~/shared/allowTenantCtaClickTracking'
import {
  CTA_REDIRECT_CLICK_EVENT,
  buildCtaClickReport,
  extractCampaignCtaLinks,
  type CampaignCtaLink
} from '~~/shared/campaignCtaLinks'
import { resolveEmailTemplateHtml } from '~~/shared/utils/emailEditorHtml'

const CLICK_EVENTS = ['clicks', 'click', 'clicked', 'uniqueclicked', 'unique_clicked', 'uniqueclick']
const DELIVERED_EVENTS = ['delivered', 'delivery']
const MAX_EVENTS = 20_000
const MAX_CLICKERS = 2_000

/**
 * Per-button clicks for one campaign. Requires the CTA click tracking permission.
 * Campaigns sent before the permission still report by web address, using the template on file
 * for button names.
 */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id || !mongoose.isValidObjectId(id)) {
    throw createError({ statusCode: 400, message: 'Campaign ID is required' })
  }

  const conn = await getTenantConnectionFromEvent(event)
  const enabled = await ctaClickTrackingEnabled(conn.name)
  if (!enabled) {
    throw createError({ statusCode: 403, message: 'CTA click tracking is turned off for this tenant' })
  }

  const { Campaign, EmailTemplate, BrevoTrackingEvent, Contact } = getTenantClientModels(conn)
  const campaign = await (Campaign as CampaignModel)
    .findOne(mergeTenantOwnerEmailScopeFilter({ _id: id }, event.context.auth))
    .select('ctaLinks emailTemplate')
    .lean<{ ctaLinks?: CampaignCtaLink[]; emailTemplate?: unknown } | null>()
  if (!campaign) throw createError({ statusCode: 404, message: 'Campaign not found' })

  const saved = Array.isArray(campaign.ctaLinks) ? campaign.ctaLinks.filter((link) => link?.id) : []
  const links = saved.length ? saved : await linksFromTemplate(EmailTemplate as EmailTemplateModel, campaign.emailTemplate)

  const [clickDocs, deliveredDocs] = await Promise.all([
    BrevoTrackingEvent.find({ campaignId: id, event: { $in: [...CLICK_EVENTS, CTA_REDIRECT_CLICK_EVENT] } })
      .select('event email link eventAt date')
      .limit(MAX_EVENTS)
      .lean<{ event?: string; email?: string; link?: string; eventAt?: Date | null; date?: string }[]>(),
    BrevoTrackingEvent.find({ campaignId: id, event: { $in: DELIVERED_EVENTS } })
      .select('email')
      .limit(MAX_EVENTS)
      .lean<{ email?: string }[]>()
  ])

  // The provider's own click events carry no button, so once our redirect has recorded clicks
  // they are the same clicks and would be counted twice.
  const hasRedirectClicks = clickDocs.some((row) => row.event === CTA_REDIRECT_CLICK_EVENT)
  const countedClicks = hasRedirectClicks
    ? clickDocs.filter((row) => row.event === CTA_REDIRECT_CLICK_EVENT)
    : clickDocs.filter((row) => row.event !== CTA_REDIRECT_CLICK_EVENT)

  const delivered = new Set(
    deliveredDocs.map((row) => String(row.email || '').trim().toLowerCase()).filter((email) => email.includes('@'))
  ).size

  const selected = String(getQuery(event).linkId || '').trim()
  const report = buildCtaClickReport({
    links,
    delivered,
    selectedId: selected,
    clicks: countedClicks.map((row) => ({
      email: String(row.email || ''),
      link: String(row.link || ''),
      at: clickTime(row.eventAt, row.date)
    }))
  })

  const shown = report.clickers.slice(0, MAX_CLICKERS)
  const emails = shown.map((row) => row.email)
  const contacts = emails.length
    ? await Contact.find({
        $expr: { $in: [{ $toLower: '$email' }, emails] },
        deletedAt: null
      })
        .select('email firstName lastName metadata.ownerEmail')
        .lean<{ email?: string; firstName?: string; lastName?: string; metadata?: { ownerEmail?: string } }[]>()
    : []
  const byEmail = new Map(contacts.map((contact) => [String(contact.email || '').trim().toLowerCase(), contact]))

  return {
    /** False when the email went out with plain links, so clicks cannot be split by button. */
    buttonsTracked: saved.length > 0,
    delivered: report.delivered,
    selectedId: report.selectedId,
    links: report.links,
    clickersTruncated: report.clickers.length > shown.length,
    clickers: shown.map((row) => {
      const contact = byEmail.get(row.email)
      const name = [contact?.firstName, contact?.lastName].filter(Boolean).join(' ').trim()
      return {
        ...row,
        name,
        ownerEmail: String(contact?.metadata?.ownerEmail || '').trim().toLowerCase()
      }
    })
  }
})

function clickTime(eventAt: Date | null | undefined, date: string | undefined): string {
  if (eventAt instanceof Date && Number.isFinite(eventAt.getTime())) return eventAt.toISOString()
  if (typeof date === 'string' && date.trim() && Number.isFinite(Date.parse(date))) {
    return new Date(date).toISOString()
  }
  return ''
}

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

async function linksFromTemplate(
  EmailTemplate: EmailTemplateModel,
  templateId: unknown
): Promise<CampaignCtaLink[]> {
  if (!templateId) return []
  const template = await EmailTemplate.findById(templateId).lean<EmailTemplateDoc | null>()
  if (!template) return []
  const raw = await materializeEmailTemplateHtmlIfNeeded({
    EmailTemplate,
    id: String(template._id),
    htmlTemplate: template.htmlTemplate ?? template.html ?? ''
  })
  if (!raw) return []
  const html = resolveEmailTemplateHtml({ htmlTemplate: raw, css: template.css })
  return html ? extractCampaignCtaLinks(html) : []
}
