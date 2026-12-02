import { describe, expect, it } from 'vitest'
import { recipientFilterContactFieldPath } from '~~/shared/utils/recipientFilterContactField'
import { recipientFilterPropertyAcceptsValueList } from '~~/shared/utils/recipientFilterPropertyValue'
import { buildContactFilterQuery } from '../recipientListMembershipQuery'

/** Every `address.zip` regex anywhere in a Mongo query tree. */
function zipRegexes(node: unknown, out: RegExp[] = []): RegExp[] {
  if (Array.isArray(node)) {
    for (const child of node) zipRegexes(child, out)
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (key === 'address.zip' && value && typeof value === 'object' && '$regex' in value) {
        out.push((value as { $regex: RegExp }).$regex)
      } else {
        zipRegexes(value, out)
      }
    }
  }
  return out
}

/** True when a contact ZIP satisfies at least one of the query's address.zip clauses. */
function zipClauseMatches(regexes: RegExp[], zip: string): boolean {
  return regexes.some((re) => re.test(zip))
}

describe('ZIP as an address sub-field of recipient filters', () => {
  it('maps the address/zip pair to the contact ZIP field', () => {
    expect(recipientFilterContactFieldPath('address', 'zip')).toBe('address.zip')
    expect(recipientFilterContactFieldPath('zip', 'none')).toBeNull()
  })

  it('accepts several ZIP codes as one value list, like state', () => {
    expect(recipientFilterPropertyAcceptsValueList('address', 'zip')).toBe(true)
  })

  it('matches one ZIP exactly, not as a prefix or substring', () => {
    const query = buildContactFilterQuery('contact', [{ property: 'zip', value: '78701' }], 'and')
    const regexes = zipRegexes(query)
    expect(regexes.length).toBeGreaterThan(0)
    expect(zipClauseMatches(regexes, '78701')).toBe(true)
    expect(zipClauseMatches(regexes, '787010')).toBe(false)
    expect(zipClauseMatches(regexes, '78702')).toBe(false)
  })

  it('a 5-digit ZIP also finds contacts stored as ZIP+4, in the address and the loan address', () => {
    const query = buildContactFilterQuery('contact', [{ property: 'zip', value: '75024' }], 'and')
    const regexes = zipRegexes(query)
    expect(zipClauseMatches(regexes, '75024-1234')).toBe(true)
    expect(zipClauseMatches(regexes, '750241234')).toBe(true)
    expect(zipClauseMatches(regexes, '75025-1234')).toBe(false)
    expect(JSON.stringify(query)).toContain('loanPropertyAddress.zip')
  })

  it('matches any of several ZIPs given on one filter', () => {
    const query = buildContactFilterQuery(
      'contact',
      [
        { property: 'zip', value: '78701' },
        { property: 'zip', value: '78702' }
      ],
      'and'
    )
    const regexes = zipRegexes(query)
    expect(zipClauseMatches(regexes, '78701')).toBe(true)
    expect(zipClauseMatches(regexes, '78702')).toBe(true)
    expect(zipClauseMatches(regexes, '78703')).toBe(false)
  })
})

describe('State filter matches however the state is stored', () => {
  function stateRegexes(node: unknown, out: { path: string; re: RegExp }[] = []) {
    if (Array.isArray(node)) {
      for (const child of node) stateRegexes(child, out)
    } else if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (
          (key === 'address.state' || key === 'loanPropertyAddress.state') &&
          value &&
          typeof value === 'object' &&
          '$regex' in value
        ) {
          out.push({ path: key, re: (value as { $regex: RegExp }).$regex })
        } else {
          stateRegexes(value, out)
        }
      }
    }
    return out
  }

  const matches = (regexes: { re: RegExp }[], stored: string) => regexes.some(({ re }) => re.test(stored))

  it.each(['TX', 'tx', 'Texas', 'TEXAS'])('TX matches a contact stored as "%s"', (stored) => {
    const query = buildContactFilterQuery('contact', [{ property: 'state', value: 'TX' }], 'and')
    expect(matches(stateRegexes(query), stored)).toBe(true)
  })

  it('"Texas" picked by an older saved filter matches "TX" too', () => {
    const query = buildContactFilterQuery('contact', [{ property: 'state', value: 'Texas' }], 'and')
    expect(matches(stateRegexes(query), 'TX')).toBe(true)
  })

  it('does not match another state or a longer value', () => {
    const query = buildContactFilterQuery('contact', [{ property: 'state', value: 'TX' }], 'and')
    const regexes = stateRegexes(query)
    expect(matches(regexes, 'NY')).toBe(false)
    expect(matches(regexes, 'TXA')).toBe(false)
    expect(matches(regexes, 'New Texas')).toBe(false)
  })

  it('checks both the contact address and the loan property address', () => {
    const query = buildContactFilterQuery('contact', [{ property: 'state', value: 'TX' }], 'and')
    const paths = new Set(stateRegexes(query).map((r) => r.path))
    expect(paths).toEqual(new Set(['address.state', 'loanPropertyAddress.state']))
  })
})

describe('City and County filters are typed text matched on the whole name', () => {
  function regexesFor(node: unknown, paths: string[], out: { path: string; re: RegExp }[] = []) {
    if (Array.isArray(node)) {
      for (const child of node) regexesFor(child, paths, out)
    } else if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (paths.includes(key) && value && typeof value === 'object' && '$regex' in value) {
          out.push({ path: key, re: (value as { $regex: RegExp }).$regex })
        } else {
          regexesFor(value, paths, out)
        }
      }
    }
    return out
  }
  const any = (list: { re: RegExp }[], stored: string) => list.some(({ re }) => re.test(stored))

  it('city ignores case and surrounding spaces, but not other cities', () => {
    const query = buildContactFilterQuery('contact', [{ property: 'city', value: 'plano' }], 'and')
    const list = regexesFor(query, ['address.city', 'loanPropertyAddress.city'])
    expect(any(list, 'Plano')).toBe(true)
    expect(any(list, 'PLANO')).toBe(true)
    expect(any(list, 'Plano Heights')).toBe(false)
    expect(any(list, 'Dallas')).toBe(false)
    expect(new Set(list.map((r) => r.path))).toEqual(new Set(['address.city', 'loanPropertyAddress.city']))
  })

  it('county finds "Collin" and "Collin County" in the address and the loan address', () => {
    const query = buildContactFilterQuery('contact', [{ property: 'county', value: 'Collin' }], 'and')
    const list = regexesFor(query, ['address.county', 'loanPropertyAddress.county'])
    expect(any(list, 'Collin')).toBe(true)
    expect(any(list, 'Collin County')).toBe(true)
    expect(any(list, 'Dallas County')).toBe(false)
    expect(new Set(list.map((r) => r.path))).toEqual(
      new Set(['address.county', 'loanPropertyAddress.county'])
    )
  })
})
