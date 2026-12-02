/**
 * Mongo **Contact** filter for recipient list membership + **rebuild** of `recipient_list_members`.
 * Criteria → query: `buildContactFilterQuery` (and row/flat helpers). Writes: `rebuildRecipientListMembers`.
 */
import type { Connection, FilterQuery } from 'mongoose'
import type mongoose from 'mongoose'
import { isDuplicateKeyOnlyBulkWriteError } from '@server/lib/mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type {
  RecipientListCriterion,
  RecipientListCriterionJoin,
  RecipientListFilterMode,
  RecipientListMembershipScope
} from '@server/types/tenant/recipientList.model'
import { audienceBaseQuery } from '@server/utils/contact/contactTypeWrite'
import { usStateMatchValues } from '~~/shared/utils/usStates'
import { zipMatchPattern } from '~~/shared/utils/zipCode'
import { countyBaseName, countyMatchPattern } from '~~/shared/utils/countyName'
import {
  mergeContactOwnerScopeFilter,
  mergeTenantOwnerEmailScopeFilter
} from '@server/utils/contactOwnerFilter'
import { recipientListExcludedContactIds } from '@server/utils/recipient/recipientListMutation'
import { PREVIEW_VALID_EMAIL_REGEX } from '@server/utils/recipient/previewAudiencePipeline'
import { withAudienceStatusScopeForTenant } from '@server/utils/recipient/audienceStatusScope'

const MEMBER_INSERT_BATCH = 1000

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Audience filter match for `contact_profile` type/subtype keys: ignores case and treats
 * spaces, underscores, and hyphens as interchangeable separators (e.g. `real estate` matches `real_estate`).
 */
function profileKeyFlexibleRegex(raw: string): RegExp | null {
  const s = String(raw ?? '').trim()
  if (!s) return null
  const parts = s.toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length > 0)
  if (parts.length === 0) return null
  const body = parts.map((p) => escapeRegex(p)).join('[\\s_-]*')
  return new RegExp(`^${body}$`, 'i')
}

function contactProfileTypeKeyMatchQuery(value: string): Record<string, unknown> {
  const re = profileKeyFlexibleRegex(value)
  if (!re) return {}
  return { 'contactProfile.typeKey': { $regex: re } }
}

function contactProfileSubtypeMatchQuery(value: string): Record<string, unknown> {
  const re = profileKeyFlexibleRegex(value)
  if (!re) return {}
  return { 'contactProfile.subtypeKeys': { $regex: re } }
}

function canonicalCriterionKey(raw: string): string {
  return String(raw ?? '').trim().toLowerCase()
}

/** One role inside a comma-separated `metadata.brokerRole` list, such as `Loan Officer, Processor`. */
function brokerRoleTokenQuery(value: string): Record<string, unknown> {
  return {
    'metadata.brokerRole': {
      $regex: new RegExp(`(?:^|,)\\s*${escapeRegex(value.trim())}\\s*(?:,|$)`, 'i')
    }
  }
}

function brokerRoleOrMatch(values: string[]): Record<string, unknown> {
  const uniq = [...new Set(values.map((v) => v.trim()).filter(Boolean))]
  if (uniq.length === 0) return {}
  if (uniq.length === 1) {
    const only = uniq[0]
    if (!only) return {}
    return brokerRoleTokenQuery(only)
  }
  return { $or: uniq.map((v) => brokerRoleTokenQuery(v)) }
}

/** Home address or the loan file property address that the recipient list displays. */
function addressOrLoanMatch(
  sub: 'state' | 'city' | 'zip' | 'county',
  value: string
): Record<string, unknown> {
  // A state is stored as "TX" on some contacts and "Texas" on others: either one is a match.
  if (sub === 'zip') {
    const re = new RegExp(zipMatchPattern(value), 'i')
    return { $or: [{ 'address.zip': { $regex: re } }, { 'loanPropertyAddress.zip': { $regex: re } }] }
  }
  if (sub === 'county' && countyBaseName(value)) {
    const re = new RegExp(countyMatchPattern(value), 'i')
    return { $or: [{ 'address.county': { $regex: re } }, { 'loanPropertyAddress.county': { $regex: re } }] }
  }
  const spellings = sub === 'state' ? usStateMatchValues(value) : [value]
  return {
    $or: spellings.flatMap((spelling) => [
      exactField(`address.${sub}`, spelling),
      exactField(`loanPropertyAddress.${sub}`, spelling)
    ])
  }
}

