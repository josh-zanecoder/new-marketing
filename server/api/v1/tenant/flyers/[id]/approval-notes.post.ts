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
  flyerApprovalFieldsOnNotesOnly,
  requireFlyerApprover
} from '@server/utils/flyer/flyerApproval'
import { serializeFlyer } from '@server/utils/flyer/flyerSerialize'
import { normalizeFlyerApprovalNotes } from '~~/shared/utils/normalizeFlyerApprovalNotes'
import { ACTIVE_FLYER_FILTER } from '~~/shared/utils/flyerActive'

/**
 * Save approver notes without approve/reject (status unchanged).
 */
export default defineEventHandler(async (event) => {
  const { auth } = await requireFlyerApprover(event)

  const rawId = getRouterParam(event, 'id')
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid flyer id' })
  }

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  const notes = normalizeFlyerApprovalNotes(
    body && typeof body.notes === 'string'
      ? body.notes
      : body && typeof body.approvalNotes === 'string'
        ? body.approvalNotes
        : ''
  )

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer, EmailTemplateCategory } = getTenantClientModels(conn)
  const flyerModel = Flyer as FlyerModel
  const categoryModel = EmailTemplateCategory as EmailTemplateCategoryModel

  const existing = await flyerModel
    .findOne({ _id: rawId, ...ACTIVE_FLYER_FILTER })
    .select('_id')
    .lean()
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Flyer not found' })
  }

  const doc = await flyerModel.findOneAndUpdate(
    { _id: rawId, ...ACTIVE_FLYER_FILTER },
    { $set: flyerApprovalFieldsOnNotesOnly(auth, notes) },
    { new: true }
  )
  if (!doc) {
    throw createError({ statusCode: 404, message: 'Flyer not found' })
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
