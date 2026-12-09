import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import type { EmailTemplateCategoryModel } from '@server/types/tenant/emailTemplateCategory.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import {
  categoryIdToString,
  loadCategoryNameMap
} from '@server/utils/emailTemplate/emailTemplateCategoryLookup'
import {
  flyerApprovalApiPayload,
  flyerApprovalFieldsOnReject,
  requireFlyerApprover
} from '@server/utils/flyer/flyerApproval'
import { serializeFlyer } from '@server/utils/flyer/flyerSerialize'
import { AI_FLYER_APPROVAL_PENDING } from '~~/shared/aiFlyerApproval'
import { ACTIVE_FLYER_FILTER } from '~~/shared/utils/flyerActive'

export default defineEventHandler(async (event) => {
  const { auth } = await requireFlyerApprover(event)

  const rawId = getRouterParam(event, 'id')
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid flyer id' })
  }

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  const reason =
    body && typeof body.reason === 'string'
      ? body.reason.trim()
      : body && typeof body.rejectionReason === 'string'
        ? body.rejectionReason.trim()
        : ''

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer, EmailTemplateCategory } = getTenantClientModels(conn)
  const flyerModel = Flyer as FlyerModel
  const categoryModel = EmailTemplateCategory as EmailTemplateCategoryModel

  const existing = await flyerModel
    .findOne({ _id: rawId, ...ACTIVE_FLYER_FILTER })
    .select('_id approvalStatus')
    .lean()
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Flyer not found' })
  }
  if (existing.approvalStatus !== AI_FLYER_APPROVAL_PENDING) {
    throw createError({
      statusCode: 409,
      message: 'Only pending flyers can be rejected'
    })
  }

  const doc = await flyerModel.findOneAndUpdate(
    {
      _id: rawId,
      ...ACTIVE_FLYER_FILTER,
      approvalStatus: AI_FLYER_APPROVAL_PENDING
    },
    { $set: flyerApprovalFieldsOnReject(auth, reason) },
    { new: true }
  )
  if (!doc) {
    throw createError({ statusCode: 409, message: 'Flyer is no longer pending approval' })
  }

  const categoryId = categoryIdToString(doc.categoryId)
  const nameById = await loadCategoryNameMap(categoryModel, [categoryId])
  const approval = flyerApprovalApiPayload(doc, auth)

  return {
    ok: true,
    flyer: {
      ...serializeFlyer(doc, categoryId ? nameById.get(categoryId) ?? null : null),
      ...(approval ?? {})
    }
  }
})