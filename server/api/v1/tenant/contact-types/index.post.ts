import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { requireTenantAddContactType } from '@server/utils/requireTenantAddContactType'
import {
  CONTACT_TYPE_LABEL_MAX_LENGTH,
  contactTypeKeyFromLabel
} from '~~/shared/utils/contactTypeKey'

/**
 * Tenant creates a contact type (for example "Realtor") from the Add contact form.
 * Only for tenants the superadmin turned "Add contact types" on for. The new type is
 * enabled and listed after the existing ones; existing types are never modified.
 */
export default defineEventHandler(async (event) => {
  await requireTenantAddContactType(event)

  const body = await readBody<{ label?: unknown }>(event).catch(() => null)
  const label = typeof body?.label === 'string' ? body.label.trim().replace(/\s+/g, ' ') : ''
  if (!label) {
    throw createError({ statusCode: 400, message: 'Contact type name is required' })
  }
  if (label.length > CONTACT_TYPE_LABEL_MAX_LENGTH) {
    throw createError({
      statusCode: 400,
      message: `Contact type name must be ${CONTACT_TYPE_LABEL_MAX_LENGTH} characters or fewer`
    })
  }
  const key = contactTypeKeyFromLabel(label)
  if (!key) {
    throw createError({
      statusCode: 400,
      message: 'Contact type name must include letters or numbers'
    })
  }

  const conn = await getTenantConnectionFromEvent(event)
  const { ContactType } = getTenantClientModels(conn)

  const existing = await ContactType.findOne({ key }).select({ _id: 1 }).lean().exec()
  if (existing) {
    throw createError({ statusCode: 409, message: 'A contact type with this name already exists' })
  }

  const last = await ContactType.findOne({})
    .sort({ sortOrder: -1 })
    .select({ sortOrder: 1 })
    .lean<{ sortOrder?: number }>()
    .exec()
  const sortOrder = (Number.isFinite(last?.sortOrder) ? Number(last?.sortOrder) : 0) + 1

  try {
    const doc = await ContactType.create({ key, label, enabled: true, sortOrder })
    return {
      ok: true,
      contactType: {
        key: doc.key,
        label: doc.label,
        sortOrder: doc.sortOrder,
        enabled: doc.enabled !== false
      }
    }
  } catch (e: unknown) {
    if (e && typeof e === 'object' && 'code' in e && (e as { code?: number }).code === 11000) {
      throw createError({ statusCode: 409, message: 'A contact type with this name already exists' })
    }
    throw e
  }
})
