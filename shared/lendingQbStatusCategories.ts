import {
  LENDINGQB_STATUS_TOKEN_PREFIX,
  type MarketingStatusCategoryKey
} from './marketingStatusCategories'

/**
 * LendingQB loan status -> marketing category (exact-name lookup, no keyword guessing).
 *
 * The original LendingQB status is never modified; this only decides which marketing category a
 * contact belongs to. Status names come from "CRM Marketing Integrations - Dynamic Contact
 * Segmentation" and should be reviewed/confirmed with CRM / Operations.
 *
 * Matching is done on a normalized key (see `normalizeLendingQbStatus`), so casing, hyphens,
 * underscores, repeated spaces and the `LQB` / `LOB` / `QB` prefix do not matter, and a leading
 * "Loan " is optional ("Loan Funded" == "Funded", "Loan On-hold" == "On Hold").
 *
 * Statuses that are NOT in this table are intentionally uncategorized (they match no marketing
 * category) and are reported by the audience-options endpoint so Operations can confirm them.
 */

/** Keys are already normalized (lowercase words separated by one space, no source prefix). */
const CATEGORY_STATUS_KEYS: Readonly<Record<MarketingStatusCategoryKey, readonly string[]>> = {
  new_active_leads: [
    'new lead',
    'lead new', // native LendingQB spelling of "New Lead"
    'attempting contact',
    'contacted',
    'pre qual',
    'prequal',
    'pre approved',
    'preapproved',
    'preapproval'
  ],
  active_borrowers: [
    'loan open',
    'pre processing',
    'processing',
    'document check',
    'document check failed',
    'loan submitted',
    'in underwriting',
    'underwriting',
    'approved',
    'final underwriting',
    'clear to close',
    'docs ordered',
    'docs drawn',
    'docs out',
    // Meridian's name for the Docs Out milestone (File Movement portal name is "Package Sent").
    'docs',
    'docs back',
    'docsback',
    'funding conditions',
    'final docs',
    'funding'
  ],
  past_clients: [
    'funded',
    'ready for sale',
    // Meridian's name for the Ready for Sale milestone (File Movement portal name is "Clear to Purchase").
    'clear to purchase',
    'investor conditions',
    'investor conditions sent',
    'shipped',
    'sold',
    'recorded',
    'closed'
  ],
  inactive_leads: [
    'not interested',
    'did not qualify',
    'did not quality', // spelling used in the requirements document
    'denied',
    'canceled',
    'cancelled'
  ],
  on_hold: ['suspended', 'on hold', 'onhold']
}

/**
 * Spellings LendingQB uses for the same status. They merge into one item in the Status Automation
 * picker and match together in rules (e.g. "Lead New" is "New Lead").
 */
const EQUIVALENT_STATUS_KEYS: readonly (readonly string[])[] = [['new lead', 'lead new']]

/** One canonical key per status: normalized, without a leading "loan ", equivalent spellings folded. */
export function canonicalLendingQbStatusKey(raw: unknown): string {
  let key = normalizeLendingQbStatus(raw)
  if (key.startsWith('loan ') && key.length > 'loan '.length) key = key.slice('loan '.length)
  for (const group of EQUIVALENT_STATUS_KEYS) {
    if (group.includes(key)) return group[0]!
  }
  return key
}

/** Every normalized loanStatusKey that counts as this canonical status (for `$in` queries). */
export function lendingQbStatusKeysForCanonical(canonical: string): string[] {
  const bases = new Set<string>([canonical])
  for (const group of EQUIVALENT_STATUS_KEYS) {
    if (group.includes(canonical)) for (const k of group) bases.add(k)
  }
  const out = new Set<string>()
  for (const k of bases) {
    out.add(k)
    out.add(`loan ${k}`)
  }
  return [...out]
}

/**
 * Display list of the statuses in each marketing group (from the CRM Marketing Integrations
 * requirements). Status Automation always shows these, even before a contact has them, so rules can
 * be set up ahead of time. Each name maps to its group via `lendingQbCategoryOf` (see the test).
 */
export const LENDINGQB_STANDARD_STATUSES: Readonly<Record<MarketingStatusCategoryKey, readonly string[]>> = {
  new_active_leads: ['New Lead', 'Attempting Contact', 'Contacted', 'Pre-Qual', 'Pre-approved'],
  active_borrowers: [
    'Loan Open',
    'Pre-Processing',
    'Processing',
    'Loan Document Check',
    'Loan Document Check Failed',
    'Loan Submitted',
    'In Underwriting',
    'Approved',
    'Final Underwriting',
    'Clear to Close',
    'Loan Docs Ordered',
    'Loan Docs Drawn',
    'Docs Out',
    'Docs Back',
    'Funding Conditions',
    'Final Docs',
    'Funding'
  ],
  past_clients: [
    'Funded',
    'Loan Ready For Sale',
    'Loan Investor Conditions',
    'Loan Investor Conditions Sent',
    'Loan Shipped',
    'Loan Sold',
    'Recorded',
    'Loan Closed'
  ],
  inactive_leads: ['Not Interested', 'Did Not Qualify', 'Loan Denied', 'Loan Canceled'],
  on_hold: ['Loan Suspended', 'Loan On-hold']
}

