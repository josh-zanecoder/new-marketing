import mongoose from 'mongoose'
import type { Connection } from 'mongoose'
import { createError } from 'h3'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { ContactModel } from '@server/types/tenant/contact.model'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { assertRecipientListVisible } from '@server/utils/recipient/assertRecipientListVisible'
import { resolveRecipientListEmails } from '@server/utils/recipient/resolveRecipientListEmails'
import { isValidMarketingEmail, normalizeMarketingEmail } from '@server/helpers/marketingEmail'
import {
  FLYER_SHARE_MAX_CONTACTS,
  FLYER_SHARE_MAX_LISTS,
  FLYER_SHARE_MAX_RECIPIENTS,
  FLYER_SHARE_NO_CONTACTS_MESSAGE,
  FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE,
  FLYER_SHARE_TOO_MANY_LISTS_MESSAGE,
  FLYER_SHARE_TOO_MANY_RECIPIENTS_MESSAGE
} from '~~/shared/constants/flyerShareCopy'

const BAD_REQUEST = 400

/** Unique, valid ObjectId strings; 400 with `tooManyMessage` past `max`. */
export function normalizeFlyerShareIds(
  raw: ReadonlyArray<string>,
  max: number,
  tooManyMessage: string
): string[] {
  const ids = [
    ...new Set(raw.map((id) => String(id || '').trim()).filter((id) => mongoose.isValidObjectId(id)))
  ]
  if (ids.length > max) throw createError({ statusCode: BAD_REQUEST, message: tooManyMessage })
  return ids
}

async function contactEmails(conn: Connection, auth: unknown, contactIds: string[]): Promise<string[]> {
  if (!contactIds.length) return []
  const { Contact } = getTenantClientModels(conn)
  const contacts = await (Contact as ContactModel)
    .find({
      _id: { $in: contactIds.map((id) => new mongoose.Types.ObjectId(id)) },
      ...mergeTenantOwnerEmailScopeFilter({}, auth)
    })
    .select({ email: 1 })
    .lean<Array<{ email?: string | null }>>()
  return contacts.map((c) => String(c.email || ''))
}

async function listEmails(conn: Connection, auth: unknown, listIds: string[]): Promise<string[]> {
  const out: string[] = []
  for (const listId of listIds) {
    await assertRecipientListVisible(conn, listId, auth)
    out.push(...(await resolveRecipientListEmails(conn, listId)))
  }
  return out
}

/**
 * Who a flyer share emails: picked contacts (owner-scoped) plus the members of picked
 * recipient lists the session can see, normalized and deduped by email.
 */
export async function resolveFlyerShareRecipientEmails(
  conn: Connection,
  auth: unknown,
  input: { contactIds: ReadonlyArray<string>; recipientListIds: ReadonlyArray<string> }
): Promise<string[]> {
  const contactIds = normalizeFlyerShareIds(
    input.contactIds,
    FLYER_SHARE_MAX_CONTACTS,
    FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE
  )
  const listIds = normalizeFlyerShareIds(
    input.recipientListIds,
    FLYER_SHARE_MAX_LISTS,
    FLYER_SHARE_TOO_MANY_LISTS_MESSAGE
  )
  if (!contactIds.length && !listIds.length) {
    throw createError({ statusCode: BAD_REQUEST, message: FLYER_SHARE_NO_CONTACTS_MESSAGE })
  }

  const raw = [
    ...(await contactEmails(conn, auth, contactIds)),
    ...(await listEmails(conn, auth, listIds))
  ]
  const emails = [
    ...new Set(raw.map((email) => normalizeMarketingEmail(email)).filter((email) => isValidMarketingEmail(email)))
  ]
  if (!emails.length) {
    throw createError({ statusCode: BAD_REQUEST, message: FLYER_SHARE_NO_CONTACTS_MESSAGE })
  }
  if (emails.length > FLYER_SHARE_MAX_RECIPIENTS) {
    throw createError({ statusCode: BAD_REQUEST, message: FLYER_SHARE_TOO_MANY_RECIPIENTS_MESSAGE })
  }
  return emails
}