function addressOrLoanOrMatch(
  sub: 'state' | 'city' | 'zip' | 'county',
  values: string[]
): Record<string, unknown> {
  const parts = values.map((value) => addressOrLoanMatch(sub, value))
  if (parts.length === 1) return parts[0] ?? {}
  return { $or: parts }
}

function streetMatch(value: string): Record<string, unknown> {
  const re = new RegExp(escapeRegex(value), 'i')
  return {
    $or: [{ 'address.street': { $regex: re } }, { 'loanPropertyAddress.street': { $regex: re } }]
  }
}

/** `has` = a sendable email. `missing` = blank or not a usable address. */
function emailAvailabilityMatch(value: string): Record<string, unknown> | null {
  const key = value.trim().toLowerCase()
  const hasEmail = { email: { $regex: PREVIEW_VALID_EMAIL_REGEX, $options: 'i' } }
  if (key === 'has') return hasEmail
  if (key === 'missing') return { $nor: [hasEmail] }
  return null
}

function exactField(path: string, value: string): Record<string, unknown> {
  return {
    [path]: { $regex: new RegExp(`^${escapeRegex(value)}$`, 'i') }
  }
}

function orExactField(path: string, values: string[]): Record<string, unknown> {
  const uniq = [...new Set(values)].filter(Boolean)
  if (uniq.length === 0) return {}
  if (uniq.length === 1) {
    const only = uniq[0]
    if (only === undefined) return {}
    return exactField(path, only)
  }
  return { $or: uniq.map((v) => exactField(path, v)) }
}

/** Partner relationship by email; accept current + legacy metadata paths. */
function relatedPartnerEmailMatch(value: string): Record<string, unknown> {
  return {
    $or: [
      exactField('metadata.relationships.partnerEmails', value),
      exactField('metadata.relationships.partnerExternalIds', value),
      exactField('metadata.relationships.partnerOwnerEmails', value)
    ]
  }
}

function relatedPartnerEmailOrMatch(values: string[]): Record<string, unknown> {
  const uniq = [...new Set(values)].filter(Boolean)
  if (uniq.length === 0) return {}
  if (uniq.length === 1) {
    const only = uniq[0]
    if (!only) return {}
    return relatedPartnerEmailMatch(only)
  }
  return { $or: uniq.map((v) => relatedPartnerEmailMatch(v)) }
}

function relatedPartnerExternalIdMatch(value: string): Record<string, unknown> {
  return exactField('metadata.relationships.partnerExternalIds', value)
}

function relatedPartnerExternalIdOrMatch(values: string[]): Record<string, unknown> {
  const uniq = [...new Set(values)].filter(Boolean)
  if (uniq.length === 0) return {}
  if (uniq.length === 1) {
    const only = uniq[0]
    if (!only) return {}
    return relatedPartnerExternalIdMatch(only)
  }
  return { $or: uniq.map((v) => relatedPartnerExternalIdMatch(v)) }
}

function criterionToLeaf(row: RecipientListCriterion): Record<string, unknown> | null {
  const prop = canonicalCriterionKey(row.property)
  const val = String(row.value ?? '').trim()
  if (!prop || !val) return null

  switch (prop) {
    case 'state':
      return addressOrLoanMatch('state', val)
    case 'city':
      return addressOrLoanMatch('city', val)
    case 'county':
      return addressOrLoanMatch('county', val)
    case 'zip':
      return addressOrLoanMatch('zip', val)
    case 'street':
      return streetMatch(val)
    case 'email_availability':
      return emailAvailabilityMatch(val)
    case 'channel':
      return exactField('channel', val)
    case 'company':
      return exactField('company', val)
    case 'status':
      return exactField('status', val)
    case 'stage':
      return exactField('stage', val)
    case 'source':
      return exactField('source', val)
    case 'email':
      return exactField('email', val)
    case 'priority':
      return exactField('metadata.priority', val)
    case 'broker_role':
      return brokerRoleTokenQuery(val)
    case 'account_owner':
      return exactField('metadata.ownerEmail', val)
    case 'profile_type': {
      const q = contactProfileTypeKeyMatchQuery(val)
      return Object.keys(q).length ? q : null
    }
    case 'profile_subtype': {
      const q = contactProfileSubtypeMatchQuery(val)
      return Object.keys(q).length ? q : null
    }
    case 'related_partner_external_id':
      return relatedPartnerExternalIdMatch(val)
    case 'related_partner_email':
      return relatedPartnerEmailMatch(val)
    case 'related_partner_type':
      return exactField('metadata.relationships.partnerTypeKeys', val)
    case 'related_partner_owner_email':
      return exactField('metadata.relationships.partnerOwnerEmails', val)
    case 'related_partner_name':
      return exactField('metadata.relationships.partnerNames', val)
    case 'search':
      return {
        $or: [
          { firstName: { $regex: new RegExp(escapeRegex(val), 'i') } },
          { lastName: { $regex: new RegExp(escapeRegex(val), 'i') } },
          { name: { $regex: new RegExp(escapeRegex(val), 'i') } },
          { email: { $regex: new RegExp(escapeRegex(val), 'i') } }
        ]
      }
    default:
      return null
  }
}

