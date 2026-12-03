import type { Model, Types } from 'mongoose'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'

/** One saved edit of the AE info (the uploaded file itself is never changed). */
export interface FlyerAeRevisionDoc {
  revision: number
  placements: FlyerAePlacement[]
  /** null/missing = whoever prints it. */
  source?: FlyerAeSource | null
  savedAt?: Date | null
  savedByName?: string
  savedByEmail?: string
}

export interface FlyerDoc {
  _id: Types.ObjectId
  name: string
  categoryId?: Types.ObjectId | null
  imageUrl: string
  objectPath: string
  fileName?: string
  contentType?: string
  size?: number
  /** Placements of the version in use (empty = Original). */
  aePlacements?: FlyerAePlacement[]
  /** Source of the version in use; null/missing = whoever prints it. */
  aeSource?: FlyerAeSource | null
  aeRevisions?: FlyerAeRevisionDoc[]
  /** 0 = Original; null/missing on flyers saved before version history (derived on read). */
  aeCurrentRevision?: number | null
  /** Soft-delete timestamp; null = active. */
  deletedAt?: Date | null
  createdAt?: Date
  updatedAt?: Date
}

export type FlyerModel = Model<FlyerDoc>
