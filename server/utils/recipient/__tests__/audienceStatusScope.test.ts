import { describe, expect, it } from 'vitest'
import {
  AUDIENCE_STATUS_LOAN_APPLICATION,
  AUDIENCE_STATUS_NO_LOAN_STATUS,
  audienceStatusClause,
  withAudienceStatusScope
} from '../audienceStatusScope'
import { normalizeLoanOfficerEmails } from '../recipientListService'

describe('withAudienceStatusScope', () => {
  const base = { contactType: 'borrower' }

  it('leaves the query alone when no status is chosen', () => {
    expect(withAudienceStatusScope(base, [])).toBe(base)
    expect(withAudienceStatusScope(base, undefined)).toBe(base)
  })

  it('ANDs a case-insensitive exact status match onto the query', () => {
    const out = withAudienceStatusScope(base, ['past_borrower', 'new_lead']) as {
      $and: [typeof base, { status: { $in: RegExp[] } }]
    }
    expect(out.$and[0]).toBe(base)
    const regexes = out.$and[1].status.$in
    expect(regexes).toHaveLength(2)
    expect(regexes[0]!.test('Past_Borrower')).toBe(true)
    expect(regexes[0]!.test('past_borrower_2')).toBe(false)
    expect(regexes[1]!.test('new_lead')).toBe(true)
  })

  it('escapes regex characters in a status', () => {
    const clause = audienceStatusClause(['a.b'])!
    const rx = (clause.status as { $in: RegExp[] }).$in[0]!
    expect(rx.test('a.b')).toBe(true)
    expect(rx.test('axb')).toBe(false)
  })
})

describe('normalizeLoanOfficerEmails', () => {
  it('lowercases, de-duplicates and drops non-emails', () => {
    expect(
      normalizeLoanOfficerEmails([' Rajeev@Acme.com', 'rajeev@acme.com', 'nope', 'sam@acme.com'])
    ).toEqual(['rajeev@acme.com', 'sam@acme.com'])
  })

  it('returns nothing for non-array input', () => {
    expect(normalizeLoanOfficerEmails('a@b.com')).toEqual([])
    expect(normalizeLoanOfficerEmails(undefined)).toEqual([])
  })
})

describe('audienceStatusClause with the LendingQB toggle', () => {
  it('is unchanged when the toggle is off', () => {
    expect(audienceStatusClause(['category:on_hold'], { lendingQb: false })).toEqual(
      audienceStatusClause(['category:on_hold'])
    )
    expect(audienceStatusClause(['category:on_hold'])).toHaveProperty('status')
  })

  it('matches a category strictly by loanStatusKey list (no fallback to hardcoded status)', () => {
    const clause = audienceStatusClause(['category:on_hold'], { lendingQb: true }) as {
      $or: Array<{ loanStatusKey: { $in: string[] } }>
    }
    const [keyBranch] = clause.$or
    expect(keyBranch!.loanStatusKey.$in).toEqual(
      expect.arrayContaining(['on hold', 'loan on hold', 'suspended', 'loan suspended'])
    )
    expect(keyBranch!.loanStatusKey.$in).not.toContain('funded')
    expect(JSON.stringify(clause)).not.toContain('"status"')
  })

  it('keeps exact status slugs as a plain status branch next to LendingQB categories', () => {
    const clause = audienceStatusClause(['pre_approved', 'category:past_clients'], {
      lendingQb: true
    }) as { $or: Array<Record<string, unknown>> }
    expect(clause.$or).toHaveLength(2)
    const slug = (clause.$or[0] as { status: { $in: RegExp[] } }).status.$in[0]!
    expect(slug.test('pre_approved')).toBe(true)
    expect(slug.test('pre_approved_plus')).toBe(false)
  })

  it('withAudienceStatusScope ANDs the LendingQB clause onto the query', () => {
    const base = { contactType: 'borrower' }
    const out = withAudienceStatusScope(base, ['category:past_clients'], { lendingQb: true }) as {
      $and: unknown[]
    }
    expect(out.$and[0]).toBe(base)
    expect(out.$and[1]).toHaveProperty('$or')
  })
})

