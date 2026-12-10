import type mongoose from 'mongoose'
import type { FlyerAeRevisionDoc } from '@server/types/tenant/flyer.model'
import { parseFlyerSource, type FlyerSource } from '~~/shared/constants/flyerSource'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'
import { serializeFlyerAeVersionState } from './serializeFlyerAeVersionState'

export function serializeFlyer(
  doc: {
    _id: mongoose.Types.ObjectId
    name: string
    categoryId?: mongoose.Types.ObjectId | null
    imageUrl: string
    objectPath: string
    fileName?: string
    contentType?: string
    size?: number
    aePlacements?: FlyerAePlacement[]
    aeSource?: FlyerAeSource | null
    aeRevisions?: FlyerAeRevisionDoc[]
    aeCurrentRevision?: number | null
    source?: string | null
    createdAt?: Date
    updatedAt?: Date
  },
  categoryName?: string | null
) {
  const categoryId = doc.categoryId ? String(doc.categoryId) : null
  const source: FlyerSource = parseFlyerSource(doc.source)
  return {
    id: String(doc._id),
    name: doc.name,
    categoryId,
    categoryName: categoryName ?? null,
    imageUrl: doc.imageUrl,
    objectPath: doc.objectPath,
    fileName: doc.fileName ?? '',
    contentType: doc.contentType ?? '',
    size: typeof doc.size === 'number' ? doc.size : 0,
    ...serializeFlyerAeVersionState(doc),
    source,
    createdAt: doc.createdAt?.toISOString?.() ?? null,
    updatedAt: doc.updatedAt?.toISOString?.() ?? null
  }
}
