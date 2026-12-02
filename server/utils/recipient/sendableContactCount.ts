import type { Model } from 'mongoose'
import { buildPreviewAudiencePipeline } from './previewAudiencePipeline'

/**
 * Number of people a send would actually mail for `match`: usable email, not blocked by an
 * unsubscribed address, one per distinct email. This is the same rule the recipient preview and the
 * send use, so a count shown next to a picker (for example "borrower (239)") equals the preview total.
 */
export async function countSendableContacts(
  Contact: Pick<Model<unknown>, 'aggregate' | 'collection'>,
  match: Record<string, unknown>
): Promise<number> {
  const [result] = await Contact.aggregate<{ total: Array<{ n: number }> }>(
    buildPreviewAudiencePipeline({
      match,
      skip: 0,
      limit: 1,
      select: { _id: 1 },
      contactCollection: Contact.collection.name
    })
  ).allowDiskUse(true)
  return result?.total?.[0]?.n ?? 0
}