function buildAndMode(
  audience: string,
  filters: RecipientListCriterion[]
): FilterQuery<Record<string, unknown>> {
  const base: FilterQuery<Record<string, unknown>> = audienceBaseQuery(audience)
  if (!filters.length) return base

  const byProp = new Map<string, string[]>()
  for (const row of filters) {
    const key = canonicalCriterionKey(row.property)
    const val = String(row.value ?? '').trim()
    if (!key || !val) continue
    const list = byProp.get(key) ?? []
    list.push(val)
    byProp.set(key, list)
  }

  const andParts: Record<string, unknown>[] = []
  for (const [prop, values] of byProp) {
    const uniq = [...new Set(values)].filter(Boolean)
    if (!uniq.length) continue
    switch (prop) {
      case 'state':
        andParts.push(addressOrLoanOrMatch('state', uniq))
        break
      case 'city':
        andParts.push(addressOrLoanOrMatch('city', uniq))
        break
      case 'county':
        andParts.push(addressOrLoanOrMatch('county', uniq))
        break
      case 'zip':
        andParts.push(addressOrLoanOrMatch('zip', uniq))
        break
      case 'street': {
        const ors = uniq.map((v) => streetMatch(v))
        if (ors.length === 1) {
          const one = ors[0]
          if (one) andParts.push(one)
        } else {
          andParts.push({ $or: ors })
        }
        break
      }
      case 'email_availability': {
        const parts = uniq
          .map((value) => emailAvailabilityMatch(value))
          .filter((part): part is Record<string, unknown> => part != null)
        if (parts.length === 1 && parts[0]) andParts.push(parts[0])
        else if (parts.length > 1) andParts.push({ $or: parts })
        break
      }
      case 'channel':
        andParts.push(orExactField('channel', uniq))
        break
      case 'company':
        andParts.push(orExactField('company', uniq))
        break
      case 'status':
        andParts.push(orExactField('status', uniq))
        break
      case 'stage':
        andParts.push(orExactField('stage', uniq))
        break
      case 'source':
        andParts.push(orExactField('source', uniq))
        break
      case 'email':
        andParts.push(orExactField('email', uniq))
        break
      case 'priority':
        andParts.push(orExactField('metadata.priority', uniq))
        break
      case 'broker_role':
        andParts.push(brokerRoleOrMatch(uniq))
        break
      case 'account_owner':
        andParts.push(orExactField('metadata.ownerEmail', uniq))
        break
      case 'profile_type': {
        const ors = uniq
          .map((v) => contactProfileTypeKeyMatchQuery(v))
          .filter((o) => Object.keys(o).length > 0)
        if (!ors.length) break
        if (ors.length === 1) {
          const one = ors[0]
          if (one) andParts.push(one)
        } else {
          andParts.push({ $or: ors })
        }
        break
      }
      case 'profile_subtype': {
        const ors = uniq
          .map((v) => contactProfileSubtypeMatchQuery(v))
          .filter((o) => Object.keys(o).length > 0)
        if (!ors.length) break
        if (ors.length === 1) {
          const one = ors[0]
          if (one) andParts.push(one)
        } else {
          andParts.push({ $or: ors })
        }
        break
      }
      case 'related_partner_external_id':
        andParts.push(relatedPartnerExternalIdOrMatch(uniq))
        break
      case 'related_partner_email':
        andParts.push(relatedPartnerEmailOrMatch(uniq))
        break
      case 'related_partner_type':
        andParts.push(orExactField('metadata.relationships.partnerTypeKeys', uniq))
        break
      case 'related_partner_owner_email':
        andParts.push(orExactField('metadata.relationships.partnerOwnerEmails', uniq))
        break
      case 'related_partner_name':
        andParts.push(orExactField('metadata.relationships.partnerNames', uniq))
        break
      case 'search': {
        const v = uniq[0]
        if (v) {
          andParts.push({
            $or: [
              { firstName: { $regex: new RegExp(escapeRegex(v), 'i') } },
              { lastName: { $regex: new RegExp(escapeRegex(v), 'i') } },
              { name: { $regex: new RegExp(escapeRegex(v), 'i') } },
              { email: { $regex: new RegExp(escapeRegex(v), 'i') } }
            ]
          })
        }
        break
      }
      default:
        break
    }
  }

  if (!andParts.length) return base
  return { ...base, $and: andParts }
}