describe('audienceStatusClause with marketing categories', () => {
  const matches = (statuses: string[], status: string) => {
    const clause = audienceStatusClause(statuses) as { status: { $in: RegExp[] } }
    return clause.status.$in.some((re) => re.test(status))
  }

  it('matches a category by rule on the contact status', () => {
    expect(matches(['category:new_active_leads'], 'New_Lead')).toBe(true)
    expect(matches(['category:new_active_leads'], 'active_borrower')).toBe(false)
    expect(matches(['category:inactive_leads'], 'inactive_lead')).toBe(true)
    expect(matches(['category:on_hold'], 'on_hold')).toBe(true)
  })

  it('combines categories and still supports exact status slugs', () => {
    expect(matches(['category:past_clients', 'category:on_hold'], 'past_borrower')).toBe(true)
    expect(matches(['category:past_clients', 'category:on_hold'], 'new_lead')).toBe(false)
    expect(matches(['pre_approved'], 'pre_approved')).toBe(true)
    expect(matches(['pre_approved'], 'pre_approved_plus')).toBe(false)
  })
})


describe('audienceStatusClause with a specific LendingQB status (loanstatus:)', () => {
  it('matches the status by loanStatusKey, covering every spelling of it', () => {
    const clause = audienceStatusClause(['loanstatus:new lead'], { lendingQb: true }) as {
      $or: Array<{ loanStatusKey: { $in: string[] } }>
    }
    expect(clause.$or).toHaveLength(1)
    expect(clause.$or[0]!.loanStatusKey.$in).toEqual(
      expect.arrayContaining(['new lead', 'lead new'])
    )
    expect(clause.$or[0]!.loanStatusKey.$in).not.toContain('lead')
    expect(JSON.stringify(clause)).not.toContain('"status"')
  })

  it('is evaluated the same way whether the toggle flag is passed or not', () => {
    expect(audienceStatusClause(['loanstatus:funded'])).toEqual(
      audienceStatusClause(['loanstatus:funded'], { lendingQb: true })
    )
  })

  it('does not match the other statuses in the same group', () => {
    const clause = audienceStatusClause(['loanstatus:new lead'], { lendingQb: true }) as {
      $or: Array<{ loanStatusKey: { $in: string[] } }>
    }
    const keys = clause.$or[0]!.loanStatusKey.$in
    expect(keys).not.toContain('pre qual')
    expect(keys).not.toContain('open')
  })

  it('combines with a whole group and a plain status as an OR', () => {
    const clause = audienceStatusClause(
      ['loanstatus:funded', 'category:on_hold', 'pre_approved'],
      { lendingQb: true }
    ) as { $or: Array<Record<string, unknown>> }
    expect(clause.$or).toHaveLength(3)
    expect(clause.$or.some((b) => 'status' in b)).toBe(true)
    expect(clause.$or.filter((b) => 'loanStatusKey' in b)).toHaveLength(2)
  })

  it('ANDs onto the query', () => {
    const base = { contactType: 'borrower' }
    const out = withAudienceStatusScope(base, ['loanstatus:new lead'], { lendingQb: true }) as {
      $and: unknown[]
    }
    expect(out.$and[0]).toBe(base)
    expect(out.$and[1]).toHaveProperty('$or')
  })

  it('matches contacts with no loan status and an application number for special:loan_application', () => {
    const clause = audienceStatusClause([AUDIENCE_STATUS_LOAN_APPLICATION], { lendingQb: true }) as {
      $or: Array<{ $and: Array<Record<string, unknown>> }>
    }
    expect(clause.$or).toHaveLength(1)
    expect(clause.$or[0]!.$and).toEqual([
      { $or: [{ loanStatusKey: { $exists: false } }, { loanStatusKey: null }, { loanStatusKey: '' }] },
      { applicationNumber: { $type: 'string', $ne: '' } }
    ])
  })

  it('matches contacts with neither loan status nor application number for special:no_loan_status', () => {
    const clause = audienceStatusClause([AUDIENCE_STATUS_NO_LOAN_STATUS], { lendingQb: true }) as {
      $or: Array<{ $and: Array<Record<string, unknown>> }>
    }
    expect(clause.$or).toHaveLength(1)
    expect(clause.$or[0]!.$and).toEqual([
      { $or: [{ loanStatusKey: { $exists: false } }, { loanStatusKey: null }, { loanStatusKey: '' }] },
      { $or: [{ applicationNumber: { $exists: false } }, { applicationNumber: null }, { applicationNumber: '' }] }
    ])
  })

  it('combines special tokens with LendingQB categories as an OR', () => {
    const clause = audienceStatusClause(
      ['category:active_borrowers', AUDIENCE_STATUS_LOAN_APPLICATION, AUDIENCE_STATUS_NO_LOAN_STATUS],
      { lendingQb: true }
    ) as { $or: Array<Record<string, unknown>> }
    expect(clause.$or).toHaveLength(3)
  })
})
