import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { FlyerDoc, FlyerModel } from '@server/types/tenant/flyer.model'
import type { EmailTemplateCategoryModel } from '@server/types/tenant/emailTemplateCategory.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import {
  categoryIdToString,
  loadCategoryNameMap
} from '@server/utils/emailTemplate/emailTemplateCategoryLookup'
import {
  flyerApprovalApiPayload,
  requireFlyerApprover
} from '@server/utils/flyer/flyerApproval'
import { serializeFlyer } from '@server/utils/flyer/flyerSerialize'
import { AI_FLYER_APPROVAL_PENDING } from '~~/shared/aiFlyerApproval'
import { ACTIVE_FLYER_FILTER } from '~~/shared/utils/flyerActive'

/** Pending AI flyer approvals queue (approvers only). */
export default defineEventHandler(async (event) => {
  const { auth } = await requireFlyerApprover(event)

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer, EmailTemplateCategory } = getTenantClientModels(conn)
  const flyerModel = Flyer as FlyerModel
  const categoryModel = EmailTemplateCategory as EmailTemplateCategoryModel

  const docs = await flyerModel
    .find({
      ...ACTIVE_FLYER_FILTER,
      approvalStatus: AI_FLYER_APPROVAL_PENDING
    })
    .sort({ approvalSubmittedAt: -1, updatedAt: -1 })
    .lean<FlyerDoc[]>()

  const categoryIds = docs.map((doc) => categoryIdToString(doc.categoryId))
  const nameById = await loadCategoryNameMap(categoryModel, categoryIds)

  return {
    flyers: docs.map((doc) => {
      const categoryId = categoryIdToString(doc.categoryId)
      const base = serializeFlyer(doc, categoryId ? nameById.get(categoryId) ?? null : null)
      const approval = flyerApprovalApiPayload(doc, auth)
      return {
        ...base,
        ...(approval ?? {})
      }
    })
  }
})