function combineCriteriaGroup(
  criteria: RecipientListCriterion[]
): Record<string, unknown> | null {
  const leaves: Record<string, unknown>[] = []
  for (const c of criteria) {
    const leaf = criterionToLeaf(c)
    if (leaf && Object.keys(leaf).length) leaves.push(leaf)
  }
  if (!leaves.length) return null
  if (leaves.length === 1) return leaves[0] ?? null
  return { $or: leaves }
}

/** One parenthesized group of filter rows, then how those groups combine. */
export type NestedFilterGroup = {
  rowGroups: RecipientListCriterion[][]
  joins: ('and' | 'or')[]
}

/** Left-associative: (...((L0 op0 L1) op1 L2) ...). */
function foldLeftAssociativeChain(
  leaves: Record<string, unknown>[],
  joins: ('and' | 'or')[]
): Record<string, unknown> {
  const first = leaves[0]
  if (first === undefined) return {}
  let acc: Record<string, unknown> = first
  for (let i = 1; i < leaves.length; i++) {
    const leaf = leaves[i]
    if (!leaf) continue
    const opKey = joins[i - 1] === 'or' ? '$or' : '$and'
    acc = { [opKey]: [acc, leaf] }
  }
  return acc
}

function mergeAudienceWithExpr(
  audience: string,
  expr: Record<string, unknown>
): FilterQuery<Record<string, unknown>> {
  const base: FilterQuery<Record<string, unknown>> = audienceBaseQuery(audience)
  return { ...base, ...expr } as FilterQuery<Record<string, unknown>>
}

function expressionFromRowGroups(
  rowGroups: RecipientListCriterion[][],
  joins: ('and' | 'or')[]
): Record<string, unknown> | null {
  const rowLeaves: Record<string, unknown>[] = []
  for (const g of rowGroups) {
    const part = combineCriteriaGroup(g)
    if (part && Object.keys(part).length) rowLeaves.push(part)
  }
  if (rowLeaves.length === 0) return null
  if (rowLeaves.length === 1) return rowLeaves[0] ?? null
  const need = rowLeaves.length - 1
  const norm: ('and' | 'or')[] = []
  for (let i = 0; i < need; i++) {
    norm[i] = joins[i] === 'or' ? 'or' : 'and'
  }
  return foldLeftAssociativeChain(rowLeaves, norm)
}

/**
 * `(group) join (group)`. Each group is its own left-associative chain, so
 * (1 OR 2) AND (a OR b) is not the same as 1 OR 2 AND a OR b.
 */
export function buildNestedFilterQuery(
  audience: string,
  groups: NestedFilterGroup[],
  groupJoins: ('and' | 'or')[]
): FilterQuery<Record<string, unknown>> {
  const base: FilterQuery<Record<string, unknown>> = audienceBaseQuery(audience)
  const exprs: Record<string, unknown>[] = []
  for (const group of groups) {
    const expr = expressionFromRowGroups(group.rowGroups, group.joins)
    if (expr && Object.keys(expr).length) exprs.push(expr)
  }
  if (exprs.length === 0) return base
  if (exprs.length === 1) {
    const one = exprs[0]
    return one ? mergeAudienceWithExpr(audience, one) : base
  }
  const need = exprs.length - 1
  const norm: ('and' | 'or')[] = []
  for (let i = 0; i < need; i++) {
    norm[i] = groupJoins[i] === 'or' ? 'or' : 'and'
  }
  return mergeAudienceWithExpr(audience, foldLeftAssociativeChain(exprs, norm))
}

