import type { Connection, Model } from 'mongoose'
import { displayNameFromParts } from '@server/utils/campaign/listCampaignSenderCandidates'
import { loanOfficerDirectorySchema } from '@server/models/tenant/LoanOfficerDirectory'

export type SyncLoanOfficerRow = {
  email?: string
  firstName?: string
  lastName?: string
  displayName?: string
  externalId?: string
}

type DirectoryDoc = {
  email: string
  firstName: string
  lastName: string
  displayName: string
  externalId: string
  deletedAt: Date | null
}

function directoryModel(conn: Connection): Model<DirectoryDoc> {
  return (
    (conn.models.LoanOfficerDirectory as Model<DirectoryDoc> | undefined) ||
    conn.model<DirectoryDoc>('LoanOfficerDirectory', loanOfficerDirectorySchema)
  )
}

/**
 * Replace the tenant LO directory from a Retail sync snapshot (first chunk).
 * Soft-deletes emails missing from the snapshot so removed team members drop out.
 */
export async function replaceLoanOfficerDirectoryFromSync(
  conn: Connection,
  loanOfficers: SyncLoanOfficerRow[] | undefined
): Promise<number> {
  if (!Array.isArray(loanOfficers)) return 0

  const LoanOfficerDirectory = directoryModel(conn)
  const seen = new Set<string>()
  const ops: Array<{
    updateOne: {
      filter: { email: string }
      update: {
        $set: {
          email: string
          firstName: string
          lastName: string
          displayName: string
          externalId: string
          deletedAt: null
        }
      }
      upsert: true
    }
  }> = []

  for (const row of loanOfficers) {
    const email = String(row.email || '')
      .trim()
      .toLowerCase()
    if (!email || seen.has(email)) continue
    seen.add(email)
    const firstName = String(row.firstName || '').trim()
    const lastName = String(row.lastName || '').trim()
    const displayName =
      String(row.displayName || '').trim() || displayNameFromParts(firstName, lastName, email)
    const externalId = String(row.externalId || '').trim()
    ops.push({
      updateOne: {
        filter: { email },
        update: {
          $set: {
            email,
            firstName,
            lastName,
            displayName,
            externalId,
            deletedAt: null
          }
        },
        upsert: true
      }
    })
  }

  if (ops.length) {
    await LoanOfficerDirectory.bulkWrite(ops, { ordered: false })
  }

  await LoanOfficerDirectory.updateMany(
    { email: { $nin: [...seen] }, deletedAt: null },
    { $set: { deletedAt: new Date() } }
  )

  return seen.size
}
