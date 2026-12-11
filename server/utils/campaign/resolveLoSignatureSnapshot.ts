import type { Model } from 'mongoose'
import type { UserMergeSnapshot } from '~~/shared/utils/emailTemplateMerge'
import {
  handoffLoDirectoryFieldsForEmail,
  mergeUserSnapshotsForEmail
} from '../emailMerge/tenantUserFromAuth'
import { findContactOwnerProfileByEmail } from './findContactOwnerProfileByEmail'

type ContactOwnerModel = Model<{ metadata?: Record<string, unknown> }>

/**
 * LO fields for the email signature when sending as a selected From address.
 * Prefers contact owner metadata, then operator-self, then Retail handoff AES / launcher phone.
 * Call at send-start (HTTP has auth) and persist — workers have no session AES.
 */
export async function resolveSelectedLoSignatureSnapshot(input: {
  Contact: ContactOwnerModel
  senderEmail: string
  operatorUser?: UserMergeSnapshot | null
  auth?: unknown
}): Promise<UserMergeSnapshot | undefined> {
  const email = String(input.senderEmail ?? '')
    .trim()
    .toLowerCase()
  if (!email.includes('@')) return undefined

  const fromContacts = await findContactOwnerProfileByEmail(input.Contact, email)
  const operatorEmail = String(input.operatorUser?.email ?? '')
    .trim()
    .toLowerCase()
  const operatorIfSelf =
    operatorEmail && operatorEmail === email ? input.operatorUser : undefined

  return mergeUserSnapshotsForEmail(
    fromContacts,
    operatorIfSelf,
    input.auth ? handoffLoDirectoryFieldsForEmail(input.auth, email) : undefined
  )
}
