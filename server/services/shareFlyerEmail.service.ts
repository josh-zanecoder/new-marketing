import type { Connection } from 'mongoose'
import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { ContactModel } from '@server/types/tenant/contact.model'
import type { FlyerDoc, FlyerModel } from '@server/types/tenant/flyer.model'
import { getRegistryConnection } from '@server/lib/mongoose'
import {
  isRegisteredTenantAuthContext,
  tenantUserEmailFromAuth
} from '@server/tenant/registry-auth'
import { sendCampaignOutboundEmail } from '@server/services/campaignOutboundEmail.service'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { isAiFlyerApprovalEnabled } from '@server/utils/flyer/flyerApproval'
import { resolveDefaultCampaignSenderForDbName } from '@server/utils/campaign/resolveDefaultCampaignSender'
import { isValidMarketingEmail, normalizeMarketingEmail } from '@server/helpers/marketingEmail'
import { ACTIVE_FLYER_FILTER } from '~~/shared/utils/flyerActive'
import { flyerShareBlockedMessage } from '~~/shared/utils/assertFlyerShareAllowed'
import { buildFlyerShareEmailHtml } from '~~/shared/utils/buildFlyerShareEmailHtml'
import { isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import {
  FLYER_SHARE_MAX_CONTACTS,
  FLYER_SHARE_NO_CONTACTS_MESSAGE,
  FLYER_SHARE_NO_IMAGE_MESSAGE,
  FLYER_SHARE_SENDER_MISSING_MESSAGE,
  FLYER_SHARE_SUBJECT_MAX_LENGTH,
  FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE
} from '~~/shared/constants/flyerShareCopy'

export type ShareFlyerEmailInput = {
  flyerId: string
  contactIds: string[]
  subject?: string
}

export type ShareFlyerEmailResult = {
  ok: true
  sent: number
  failed: number
  errors: string[]
}

type ContactLean = {
  _id: mongoose.Types.ObjectId
  email?: string | null
  firstName?: string | null
  lastName?: string | null
  name?: string | null
}

export async function shareFlyerEmailToContacts(
  conn: Connection,
  auth: unknown,
  input: ShareFlyerEmailInput
): Promise<ShareFlyerEmailResult> {
  const dbName = conn.db?.databaseName
  if (!dbName) {
    throw createError({ statusCode: 500, message: 'Tenant connection has no database name' })
  }

  const flyerId = String(input.flyerId || '').trim()
  if (!flyerId || !mongoose.isValidObjectId(flyerId)) {
    throw createError({ statusCode: 400, message: 'Invalid flyer id' })
  }

  const rawIds = Array.isArray(input.contactIds) ? input.contactIds : []
  const contactIds = [
    ...new Set(
      rawIds
        .map((id) => String(id || '').trim())
        .filter((id) => mongoose.isValidObjectId(id))
    )
  ]
  if (!contactIds.length) {
    throw createError({ statusCode: 400, message: FLYER_SHARE_NO_CONTACTS_MESSAGE })
  }
  if (contactIds.length > FLYER_SHARE_MAX_CONTACTS) {
    throw createError({ statusCode: 400, message: FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE })
  }

  const { Flyer, Contact } = getTenantClientModels(conn)
  const flyerModel = Flyer as FlyerModel
  const contactModel = Contact as ContactModel

  const flyer = await flyerModel
    .findOne({ _id: flyerId, ...ACTIVE_FLYER_FILTER })
    .lean<FlyerDoc | null>()
  if (!flyer) {
    throw createError({ statusCode: 404, message: 'Flyer not found' })
  }

  const blocked = flyerShareBlockedMessage({
    approvalRequired: isAiFlyerApprovalEnabled(auth),
    approvalStatus: flyer.approvalStatus
  })
  if (blocked) {
    throw createError({ statusCode: 403, message: blocked })
  }

  const imageUrl = String(flyer.imageUrl || '').trim()
  if (!imageUrl) {
    throw createError({ statusCode: 400, message: FLYER_SHARE_NO_IMAGE_MESSAGE })
  }

  const registry = await getRegistryConnection()
  const senderDefaults = await resolveDefaultCampaignSenderForDbName(registry, dbName)
  const senderEmail = normalizeMarketingEmail(senderDefaults.email)
  const senderName = String(senderDefaults.name || '').trim() || senderEmail
  if (!isValidMarketingEmail(senderEmail)) {
    throw createError({ statusCode: 400, message: FLYER_SHARE_SENDER_MISSING_MESSAGE })
  }
  const tenantId =
    (isRegisteredTenantAuthContext(auth) ? String(auth.tenantId || '').trim() : '') ||
    undefined

  const ownerFilter = mergeTenantOwnerEmailScopeFilter({}, auth)
  const contacts = await contactModel
    .find({
      _id: { $in: contactIds.map((id) => new mongoose.Types.ObjectId(id)) },
      ...ownerFilter
    })
    .select({ email: 1, firstName: 1, lastName: 1, name: 1 })
    .lean<ContactLean[]>()

  const recipients = contacts
    .map((c) => normalizeMarketingEmail(String(c.email || '')))
    .filter((email) => isValidMarketingEmail(email))
  const uniqueRecipients = [...new Set(recipients)]
  if (!uniqueRecipients.length) {
    throw createError({ statusCode: 400, message: FLYER_SHARE_NO_CONTACTS_MESSAGE })
  }

  const flyerName = String(flyer.name || 'Flyer').trim() || 'Flyer'
  const subjectRaw = String(input.subject || '').trim()
  const subject = (subjectRaw || flyerName).slice(0, FLYER_SHARE_SUBJECT_MAX_LENGTH)
  const htmlContent = buildFlyerShareEmailHtml({
    flyerName,
    imageUrl,
    isPdf: isFlyerPdfMime(String(flyer.contentType || ''))
  })

  const userEmail = tenantUserEmailFromAuth(auth)

  let sent = 0
  let failed = 0
  const errors: string[] = []

  for (const email of uniqueRecipients) {
    const result = await sendCampaignOutboundEmail({
      sender: { name: senderName, email: senderEmail },
      to: [{ email }],
      subject,
      htmlContent,
      tags: ['flyer-share', `flyer:${flyerId}`],
      dbName,
      tenantId,
      user: userEmail || undefined
    })
    if (result.error) {
      failed += 1
      errors.push(`${email}: ${result.error}`)
      console.error('[flyerShare] send failed', { flyerId, email, error: result.error })
    } else {
      sent += 1
    }
  }

  if (sent === 0) {
    throw createError({
      statusCode: 502,
      message: errors[0] || 'Could not send flyer email'
    })
  }

  return { ok: true, sent, failed, errors }
}
