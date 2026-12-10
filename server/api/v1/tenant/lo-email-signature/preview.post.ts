import { isRegisteredTenantAuthContext } from '@server/tenant/registry-auth'
import {
  getDefaultLoEmailSignatureHtmlTemplate,
  renderLoEmailSignatureHtml
} from '~~/shared/emailLoSignature'

/**
 * Tenant API key: render a preview of LO signature HTML with sample LO fields.
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth as unknown
  if (!isRegisteredTenantAuthContext(auth)) {
    throw createError({ statusCode: 401, message: 'Unauthorized' })
  }

  const body = await readBody<{ html?: unknown }>(event)
  const raw =
    typeof body?.html === 'string'
      ? body.html
      : body?.html === null
        ? null
        : undefined
  const template =
    raw === undefined ? getDefaultLoEmailSignatureHtmlTemplate() : raw?.trim() || null

  const previewHtml = renderLoEmailSignatureHtml(template, {
    name: 'Sara Bertocchi',
    title: 'Loan Officer',
    phone: '(586) 894-7969',
    email: 's.bertocchi@sistarmortgage.com',
    nmls: '123456'
  })

  return { ok: true as const, previewHtml }
})
