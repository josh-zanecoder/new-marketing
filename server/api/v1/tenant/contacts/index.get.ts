import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { dedupeContactsByEmail } from '@server/utils/contact/dedupeContactsByEmail'
import { contactFirstLastFromDoc, formatContactFullName } from '@server/utils/contactPersonName'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { isLendingQbStatusEnabledForConnection } from '@server/utils/recipient/lendingQbStatusFeature'
import { loanFileSummaries } from '@server/utils/contact/loanFiles'
import {
  lendingQbCategoryOf,
  lendingQbCategoryOfKey,
  lendingQbStatusDisplayLabel
} from '~~/shared/lendingQbStatusCategories'
import { marketingStatusCategoryLabel } from '~~/shared/marketingStatusCategories'

type ContactDoc = {
  _id: unknown
  externalId?: string
  source?: string
  contactKind?: string
  contactType?: string[]
  firstName?: string
  lastName?: string
  name?: string
  email?: string
  phone?: string
  company?: string
  channel?: string
  loanStatus?: string
  loanStatusKey?: string
  loanStatusUpdatedAt?: Date
  loanNumber?: string
  applicationNumber?: string
  loanFiles?: unknown
  loanPropertyAddress?: {
    street?: string
    city?: string
    state?: string
    zip?: string
  }
  metadata?: Record<string, unknown>
  isUnsubscribe?: boolean
  address?: {
    street?: string
    unit?: string
    city?: string
    state?: string
    county?: string
  }
  createdAt?: Date
  updatedAt?: Date
}

type ContactTypeLean = {
  key?: string
  label?: string
  enabled?: boolean
  sortOrder?: number
}

function typeKeyDisplayLabel(keyRaw: string, labelByKey: Map<string, string>): string {
  const key = keyRaw.trim().toLowerCase()
  if (!key) return '—'
  return labelByKey.get(key) ?? keyRaw.trim()
}

function effectiveContactTypeKeys(doc: ContactDoc): string[] {
  const fromArr = Array.isArray(doc.contactType)
    ? doc.contactType.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
    : []
  if (fromArr.length) return [...new Set(fromArr)]
  const k = String((doc as { contactKind?: string }).contactKind ?? '').trim().toLowerCase()
  return k ? [k] : []
}

export default defineEventHandler(async (event) => {
  const conn = await getTenantConnectionFromEvent(event)
  const { Contact, ContactType } = getTenantClientModels(conn)

  const auth = event.context.auth as unknown
  const filter = mergeTenantOwnerEmailScopeFilter({ deletedAt: null }, auth)

  const [total, raw, typeDocs, lendingQbEnabled] = await Promise.all([
    Contact.countDocuments(filter),
    Contact.find(filter)
      .sort({ updatedAt: -1 })
      .lean()
      .exec(),
    ContactType.find({ enabled: { $ne: false } })
      .sort({ sortOrder: 1, key: 1 })
      .lean()
      .exec(),
    isLendingQbStatusEnabledForConnection(conn)
  ])

  const labelByKey = new Map<string, string>()
  const contactTypes = (typeDocs as ContactTypeLean[]).map((d) => {
    const key = String(d.key ?? '').trim().toLowerCase()
    const label = String(d.label ?? '').trim() || key
    if (key) labelByKey.set(key, label)
    return {
      key,
      label,
      sortOrder: Number(d.sortOrder ?? 0)
    }
  })

  const rows = raw as ContactDoc[]
  const contacts = dedupeContactsByEmail(rows.map((c) => {
    const meta = c.metadata && typeof c.metadata === 'object' ? c.metadata : {}
    const ownerRaw = meta && typeof meta.ownerEmail === 'string' ? meta.ownerEmail : ''
    const { firstName, lastName } = contactFirstLastFromDoc(c)
    const typeKeys = effectiveContactTypeKeys(c)
    const primaryKey = typeKeys[0] || ''
    const loanStatus = lendingQbEnabled && typeof c.loanStatus === 'string' ? c.loanStatus.trim() : ''
    const loanStatusCategory = loanStatus
      ? (lendingQbCategoryOfKey(c.loanStatusKey) ?? lendingQbCategoryOf(loanStatus))
      : null
    const loanStatusCategoryLabel = loanStatusCategory
      ? marketingStatusCategoryLabel(loanStatusCategory)
      : ''
    return {
    id: String(c._id),
    externalId: c.externalId ?? '',
    source: c.source ?? '',
    /** Same keys as tenant `contact_types` (may be empty on very old rows). */
    contactType: typeKeys,
    primaryTypeLabel: typeKeyDisplayLabel(primaryKey, labelByKey),
    contactTypeLabels: typeKeys.map((key) => typeKeyDisplayLabel(key, labelByKey)),
    firstName,
    lastName,
    name: formatContactFullName(firstName, lastName),
    email: c.email ?? '',
    phone: c.phone ?? '',
    company: c.company ?? '',
    channel: c.channel ?? '',
    ownerEmail: ownerRaw,
    priority: typeof meta.priority === 'string' ? meta.priority.trim() : '',
    brokerRole: typeof meta.brokerRole === 'string' ? meta.brokerRole.trim() : '',
    ...(lendingQbEnabled
      ? {
          loanStatus,
          loanStatusCategory,
          loanStatusCategoryLabel,
          loanStatusUpdatedAt: c.loanStatusUpdatedAt?.toISOString?.() ?? null
        }
      : {}),
    address: {
      street: c.address?.street ?? '',
      unit: c.address?.unit ?? '',
      city: c.address?.city ?? '',
      state: c.address?.state ?? '',
      zip: c.address?.zip ?? '',
      county: c.address?.county ?? ''
    },
    loanPropertyAddress: {
      street: c.loanPropertyAddress?.street ?? '',
      city: c.loanPropertyAddress?.city ?? '',
      state: c.loanPropertyAddress?.state ?? '',
      zip: c.loanPropertyAddress?.zip ?? ''
    },
    loanNumber: c.loanNumber ?? '',
    applicationNumber: c.applicationNumber ?? '',
    loanFiles: loanFileSummaries(c, (raw) => lendingQbStatusDisplayLabel(raw) || raw),
    is_unsubscribe: c.isUnsubscribe === true,
    createdAt: c.createdAt?.toISOString?.() ?? null,
    updatedAt: c.updatedAt?.toISOString?.() ?? null
  }
  }))

  const loadedAll = rows.length === total
  return {
    contacts,
    contactTypes,
    total: loadedAll ? contacts.length : total,
    truncated: !loadedAll,
    lendingQbEnabled
  }
})