/** One leaf per filter row (OR inside row when a row expands to multiple criteria). */
export function buildRowChainQuery(
  audience: string,
  rowGroups: RecipientListCriterion[][],
  joins: ('and' | 'or')[]
): FilterQuery<Record<string, unknown>> {
  const base: FilterQuery<Record<string, unknown>> = audienceBaseQuery(audience)
  const rowLeaves: Record<string, unknown>[] = []
  for (const g of rowGroups) {
    const part = combineCriteriaGroup(g)
    if (part && Object.keys(part).length) rowLeaves.push(part)
  }
  if (rowLeaves.length === 0) return base
  if (rowLeaves.length === 1) {
    const one = rowLeaves[0]
    return one ? mergeAudienceWithExpr(audience, one) : base
  }
  const need = rowLeaves.length - 1
  const norm: ('and' | 'or')[] = []
  for (let i = 0; i < need; i++) {
    norm[i] = joins[i] === 'or' ? 'or' : 'and'
  }
  return mergeAudienceWithExpr(audience, foldLeftAssociativeChain(rowLeaves, norm))
}

/** Single chain over flat criteria (no row grouping); same left-associative semantics. */
export function buildFlatCriterionChainQuery(
  audience: string,
  criteria: RecipientListCriterion[],
  joins: ('and' | 'or')[]
): FilterQuery<Record<string, unknown>> {
  const base: FilterQuery<Record<string, unknown>> = audienceBaseQuery(audience)
  const leaves: Record<string, unknown>[] = []
  for (const c of criteria) {
    const leaf = criterionToLeaf(c)
    if (leaf && Object.keys(leaf).length) leaves.push(leaf)
  }
  if (leaves.length === 0) return base
  if (leaves.length === 1) {
    const one = leaves[0]
    return one ? mergeAudienceWithExpr(audience, one) : base
  }
  const need = leaves.length - 1
  const norm: ('and' | 'or')[] = []
  for (let i = 0; i < need; i++) {
    norm[i] = joins[i] === 'or' ? 'or' : 'and'
  }
  return mergeAudienceWithExpr(audience, foldLeftAssociativeChain(leaves, norm))
}

function buildAndModeGrouped(
  audience: string,
  groups: RecipientListCriterion[][]
): FilterQuery<Record<string, unknown>> {
  const base: FilterQuery<Record<string, unknown>> = audienceBaseQuery(audience)

  const nonEmpty = groups.filter((g) => g.length > 0)
  if (!nonEmpty.length) return base

  const andParts: Record<string, unknown>[] = []
  for (const g of nonEmpty) {
    const part = combineCriteriaGroup(g)
    if (part) andParts.push(part)
  }

  if (!andParts.length) return base
  if (andParts.length === 1) return { ...base, ...andParts[0] }
  return { ...base, $and: andParts }
}

function buildOrMode(
  audience: string,
  filters: RecipientListCriterion[]
): FilterQuery<Record<string, unknown>> {
  const base: FilterQuery<Record<string, unknown>> = audienceBaseQuery(audience)
  if (!filters.length) return base

  const orParts: Record<string, unknown>[] = []
  for (const row of filters) {
    const leaf = criterionToLeaf(row)
    if (leaf && Object.keys(leaf).length) orParts.push(leaf)
  }

  if (!orParts.length) return base
  if (orParts.length === 1) return { ...base, ...orParts[0] }
  return { ...base, $or: orParts }
}

export function buildContactFilterQuery(
  audience: string,
  filters: RecipientListCriterion[],
  filterMode: RecipientListFilterMode = 'and',
  criterionGroups?: RecipientListCriterion[][],
  /** When length matches row-group gaps or flat filter gaps, overrides grouped/flat AND defaults. */
  storedCriterionJoins?: ('and' | 'or')[] | null
): FilterQuery<Record<string, unknown>> {
  const groups = (criterionGroups ?? []).filter((g) => g.length > 0)

  if (Array.isArray(storedCriterionJoins) && groups.length > 0) {
    const need = groups.length - 1
    if (storedCriterionJoins.length === need) {
      return buildRowChainQuery(audience, groups, storedCriterionJoins)
    }
  }

  if (
    Array.isArray(storedCriterionJoins) &&
    groups.length === 0 &&
    filters.length > 0
  ) {
    const need = Math.max(0, filters.length - 1)
    if (storedCriterionJoins.length === need) {
      return buildFlatCriterionChainQuery(audience, filters, storedCriterionJoins)
    }
  }

  if (filterMode === 'or') return buildOrMode(audience, filters)
  if (groups.length > 0) {
    return buildAndModeGrouped(audience, groups)
  }
  return buildAndMode(audience, filters)
}

