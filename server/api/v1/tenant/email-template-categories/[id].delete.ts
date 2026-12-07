import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { EmailTemplateCategoryModel } from '@server/types/tenant/emailTemplateCategory.model'
import type { EmailTemplateModel } from '@server/types/tenant/emailTemplate.model'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { requireTenantTemplateCategories } from '@server/utils/requireTenantTemplateCategories'

export default defineEventHandler(async (event) => {
  // Manage categories only — list GET stays open for Email templates / Flyers.
  await requireTenantTemplateCategories(event)

  const rawId = getRouterParam(event, 'id')
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid category id' })
  }

  const conn = await getTenantConnectionFromEvent(event)
  const { EmailTemplateCategory, EmailTemplate, Flyer } = getTenantClientModels(conn)
  const categoryModel = EmailTemplateCategory as EmailTemplateCategoryModel
  const templateModel = EmailTemplate as EmailTemplateModel
  const flyerModel = Flyer as FlyerModel

  const existing = await categoryModel.findById(rawId).select('_id').lean()
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Category not found' })
  }

  const categoryObjectId = new mongoose.Types.ObjectId(rawId)
  const clearedTemplates = await templateModel.updateMany(
    { categoryId: categoryObjectId },
    { $set: { categoryId: null } }
  )
  const clearedFlyers = await flyerModel.updateMany(
    { categoryId: categoryObjectId },
    { $set: { categoryId: null } }
  )
  await categoryModel.deleteOne({ _id: categoryObjectId })

  return {
    ok: true,
    templatesCleared: clearedTemplates.modifiedCount ?? 0,
    flyersCleared: clearedFlyers.modifiedCount ?? 0
  }
})
