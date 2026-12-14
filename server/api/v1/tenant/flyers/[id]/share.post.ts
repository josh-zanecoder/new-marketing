import mongoose from 'mongoose'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import { requireTenantMarketingFlyers } from '@server/utils/requireTenantMarketingFlyers'
import { requireTenantShareFlyers } from '@server/utils/requireTenantShareFlyers'
import { shareFlyerEmailToContacts } from '@server/services/shareFlyerEmail.service'
import { MARKETING_FLYERS_SHARE_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'

export default defineEventHandler(async (event) => {
  const { auth } = await requireTenantMarketingFlyers(event)
  await requireTenantShareFlyers(event)
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_SHARE_PERMISSION)

  const rawId = getRouterParam(event, 'id')
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid flyer id' })
  }

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  const contactIds = Array.isArray(body?.contactIds)
    ? body.contactIds.map((id) => String(id ?? ''))
    : []
  const recipientListIds = Array.isArray(body?.recipientListIds)
    ? body.recipientListIds.map((id) => String(id ?? ''))
    : []
  const subject = typeof body?.subject === 'string' ? body.subject : undefined
  const messageHtml = typeof body?.messageHtml === 'string'
    ? body.messageHtml.slice(0, 20_000)
    : undefined

  const conn = await getTenantConnectionFromEvent(event)
  return shareFlyerEmailToContacts(conn, auth, {
    flyerId: rawId,
    contactIds,
    recipientListIds,
    subject,
    messageHtml
  })
})
