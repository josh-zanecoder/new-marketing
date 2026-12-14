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
  emailTemplateOwnershipFromAuth
} from '@server/utils/emailTemplate/emailTemplateOwnership'
import { emailTemplateEditIsAdminOnly } from '@server/utils/emailTemplate/emailTemplateAdminOnly'
import {
  emailTemplateApprovalApiPayload,
  emailTemplateApprovalFieldsOnCreate
} from '@server/utils/emailTemplate/emailTemplateApproval'
import { hostEmailTemplateHtmlImagesOnSave } from '@server/utils/emailTemplate/hostEmailTemplateHtmlImages'
import { ensureEmailTemplateUnsubscribe } from '~~/shared/utils/ensureEmailTemplateUnsubscribe'

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, message: 'Request body is required' })
  }

  const name = String(body.name ?? '').trim()
  const subject = String(body.subject ?? '').trim()
  const rawHtml = String(body.htmlTemplate ?? '').trim()
  const description = String(body.description ?? '').trim()
  const htmlSource = body.htmlSource === 'upload' ? 'upload' : 'editor'
  const saveToLibrary = body.saveToLibrary !== false
  const categoryIdRaw = parseOptionalCategoryId(body.categoryId)

  if (!name) throw createError({ statusCode: 400, message: 'Template name is required' })
  if (!subject) throw createError({ statusCode: 400, message: 'Default subject is required' })
  if (!rawHtml) throw createError({ statusCode: 400, message: 'Template HTML is required' })

  // When allowTenantLoRecipientLists is ON: host embedded/remote images into Images library.
  // Flag OFF: no-op (classic save).
  const hosted = await hostEmailTemplateHtmlImagesOnSave(event, rawHtml)
  const unsubscribeCheck = ensureEmailTemplateUnsubscribe(hosted.html)
  const htmlTemplate = unsubscribeCheck.html

  const conn = await getTenantConnectionFromEvent(event)
  const { EmailTemplate, EmailTemplateCategory } = getTenantClientModels(conn)
  const categoryModel = EmailTemplateCategory as EmailTemplateCategoryModel
  const categoryId = await resolveCategoryObjectId(categoryModel, categoryIdRaw)

  const doc = await (EmailTemplate as EmailTemplateModel).create({
    name,
    subject,
    description,
    htmlTemplate,
    htmlSource,
    saveToLibrary,
    categoryId: categoryId ?? null,
    ...emailTemplateOwnershipFromAuth(event.context.auth),
    ...emailTemplateApprovalFieldsOnCreate(event.context.auth)
  })

  const idStr = categoryIdToString(doc.categoryId)
  const nameById = await loadCategoryNameMap(categoryModel, [idStr])
  const approval = emailTemplateApprovalApiPayload(doc, event.context.auth)

  return {
    ok: true,
    unsubscribeFooterAppended: unsubscribeCheck.footerAppended,
    imagesHostedCount: hosted.hostedCount,
    imagesSkippedRemoteCount: hosted.skippedRemoteCount,
    imagesSkippedUnsupportedCount: hosted.skippedUnsupportedCount,
    template: {
      id: String(doc._id),
      name: doc.name,
      subject: doc.subject ?? '',
      description: doc.description ?? '',
      htmlTemplate: doc.htmlTemplate ?? '',
      categoryId: idStr,
      categoryName: idStr ? (nameById.get(idStr) ?? null) : null,
      canEdit: canEditEmailTemplate(
        doc,
        event.context.auth,
        await emailTemplateEditIsAdminOnly(event.context.auth)
      ),
      canDelete: canWriteEmailTemplate(doc, event.context.auth),
      createdAt: doc.createdAt?.toISOString?.() ?? null,
      updatedAt: doc.updatedAt?.toISOString?.() ?? null,
      ...(approval ?? {})
    }
  }
})
