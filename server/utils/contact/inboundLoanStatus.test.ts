import { describe, expect, it } from 'vitest'
import { readInboundLoanStatusFields } from './inboundLoanStatus'

describe('readInboundLoanStatusFields', () => {
  it('returns {} when the event carries no loan status', () => {
    expect(readInboundLoanStatusFields({ status: 'active_borrower' }, '2026-10-01T00:00:00Z')).toEqual({})
    expect(readInboundLoanStatusFields({ loanStatus: '   ' }, '2026-10-01T00:00:00Z')).toEqual({})
    expect(readInboundLoanStatusFields({ loanStatus: 42 }, '2026-10-01T00:00:00Z')).toEqual({})
  })

  it('keeps the original status and adds a normalized key', () => {
    const out = readInboundLoanStatusFields(
      { loanStatus: ' LQB Loan On-hold ', loanStatusUpdatedAt: '2026-10-05T10:00:00.000Z' },
      '2026-10-01T00:00:00Z'
    )
    expect(out.loanStatus).toBe('LQB Loan On-hold')
    expect(out.loanStatusKey).toBe('loan on hold')
    expect(out.loanStatusUpdatedAt?.toISOString()).toBe('2026-10-05T10:00:00.000Z')
  })

  it('keeps the loan file property address with the status', () => {
    const out = readInboundLoanStatusFields(
      {
        loanStatus: 'Loan Open',
        loanPropertyAddress: { street: ' 522 Brentwood Drive ', city: 'The Dalles', state: 'TX', zip: '97058' }
      },
      '2026-10-01T00:00:00Z'
    )
    expect(out.loanPropertyAddress).toEqual({
      street: '522 Brentwood Drive',
      city: 'The Dalles',
      state: 'TX',
      zip: '97058'
    })
  })

  it('ignores a property address when the event has no loan status', () => {
    expect(
      readInboundLoanStatusFields(
        { loanPropertyAddress: { street: '1 Main', city: 'Austin', state: 'TX', zip: '78701' } },
        '2026-10-01T00:00:00Z'
      )
    ).toEqual({})
  })

  it('falls back to the event time when loanStatusUpdatedAt is missing or invalid', () => {
    const out = readInboundLoanStatusFields(
      { loanStatus: 'Funded', loanStatusUpdatedAt: 'not-a-date' },
      '2026-10-01T00:00:00.000Z'
    )
    expect(out.loanStatusUpdatedAt?.toISOString()).toBe('2026-10-01T00:00:00.000Z')
  })
})

describe('loan property county', () => {
  it('is read when the CRM sends one and left out when it does not', () => {
    const withCounty = readInboundLoanStatusFields(
      {
        loanStatus: 'Loan Open',
        loanPropertyAddress: { street: '1 Main', city: 'Plano', state: 'TX', zip: '75024', county: ' Collin ' }
      } as never,
      new Date('2026-12-01T00:00:00.000Z')
    )
    expect(withCounty.loanPropertyAddress).toEqual({
      street: '1 Main',
      city: 'Plano',
      state: 'TX',
      zip: '75024',
      county: 'Collin'
    })

    const without = readInboundLoanStatusFields(
      {
        loanStatus: 'Loan Open',
        loanPropertyAddress: { street: '1 Main', city: 'Plano', state: 'TX', zip: '75024' }
      } as never,
      new Date('2026-12-01T00:00:00.000Z')
    )
    expect(without.loanPropertyAddress).not.toHaveProperty('county')
  })
})
