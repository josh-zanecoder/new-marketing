import type { Model, Types } from 'mongoose'

export interface ManualRecipientLean {
  _id: Types.ObjectId
  campaign: Types.ObjectId
  contact: Types.ObjectId
  clientId?: string
  /** `statusRule` when Status Automation added the person; empty when the owner picked them. */
  source?: string
  createdAt?: Date
}

export interface ManualRecipientInsert {
  campaign: Types.ObjectId
  contact: Types.ObjectId
  clientId: string
  source?: string
}

/** For `insertMany` on untyped mongoose models: timestamps/`_id` are applied at runtime. */
export type ManualRecipientInsertManyCast = Omit<ManualRecipientLean, '_id' | 'createdAt'>

export type ManualRecipientModel = Model<ManualRecipientLean>
