import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { EmailTemplateModel } from '@server/types/tenant/emailTemplate.model'
import type { EmailTemplateCategoryModel } from '@server/types/tenant/emailTemplateCategory.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import {
  parseOptionalCategoryId,
  resolveCategoryObjectId
} from '@server/utils/emailTemplate/emailTemplateCategoryHelpers'
import {
  categoryIdToString,
  loadCategoryNameMap
} from '@server/utils/emailTemplate/emailTemplateCategoryLookup'
import {
  canEditEmailTemplate,
  canWriteEmailTemplate,
  mergeEmailTemplateVisibilityFilter
} from '@server/utils/emailTemplate/emailTemplateOwnership'
import { emailTemplateEditIsAdminOnly } from '@server/utils/emailTemplate/emailTemplateAdminOnly'
import {
  emailTemplateApprovalApiPayload,
  emailTemplateApprovalFieldsOnUpdate
} from '@server/utils/emailTemplate/emailTemplateApproval'
import { hostEmailTemplateHtmlImagesOnSave } from '@server/utils/emailTemplate/hostEmailTemplateHtmlImages'
import { ACTIVE_EMAIL_TEMPLATE_FILTER } from '~~/shared/utils/emailTemplateActive'
import { ensureEmailTemplateUnsubscribe } from '~~/shared/utils/ensureEmailTemplateUnsubscribe'

export default defineEventHandler(async (event) => {
  const rawId = getRouterParam(event, 'id')
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid template id' })
  }

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, message: 'Request body is required' })
  }

  const conn = await getTenantConnectionFromEvent(event)
  const { EmailTemplate, EmailTemplateCategory } = getTenantClientModels(conn)
  const categoryModel = EmailTemplateCategory as EmailTemplateCategoryModel

  const existing = await (EmailTemplate as EmailTemplateModel)
    .findOne(
      mergeEmailTemplateVisibilityFilter(
        { _id: rawId, ...ACTIVE_EMAIL_TEMPLATE_FILTER },
        event.context.auth
      )
    )
    .select('_id metadata')
    .lean()
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Email template not found' })
  }
  if (
    !canEditEmailTemplate(
      existing,
      event.context.auth,
      await emailTemplateEditIsAdminOnly(event.context.auth)
    )
  ) {
    throw createError({
      statusCode: 403,
      message: canWriteEmailTemplate(existing, event.context.auth)
        ? 'Only an administrator can edit email templates'
        : 'Shared templates can only be edited by an administrator'
    })
  }

  const set: Record<string, unknown> = {}
  let unsubscribeFooterAppended = false
  let imagesHostedCount = 0
  let imagesSkippedRemoteCount = 0
  let imagesSkippedUnsupportedCount = 0
  if (typeof body.name === 'string' && body.name.trim()) set.name = body.name.trim()
  if (typeof body.subject === 'string' && body.subject.trim()) set.subject = body.subject.trim()
  if (typeof body.description === 'string') set.description = body.description.trim()
  if (typeof body.htmlTemplate === 'string' && body.htmlTemplate.trim()) {
    // allowTenantLoRecipientLists ON → host images; OFF → HTML unchanged.
    const hosted = await hostEmailTemplateHtmlImagesOnSave(event, body.htmlTemplate.trim())
    imagesHostedCount = hosted.hostedCount
    imagesSkippedRemoteCount = hosted.skippedRemoteCount
    imagesSkippedUnsupportedCount = hosted.skippedUnsupportedCount
    const unsubscribeCheck = ensureEmailTemplateUnsubscribe(hosted.html)
    set.htmlTemplate = unsubscribeCheck.html
    unsubscribeFooterAppended = unsubscribeCheck.footerAppended
  }
  if (body.htmlSource === 'upload' || body.htmlSource === 'editor') {
    set.htmlSource = body.htmlSource
  }
  if (typeof body.saveToLibrary === 'boolean') set.saveToLibrary = body.saveToLibrary
  if ('categoryId' in body) {
    const categoryIdRaw = parseOptionalCategoryId(body.categoryId)
    const categoryId = await resolveCategoryObjectId(categoryModel, categoryIdRaw)
    if (categoryId !== undefined) set.categoryId = categoryId
  }

  if (!Object.keys(set).length) {
    throw createError({ statusCode: 400, message: 'No valid fields to update' })
  }

  Object.assign(set, emailTemplateApprovalFieldsOnUpdate(event.context.auth, Object.keys(set)))

  const doc = await (EmailTemplate as EmailTemplateModel).findOneAndUpdate(
    { _id: rawId, ...ACTIVE_EMAIL_TEMPLATE_FILTER },
    { $set: set },
    { new: true }
  )

  if (!doc) {
    throw createError({ statusCode: 404, message: 'Email template not found' })
  }

  const idStr = categoryIdToString(doc.categoryId)
  const nameById = await loadCategoryNameMap(categoryModel, [idStr])
  const approval = emailTemplateApprovalApiPayload(doc, event.context.auth)

  return {
    ok: true,
    unsubscribeFooterAppended,
    imagesHostedCount,
    imagesSkippedRemoteCount,
    imagesSkippedUnsupportedCount,
    template: {
      id: String(doc._id),
      name: doc.name,
      subject: doc.subject ?? '',
      description: doc.description ?? '',
      htmlTemplate: doc.htmlTemplate ?? '',
      categoryId: idStr,
      categoryName: idStr ? (nameById.get(idStr) ?? null) : null,
      createdAt: doc.createdAt?.toISOString?.() ?? null,
      updatedAt: doc.updatedAt?.toISOString?.() ?? null,
      ...(approval ?? {})
    }
  }
})
