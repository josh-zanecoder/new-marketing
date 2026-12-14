import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import {
  flyerApprovalFieldsOnResubmit,
  requireFlyerApprover
} from '@server/utils/flyer/flyerApproval'
import { AI_FLYER_APPROVAL_REJECTED } from '~~/shared/aiFlyerApproval'
import { ACTIVE_FLYER_FILTER } from '~~/shared/utils/flyerActive'

/** Return a rejected flyer to the pending approvals queue. */
export default defineEventHandler(async (event) => {
  await requireFlyerApprover(event)

  const rawId = getRouterParam(event, 'id')
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid flyer id' })
  }

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer } = getTenantClientModels(conn)
  const flyerModel = Flyer as FlyerModel
  const doc = await flyerModel.findOneAndUpdate(
    { _id: rawId, ...ACTIVE_FLYER_FILTER, approvalStatus: AI_FLYER_APPROVAL_REJECTED },
    { $set: flyerApprovalFieldsOnResubmit() },
    { new: true }
  )
  if (!doc) {
    throw createError({ statusCode: 409, message: 'Only rejected flyers can be moved to approvals' })
  }

  return { ok: true }
})
