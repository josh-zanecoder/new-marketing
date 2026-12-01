/**
 * Legacy list shapes and persisted Mongo → stable `{ audience, filters, filterMode, criterionJoins }`.
 * For membership **Mongo filter** construction see `recipientListMembershipQuery.ts`.
 */
import type {
  RecipientListCriterion,
  RecipientListCriterionJoin,
  RecipientListFilterMode
} from '@server/types/tenant/recipientList.model'
import { LAST_RESORT_CONTACT_TYPE_KEY } from '@server/utils/contact/resolveDefaultContactTypeKey'
import { parseAudienceKey } from '@server/utils/recipient/recipientListAudience'
import {
  recipientFilterPropertyValueTokens,
  splitRecipientFilterValueList
} from '~~/shared/utils/recipientFilterPropertyValue'
import { canonicalRecipientFilterFieldsFromDoc } from './recipientFilterValidation'

export function tokenizePropertyValue(raw: unknown): string[] {
  return splitRecipientFilterValueList(raw)
}

function asAudience(raw: unknown): string {
  return parseAudienceKey(raw) || LAST_RESORT_CONTACT_TYPE_KEY
}

export function legacyFilterToAudienceAndCriteria(
  filter: Record<string, unknown> | null | undefined
): { audience: string; filters: RecipientListCriterion[] } {
  const f = filter ?? {}
  const kinds = f.contactKinds as unknown
  let audience = LAST_RESORT_CONTACT_TYPE_KEY
  if (Array.isArray(kinds) && kinds.length && typeof kinds[0] === 'string') {
    audience = asAudience(kinds[0])
  }

  const filters: RecipientListCriterion[] = []
  const take = (k: string): string =>
    typeof f[k] === 'string' ? (f[k] as string).trim() : ''

  const state = take('state')
  if (state) {
    for (const t of tokenizePropertyValue(state)) filters.push({ property: 'state', value: t })
  }
  const city = take('city')
  if (city) filters.push({ property: 'city', value: city })
  const county = take('county')
  if (county) filters.push({ property: 'county', value: county })
  const zip = take('zip')
  if (zip) filters.push({ property: 'zip', value: zip })
  const channel = take('channel')
  if (channel) filters.push({ property: 'channel', value: channel })
  const company = take('company')
  if (company) filters.push({ property: 'company', value: company })
  const search = take('search')
  if (search) filters.push({ property: 'search', value: search })

  const sources = f.sources
  if (Array.isArray(sources)) {
    for (const s of sources) {
      if (typeof s === 'string' && s.trim()) {
        filters.push({ property: 'source', value: s.trim() })
      }
    }
  }

  return { audience, filters }
}

function mapCriteriaRows(rows: RecipientListCriterion[]): RecipientListCriterion[] {
  return rows.map((c) => ({
    property: String(c.property ?? '').trim() || 'unknown',
    value: String(c.value ?? '').trim()
  }))
}

function filterModeFromDoc(doc: Record<string, unknown>): RecipientListFilterMode {
  return doc.filterMode === 'or' ? 'or' : 'and'
}

function criterionJoinsFromDoc(doc: Record<string, unknown>): RecipientListCriterionJoin[] | undefined {
  const cj = doc.criterionJoins
  if (!Array.isArray(cj)) return undefined
  return cj.map((x) => (x === 'or' ? 'or' : ('and' as const)))
}

export function normalizeRecipientListDoc(
  doc: Record<string, unknown>
): {
  audience: string
  filters: RecipientListCriterion[]
  filterMode: RecipientListFilterMode
  criterionJoins?: RecipientListCriterionJoin[]
} {
  const rows = Array.isArray(doc.filters)
    ? (doc.filters as RecipientListCriterion[])
    : []
  const hasSavedCriteria = rows.some(
    (c) => String(c?.property ?? '').trim() || String(c?.value ?? '').trim()
  )

  const docAudience = parseAudienceKey(doc.audience) || LAST_RESORT_CONTACT_TYPE_KEY

  if (hasSavedCriteria) {
    return {
      audience: docAudience,
      filters: mapCriteriaRows(rows),
      filterMode: filterModeFromDoc(doc),
      criterionJoins: criterionJoinsFromDoc(doc)
    }
  }

  const legacy = doc.filter
  if (legacy && typeof legacy === 'object' && Object.keys(legacy as object).length > 0) {
    const legacyResult = legacyFilterToAudienceAndCriteria(legacy as Record<string, unknown>)
    return { ...legacyResult, filterMode: 'and' }
  }

  if (typeof doc.audience === 'string' && doc.audience.trim()) {
    return {
      audience: docAudience,
      filters: mapCriteriaRows(rows),
      filterMode: filterModeFromDoc(doc),
      criterionJoins: criterionJoinsFromDoc(doc)
    }
  }

  return { audience: LAST_RESORT_CONTACT_TYPE_KEY, filters: [], filterMode: 'and' }
}

