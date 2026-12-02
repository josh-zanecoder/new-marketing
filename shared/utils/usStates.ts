/**
 * US states for the State filters. The dropdown always offers every state (not only the ones the
 * contacts happen to hold), and a state matches however a contact stored it: "TX", "tx", "Texas".
 */

export interface UsState {
  code: string
  name: string
}

export const US_STATES: readonly UsState[] = [
  { code: 'AL', name: 'Alabama' },
  { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' },
  { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' },
  { code: 'DE', name: 'Delaware' },
  { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' },
  { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' },
  { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' },
  { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' },
  { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' },
  { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' },
  { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' },
  { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' },
  { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' },
  { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' },
  { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' },
  { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' },
  { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' },
  { code: 'WY', name: 'Wyoming' },
  { code: 'AS', name: 'American Samoa' },
  { code: 'GU', name: 'Guam' },
  { code: 'MP', name: 'Northern Mariana Islands' },
  { code: 'PR', name: 'Puerto Rico' },
  { code: 'VI', name: 'U.S. Virgin Islands' }
]

function lookupKey(raw: unknown): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const BY_KEY = new Map<string, UsState>()
for (const state of US_STATES) {
  BY_KEY.set(state.code.toLowerCase(), state)
  BY_KEY.set(lookupKey(state.name), state)
}
// Common spellings that are not the official name.
BY_KEY.set('washington dc', BY_KEY.get('dc')!)
BY_KEY.set('washington d c', BY_KEY.get('dc')!)
BY_KEY.set('us virgin islands', BY_KEY.get('vi')!)
BY_KEY.set('virgin islands', BY_KEY.get('vi')!)

/** The US state a stored value stands for ("tx", "TX", "Texas." → the Texas entry), or null. */
export function findUsState(raw: unknown): UsState | null {
  return BY_KEY.get(lookupKey(raw)) ?? null
}

/** Two-letter code for a stored state value, or null when it is not a US state. */
export function usStateCode(raw: unknown): string | null {
  return findUsState(raw)?.code ?? null
}

/** Every spelling a contact may hold for this state (code and full name); the input when unknown. */
export function usStateMatchValues(raw: unknown): string[] {
  const state = findUsState(raw)
  if (state) return [state.code, state.name]
  const text = String(raw ?? '').trim()
  return text ? [text] : []
}

export interface UsStateOption {
  value: string
  label: string
}

/**
 * Dropdown choices: all US states first (value = code, label "TX — Texas"), then any other value
 * the contacts hold (a non-US state or province), so nothing a contact has is unreachable.
 */
export function usStateFilterOptions(contactValues: readonly string[] = []): UsStateOption[] {
  const options: UsStateOption[] = US_STATES.map((s) => ({ value: s.code, label: `${s.code} — ${s.name}` }))
  const seen = new Set(US_STATES.map((s) => s.code.toLowerCase()))
  const extras = new Map<string, string>()
  for (const raw of contactValues) {
    const text = String(raw ?? '').trim()
    if (!text || findUsState(text)) continue
    const key = text.toLowerCase()
    if (seen.has(key) || extras.has(key)) continue
    extras.set(key, text)
  }
  const sorted = [...extras.values()].sort((a, b) => a.localeCompare(b))
  return [...options, ...sorted.map((value) => ({ value, label: value }))]
}