export async function rebuildRecipientListMembers(
  tenantConn: Connection,
  listId: mongoose.Types.ObjectId,
  audience: string,
  filters: RecipientListCriterion[],
  filterMode: RecipientListFilterMode,
  criterionGroups: RecipientListCriterion[][],
  auth: unknown,
  membershipScope: RecipientListMembershipScope,
  membershipOwnerEmails: string[],
  storedCriterionJoins?: RecipientListCriterionJoin[] | null,
  nested?: { groups: NestedFilterGroup[]; groupJoins: ('and' | 'or')[] } | null,
  /** LO recipient-list flag: one member per email (duplicate Contact docs collapse). */
  opts?: { dedupeByEmail?: boolean }
): Promise<number> {
  const { Contact, RecipientList, RecipientListMember } = getTenantClientModels(tenantConn)
  await RecipientListMember.deleteMany({ recipientListId: listId })

  const listLean = await RecipientList.findById(listId)
    .select('excludedContactIds audienceStatuses')
    .lean()
  const excludedIds = recipientListExcludedContactIds(
    (listLean ?? {}) as { excludedContactIds?: unknown }
  )
  const excludedSet = new Set(excludedIds.map((id) => String(id)))
  const dedupeByEmail = opts?.dedupeByEmail === true
  /**
   * LO recipient-list path only (`dedupeByEmail`, set when allowTenantLoRecipientLists + LO write).
   * Also skip any Contact whose email matches an excluded checklist row.
   */
  const excludedEmails = new Set<string>()
  if (dedupeByEmail && excludedIds.length) {
    const excludedDocs = await Contact.find({ _id: { $in: excludedIds } })
      .select({ email: 1 })
      .lean()
    for (const doc of excludedDocs) {
      const email = String((doc as { email?: string }).email ?? '')
        .trim()
        .toLowerCase()
      if (email.includes('@')) excludedEmails.add(email)
    }
  }

  const nonEmptyGroups = criterionGroups.filter((g) => g.length > 0)
  const groupsForQuery = nonEmptyGroups.length > 0 ? criterionGroups : undefined

  const contactQuery =
    nested && nested.groups.length > 0
      ? buildNestedFilterQuery(audience, nested.groups, nested.groupJoins)
      : buildContactFilterQuery(
          audience,
          filters,
          filterMode,
          groupsForQuery,
          storedCriterionJoins ?? null
        )
  const ownerScopedContactQuery =
    membershipScope === 'tenant'
      ? (contactQuery as Record<string, unknown>)
      : membershipOwnerEmails.length > 0
        ? mergeContactOwnerScopeFilter(
            contactQuery as Record<string, unknown>,
            membershipOwnerEmails
          )
        : mergeTenantOwnerEmailScopeFilter(contactQuery as Record<string, unknown>, auth)
  // Advanced Recipient Filtering: optional borrower-status limit stored on the list.
  const scopedContactQuery = await withAudienceStatusScopeForTenant(
    tenantConn,
    ownerScopedContactQuery,
    (listLean as { audienceStatuses?: unknown } | null)?.audienceStatuses
  )

  type MemberInsert = { recipientListId: typeof listId; contactId: unknown }
  const insertBatch = async (rows: MemberInsert[]) => {
    try {
      await RecipientListMember.insertMany(rows, { ordered: false })
    } catch (err) {
      // Concurrent membership writes can add a row between deleteMany and insert; it is still a member.
      if (!isDuplicateKeyOnlyBulkWriteError(err)) throw err
    }
  }

  let memberCount = 0
  const seen = new Set<string>()
  const seenEmails = new Set<string>()
  const cursor = Contact.find(scopedContactQuery)
    .select(dedupeByEmail ? { _id: 1, email: 1 } : { _id: 1 })
    .lean()
    .cursor()
  let batch: MemberInsert[] = []

  for await (const doc of cursor) {
    const id = String(doc._id)
    if (excludedSet.has(id) || seen.has(id)) continue
    if (dedupeByEmail) {
      const email = String((doc as { email?: string }).email ?? '')
        .trim()
        .toLowerCase()
      if (email.includes('@')) {
        if (excludedEmails.has(email)) continue
        if (seenEmails.has(email)) continue
        seenEmails.add(email)
      }
    }
    seen.add(id)
    batch.push({ recipientListId: listId, contactId: doc._id })
    if (batch.length >= MEMBER_INSERT_BATCH) {
      await insertBatch(batch)
      memberCount += batch.length
      batch = []
    }
  }
  if (batch.length) {
    await insertBatch(batch)
    memberCount += batch.length
  }

  return memberCount
}