export function registryDocToCriteria(doc: {
  property?: string
  propertyType?: string | null
  propertyValue?: string
}): RecipientListCriterion[] {
  const { property, propertyType } = canonicalRecipientFilterFieldsFromDoc(doc)
  const tokens = recipientFilterPropertyValueTokens(doc.propertyValue, property, propertyType)
  if (property === 'none' || !tokens.length) return []

  switch (property) {
    case 'address':
      if (propertyType === 'state') return tokens.map((value) => ({ property: 'state', value }))
      if (propertyType === 'city') return [{ property: 'city', value: tokens[0] ?? '' }]
      if (propertyType === 'county') return [{ property: 'county', value: tokens[0] ?? '' }]
      if (propertyType === 'zip') return [{ property: 'zip', value: tokens[0] ?? '' }]
      if (propertyType === 'street') return [{ property: 'street', value: tokens[0] ?? '' }]
      return []
    case 'channel':
      return [{ property: 'channel', value: tokens[0] ?? '' }]
    case 'company':
      return [{ property: 'company', value: tokens[0] ?? '' }]
    case 'status':
      return [{ property: 'status', value: tokens[0] ?? '' }]
    case 'stage':
      return [{ property: 'stage', value: tokens[0] ?? '' }]
    case 'source':
      return tokens.map((value) => ({ property: 'source', value }))
    case 'email':
      return [{ property: 'email', value: tokens[0] ?? '' }]
    case 'email_availability':
      return [{ property: 'email_availability', value: tokens[0] ?? '' }]
    case 'priority':
      return tokens.map((value) => ({ property: 'priority', value }))
    case 'broker_role':
      return tokens.map((value) => ({ property: 'broker_role', value }))
    case 'account_owner':
      return [{ property: 'account_owner', value: tokens[0] ?? '' }]
    case 'contact_profile':
      if (propertyType === 'profile_type') {
        return tokens.map((value) => ({ property: 'profile_type', value }))
      }
      if (propertyType === 'profile_subtype') {
        return tokens.map((value) => ({ property: 'profile_subtype', value }))
      }
      return []
    case 'relationship_partner':
      if (propertyType === 'partner_email') {
        return tokens.map((value) => ({ property: 'related_partner_email', value }))
      }
      if (propertyType === 'partner_external_id') {
        return tokens.map((value) => ({ property: 'related_partner_external_id', value }))
      }
      if (propertyType === 'partner_type') {
        return tokens.map((value) => ({ property: 'related_partner_type', value }))
      }
      if (propertyType === 'partner_owner_email') {
        return tokens.map((value) => ({ property: 'related_partner_owner_email', value }))
      }
      if (propertyType === 'partner_name') {
        return tokens.map((value) => ({ property: 'related_partner_name', value }))
      }
      return []
    default:
      return []
  }
}

export function suggestFilterRowsFromCriteria(
  audience: string,
  criteria: RecipientListCriterion[],
  registryDocs: Record<string, unknown>[]
): { recipientFilterId: string; listPropertyValue: string }[] {
  const aud = audience.trim().toLowerCase()
  const pool = registryDocs.filter((d) => {
    if (d.enabled !== true) return false
    const ct = String(d.contactType ?? '')
      .trim()
      .toLowerCase()
    return ct === aud
  })
  const used = new Set<string>()
  const rows: { recipientFilterId: string; listPropertyValue: string }[] = []

  for (const c of criteria) {
    const cProp = String(c.property ?? '').trim()
    const cVal = String(c.value ?? '').trim()
    if (!cProp || !cVal) continue

    let matched = false
    for (const doc of pool) {
      const idRaw = doc._id
      const id = idRaw != null ? String(idRaw) : ''
      if (!id || used.has(id)) continue

      const tryValues = [cVal]
      const reg = typeof doc.propertyValue === 'string' ? doc.propertyValue.trim() : ''
      if (reg && !tryValues.includes(reg)) tryValues.push(reg)

      for (const pv of tryValues) {
        const crits = registryDocToCriteria({
          ...doc,
          propertyValue: pv
        } as Parameters<typeof registryDocToCriteria>[0])
        if (crits.some((x) => x.property === cProp && x.value === cVal)) {
          rows.push({ recipientFilterId: id, listPropertyValue: cVal })
          used.add(id)
          matched = true
          break
        }
      }
      if (matched) break
    }
  }

  return rows
}
