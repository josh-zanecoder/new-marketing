import type { Model } from 'mongoose'
import type { UserMergeSnapshot } from '~~/shared/utils/emailTemplateMerge'
import {
  coerceOwnerMetadataString,
  userMergeSnapshotFromContactOwnerMetadata
} from '~~/shared/utils/emailTemplateMerge'
import { pickBestOwnerNameFields } from '@server/utils/campaign/listCampaignSenderCandidates'

type ContactOwnerModel = Model<{
  metadata?: Record<string, unknown>
}>

function emailLowerExpr(field: string) {
  return {
    $toLower: {
      $trim: {
        input: { $toString: { $ifNull: [field, ''] } }
      }
    }
  }
}

/**
 * Best CRM account-owner snapshot for a From email (selected LO), including optional NMLS.
 * Matches classic `ownerEmail` and AES `audienceOwnerEmail`; prefers rows with NMLS/phone.
 */
export async function findContactOwnerProfileByEmail(
  Contact: ContactOwnerModel,
  email: string
): Promise<UserMergeSnapshot | undefined> {
  const emailLower = String(email ?? '')
    .trim()
    .toLowerCase()
  if (!emailLower.includes('@')) return undefined

  const rows = (await Contact.aggregate([
    {
      $match: {
        $expr: {
          $or: [
            { $eq: [emailLowerExpr('$metadata.ownerEmail'), emailLower] },
            { $eq: [emailLowerExpr('$metadata.audienceOwnerEmail'), emailLower] }
          ]
        }
      }
    },
    {
      $project: {
        firstName: {
          $cond: [
            {
              $gt: [
                {
                  $strLenCP: {
                    $trim: { input: { $ifNull: ['$metadata.ownerFirstName', ''] } }
                  }
                },
                0
              ]
            },
            '$metadata.ownerFirstName',
            '$metadata.audienceOwnerFirstName'
          ]
        },
        lastName: {
          $cond: [
            {
              $gt: [
                {
                  $strLenCP: {
                    $trim: { input: { $ifNull: ['$metadata.ownerLastName', ''] } }
                  }
                },
                0
              ]
            },
            '$metadata.ownerLastName',
            '$metadata.audienceOwnerLastName'
          ]
        },
        avatarUrl: '$metadata.ownerAvatarUrl',
        phone: '$metadata.ownerPhone',
        audiencePhone: '$metadata.audienceOwnerPhone',
        nmls: '$metadata.ownerNmls',
        audienceNmls: '$metadata.audienceOwnerNmls',
        email: {
          $cond: [
            {
              $gt: [
                {
                  $strLenCP: {
                    $trim: { input: { $toString: { $ifNull: ['$metadata.ownerEmail', ''] } } }
                  }
                },
                0
              ]
            },
            '$metadata.ownerEmail',
            '$metadata.audienceOwnerEmail'
          ]
        }
      }
    },
    { $limit: 40 }
  ])) as Array<{
    firstName?: unknown
    lastName?: unknown
    avatarUrl?: unknown
    phone?: unknown
    audiencePhone?: unknown
    nmls?: unknown
    audienceNmls?: unknown
    email?: unknown
  }>

  const bestName = rows.length
    ? pickBestOwnerNameFields(rows)
    : { firstName: '', lastName: '', avatarUrl: '' }
  let bestNmls = ''
  let bestPhone = ''
  for (const row of rows) {
    const nmls =
      coerceOwnerMetadataString(row.nmls) || coerceOwnerMetadataString(row.audienceNmls)
    const phone =
      coerceOwnerMetadataString(row.phone) || coerceOwnerMetadataString(row.audiencePhone)
    if (!bestNmls && nmls) bestNmls = nmls
    if (!bestPhone && phone) bestPhone = phone
    if (bestNmls && bestPhone) break
  }

  // Fallback: LO may exist as a contact row (email match) with `phone` even when
  // ownerPhone metadata was never synced from Retail.
  if (!bestPhone) {
    const selfContact = (await Contact.findOne({
      $expr: { $eq: [emailLowerExpr('$email'), emailLower] }
    })
      .select({ phone: 1 })
      .lean()) as { phone?: unknown } | null
    const ownPhone = coerceOwnerMetadataString(selfContact?.phone)
    if (ownPhone) bestPhone = ownPhone
  }

  if (!rows.length && !bestPhone && !bestNmls) return undefined

  return userMergeSnapshotFromContactOwnerMetadata({
    ownerEmail: emailLower,
    ...(bestName.firstName ? { ownerFirstName: bestName.firstName } : {}),
    ...(bestName.lastName ? { ownerLastName: bestName.lastName } : {}),
    ...(bestName.avatarUrl ? { ownerAvatarUrl: bestName.avatarUrl } : {}),
    ...(bestPhone ? { ownerPhone: bestPhone } : {}),
    ...(bestNmls ? { ownerNmls: bestNmls } : {})
  })
}
