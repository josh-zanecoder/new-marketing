import type { Model, Types } from 'mongoose'

export interface FlyerDoc {
  _id: Types.ObjectId
  name: string
  categoryId?: Types.ObjectId | null
  imageUrl: string
  objectPath: string
  fileName?: string
  contentType?: string
  size?: number
  /** `upload` (default) or `ai`. */
  source?: 'upload' | 'ai'
  /** Soft-delete timestamp; null = active. */
  deletedAt?: Date | null
  approvalStatus?: 'pending_approval' | 'approved' | 'rejected'
  approvalSubmittedAt?: Date | null
  approvalReviewedAt?: Date | null
  approvalReviewedBy?: string
  approvalRejectionReason?: string
  /** Approver notes (optional; not only on reject). */
  approvalNotes?: string
  createdAt?: Date
  updatedAt?: Date
}

export type FlyerModel = Model<FlyerDoc>