/**
 * Listed in the requirements as "needs clarification". They stay uncategorized until Operations
 * decides; add the normalized key to `CATEGORY_STATUS_KEYS` once confirmed.
 */
export const UNCLEAR_LENDINGQB_STATUS_KEYS: readonly string[] = [
  'legacy record',
  'archived',
  'loan'
]

const SOURCE_PREFIXES = new Set(['lqb', 'lob', 'qb'])

/**
 * Normalize a raw LendingQB status to a comparison key:
 * lowercase, non-alphanumerics -> single space, trimmed, leading LQB/LOB/QB token removed.
 */
export function normalizeLendingQbStatus(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const words = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
  while (words.length > 1 && SOURCE_PREFIXES.has(words[0]!)) words.shift()
  return words.join(' ')
}

function withLoanVariants(key: string): string[] {
  if (key.startsWith('loan ')) return [key, key.slice('loan '.length)]
  return [key, `loan ${key}`]
}

const KEY_TO_CATEGORY: ReadonlyMap<string, MarketingStatusCategoryKey> = (() => {
  const map = new Map<string, MarketingStatusCategoryKey>()
  for (const [category, keys] of Object.entries(CATEGORY_STATUS_KEYS) as Array<
    [MarketingStatusCategoryKey, readonly string[]]
  >) {
    for (const key of keys) {
      for (const variant of withLoanVariants(key)) {
        if (variant && !map.has(variant)) map.set(variant, category)
      }
    }
  }
  // A bare "loan" is explicitly unclear, never a category.
  for (const key of UNCLEAR_LENDINGQB_STATUS_KEYS) map.delete(key)
  return map
})()

/** Category for a normalized key (`loanStatusKey`), or null when unmapped / unclear. */
export function lendingQbCategoryOfKey(key: unknown): MarketingStatusCategoryKey | null {
  if (typeof key !== 'string' || !key) return null
  return KEY_TO_CATEGORY.get(key) ?? null
}

/** Category for a raw LendingQB status string, or null when unmapped / unclear. */
export function lendingQbCategoryOf(rawStatus: unknown): MarketingStatusCategoryKey | null {
  return lendingQbCategoryOfKey(normalizeLendingQbStatus(rawStatus))
}

/** Every normalized key (incl. "loan " variants) that belongs to `category`; for `$in` queries. */
export function lendingQbStatusKeysForCategory(category: MarketingStatusCategoryKey): string[] {
  const keys: string[] = []
  for (const [key, cat] of KEY_TO_CATEGORY) {
    if (cat === category) keys.push(key)
  }
  return keys
}

/** Standard label for each canonical key ("Lead New" and "New Lead" both display as "New Lead"). */
const STANDARD_LABEL_BY_CANONICAL: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>()
  for (const labels of Object.values(LENDINGQB_STANDARD_STATUSES)) {
    for (const label of labels) {
      const key = canonicalLendingQbStatusKey(label)
      if (key && !map.has(key)) map.set(key, label)
    }
  }
  return map
})()

/** The name people see for a LendingQB status, folding spellings like "Lead New" to "New Lead". */
export function lendingQbStatusDisplayLabel(raw: unknown): string {
  const canonical = canonicalLendingQbStatusKey(raw)
  if (!canonical) return ''
  return STANDARD_LABEL_BY_CANONICAL.get(canonical) ?? (typeof raw === 'string' ? raw.trim() : '')
}

/** `loanstatus:<canonical key>` token for one LendingQB status (any spelling folds to the same token). */
export function lendingQbStatusToken(rawStatus: unknown): string {
  return `${LENDINGQB_STATUS_TOKEN_PREFIX}${canonicalLendingQbStatusKey(rawStatus)}`
}

/** Canonical status key inside a `loanstatus:` token, or null when it is not one. */
export function lendingQbCanonicalFromToken(token: unknown): string | null {
  const t = typeof token === 'string' ? token.trim().toLowerCase() : ''
  if (!t.startsWith(LENDINGQB_STATUS_TOKEN_PREFIX)) return null
  const key = canonicalLendingQbStatusKey(t.slice(LENDINGQB_STATUS_TOKEN_PREFIX.length))
  return key || null
}

/** Only the `loanstatus:` tokens of a saved status list, folded to one token per status. */
export function lendingQbStatusTokensFromStatuses(statuses: readonly string[]): string[] {
  const out = new Set<string>()
  for (const s of statuses) {
    const key = lendingQbCanonicalFromToken(s)
    if (key) out.add(`${LENDINGQB_STATUS_TOKEN_PREFIX}${key}`)
  }
  return [...out]
}
