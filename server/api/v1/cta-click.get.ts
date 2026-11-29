import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { getRegistryConnection } from '@server/lib/mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { getTenantConnectionByDbName } from '@server/tenant/connection'
import { findRegistryTenantByDbName } from '@server/tenant/registry-auth'
import { peekCtaClickTokenDb, verifyCtaClickToken } from '@server/utils/ctaClickToken'
import { CTA_CLICK_PARAM, CTA_REDIRECT_CLICK_EVENT, type CampaignCtaLink } from '~~/shared/campaignCtaLinks'

/** A repeat of the same click inside this window (double click, link preview, retry) counts once. */
const REPEAT_WINDOW_MS = 10_000

/**
 * Public. A recipient clicked a tracked button: record which one, then forward to the real page.
 * The destination comes from the campaign's saved links, never from the request.
 * Deliberately not tied to the CTA permission: emails already sent must keep working if it is turned off.
 */
export default defineEventHandler(async (event) => {
  const token = String(getQuery(event).token ?? '').trim()
  const db = token ? peekCtaClickTokenDb(token) : ''
  if (!db) throw createError({ statusCode: 400, message: 'This link is not valid' })

  const registry = await getRegistryConnection()
  const tenant = await findRegistryTenantByDbName(registry, db)
  const payload = tenant?.clientKeyHash ? verifyCtaClickToken(token, tenant.clientKeyHash) : null
  if (!payload || !mongoose.isValidObjectId(payload.c)) {
    throw createError({ statusCode: 400, message: 'This link is not valid or has expired' })
  }

  const conn = await getTenantConnectionByDbName(payload.db)
  const { Campaign, BrevoTrackingEvent } = getTenantClientModels(conn)
  const campaign = await Campaign.findById(payload.c)
    .select('ctaLinks subject')
    .lean<{ ctaLinks?: CampaignCtaLink[]; subject?: string } | null>()
  const link = campaign?.ctaLinks?.find((row) => row.id === payload.l)
  if (!link?.href || !/^https?:\/\//i.test(link.href)) {
    throw createError({ statusCode: 404, message: 'This link is no longer available' })
  }

  // Link-checking tools often send HEAD first. They are not recipients, so forward without counting.
  if (event.method !== 'HEAD') {
    const clicked = new URL(link.href)
    clicked.searchParams.set(CTA_CLICK_PARAM, link.id)
    const at = new Date()
    try {
      const repeat = await BrevoTrackingEvent.exists({
        campaignId: payload.c,
        event: CTA_REDIRECT_CLICK_EVENT,
        email: payload.e,
        link: clicked.toString(),
        eventKeyAt: { $gte: at.getTime() - REPEAT_WINDOW_MS }
      })
      if (!repeat) {
        await BrevoTrackingEvent.create({
          // One of a kind, so nearby clicks on different buttons are never merged as duplicates.
          messageId: `cta:${randomUUID()}`,
          event: CTA_REDIRECT_CLICK_EVENT,
          email: payload.e,
          campaignId: payload.c,
          subject: String(campaign?.subject ?? '').trim(),
          userEmail: payload.u ?? '',
          link: clicked.toString(),
          date: at.toISOString(),
          eventAt: at,
          eventKeyAt: at.getTime()
        })
      }
    } catch (err) {
      // Never block the visitor from reaching the page.
      console.warn('[CtaClick] record failed', { campaignId: payload.c, err })
    }
  }

  return sendRedirect(event, link.href, 302)
})
