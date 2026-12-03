import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { requireTenantAdvancedRecipientFiltering } from '@server/utils/requireTenantAdvancedRecipientFiltering'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { withMarketableContactFilter } from '@server/utils/contact/marketableContact'
import { formatPersonDisplayName } from '~~/shared/formatPersonDisplayName'
import { parseAudienceKey } from '@server/utils/recipient/recipientListAudience'
import { isAllTypesAudience } from '~~/shared/recipientAudience'
import {
  PREVIEW_VALID_EMAIL_REGEX,
  previewSearchClause
} from '@server/utils/recipient/previewAudiencePipeline'

const MAX_EMAIL_OPTIONS = 30

/**
 * Advanced Recipient Filtering: the "Specific email" picker.
 * Marketable contacts of the chosen contact type that have a usable email, searchable by name or
 * email with `q`. One row per distinct email.
 */
export default defineEventHandler(async (event) => {
  const { auth } = await requireTenantAdvancedRecipientFiltering(event)

  const query = getQuery(event)
  const audience = parseAudienceKey(query.audience)
  const searchClause = previewSearchClause(query.q)

  const conn = await getTenantConnectionFromEvent(event)
  const { Contact } = getTenantClientModels(conn)

  const base = mergeTenantOwnerEmailScopeFilter(
    withMarketableContactFilter({
      // "All types" (and no audience) adds no contact type limit.
      ...(audience && !isAllTypesAudience(audience) ? { contactType: audience } : {}),
      email: { $regex: PREVIEW_VALID_EMAIL_REGEX, $options: 'i' }
    }),
    auth
  ) as Record<string, unknown>

  const rows = (await Contact.find(searchClause ? { $and: [base, searchClause] } : base)
    .select('email firstName lastName')
    .sort({ email: 1 })
    .limit(MAX_EMAIL_OPTIONS * 3)
    .lean()
    .exec()) as Array<{ email?: string; firstName?: string; lastName?: string }>

  const seen = new Set<string>()
  const emails: { email: string; name: string }[] = []
  for (const row of rows) {
    const email = String(row.email ?? '').trim().toLowerCase()
    if (!email || seen.has(email)) continue
    seen.add(email)
    emails.push({
      email,
      name: formatPersonDisplayName({ firstName: row.firstName, lastName: row.lastName }) || email
    })
    if (emails.length >= MAX_EMAIL_OPTIONS) break
  }

  return { emails }
})
