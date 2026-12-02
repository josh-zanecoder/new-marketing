import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { requireTenantAdvancedRecipientFiltering } from '@server/utils/requireTenantAdvancedRecipientFiltering'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { withMarketableContactFilter } from '@server/utils/contact/marketableContact'
import { parseAudienceKey } from '@server/utils/recipient/recipientListAudience'
import { recipientFilterContactValueOptions } from '@server/utils/recipient/recipientFilterContactValues'
import { BUILTIN_FILTERS, BUILTIN_FILTER_PREFIX, builtinFilterDoc, keepBuiltinFilter } from '~~/shared/campaignBuiltinFilters'

const EMAIL_AVAILABILITY_OPTIONS = ['has', 'missing']

/**
 * Advanced Recipient Filtering: the standard contact fields (state, city, ZIP, company, source, …)
 * as filter choices for one contact type, with the values the caller's contacts already hold.
 * Fields no contact has a value for are left out so the picker only offers useful choices.
 */
export default defineEventHandler(async (event) => {
  const { auth } = await requireTenantAdvancedRecipientFiltering(event)

  const audience = parseAudienceKey(getQuery(event).audience)
  if (!audience) return { filters: [] }

  const conn = await getTenantConnectionFromEvent(event)
  const docs = BUILTIN_FILTERS.map((def) => builtinFilterDoc(`builtin:${def.key}`, audience)!)

  const optionsById = await recipientFilterContactValueOptions({
    tenantConn: conn,
    contactFilter: mergeTenantOwnerEmailScopeFilter(withMarketableContactFilter({}), auth) as Record<
      string,
      unknown
    >,
    filterDocs: docs
  })

  const filters = docs.map((doc) => {
    const valueOptions =
      doc._id === 'builtin:email_availability'
        ? EMAIL_AVAILABILITY_OPTIONS
        : (optionsById.get(doc._id) ?? [])
    return {
      id: doc._id,
      tenantId: '',
      name: doc.name,
      contactType: doc.contactType,
      property: doc.property,
      propertyType: doc.propertyType,
      propertyValue: '',
      valuesFromContacts: doc._id === 'builtin:email_availability' ? true : doc.valuesFromContacts,
      valueOptions,
      enabled: true
    }
  })
  return {
    // Address dropdowns stay even with no values yet, so the form never loses State/City/ZIP.
    filters: filters.filter((f) =>
      keepBuiltinFilter(f.id.slice(BUILTIN_FILTER_PREFIX.length), f.valuesFromContacts, f.valueOptions.length)
    )
  }
})
