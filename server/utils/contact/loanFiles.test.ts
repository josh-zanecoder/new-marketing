import { describe, expect, it } from 'vitest'
import { planInboundContactCollapse } from './collapseInboundContactsByEmail'
import { readInboundLoanStatusFields } from './inboundLoanStatus'
import { loanFileSummaries } from './loanFiles'

const addr = { street: '1 Main St', city: 'Austin', state: 'TX', zip: '78701' }

describe('loan number on inbound loan status', () => {
  it('reads the loan number and turns it into a loan file entry', () => {
    const out = readInboundLoanStatusFields(
      { loanStatus: 'Loan Open', loanNumber: ' 2410001 ', loanPropertyAddress: addr },
      '2026-10-01T00:00:00Z'
    )
    expect(out.loanNumber).toBe('2410001')
    expect(out.loanFiles?.map((f) => f.loanNumber)).toEqual(['2410001'])
  })

  it('has no loan files when the event carries no loan number', () => {
    const out = readInboundLoanStatusFields({ loanStatus: 'Loan Open' }, '2026-10-01T00:00:00Z')
    expect(out.loanNumber).toBeUndefined()
    expect(out.loanFiles).toBeUndefined()
  })
})

describe('loan files on a contact', () => {
  it('keeps every loan of a borrower, one entry per loan number', () => {
    const existing = [
      {
        _id: 'a',
        email: 'x@y.com',
        externalId: 'e1',
        loanStatus: 'Funded',
        loanStatusKey: 'funded',
        loanStatusUpdatedAt: new Date('2026-01-01T00:00:00Z'),
        loanNumber: 'L-1',
        loanPropertyAddress: addr
      }
    ]
    const [plan] = planInboundContactCollapse({
      rows: [
        {
          email: 'x@y.com',
          externalId: 'e1',
          setDoc: {
            ...readInboundLoanStatusFields(
              { loanStatus: 'Loan Open', loanNumber: 'L-2', loanStatusUpdatedAt: '2026-06-01T00:00:00Z' },
              '2026-06-01T00:00:00Z'
            )
          }
        }
      ],
      existing
    })
    expect(plan?.setDoc.loanNumber).toBe('L-2')
    const files = plan?.setDoc.loanFiles as Array<{ loanNumber: string }>
    expect(files.map((f) => f.loanNumber)).toEqual(['L-2', 'L-1'])
  })

  it('keeps the newest loan as the primary when an older loan event arrives late', () => {
    const existing = [
      {
        _id: 'a',
        email: 'x@y.com',
        externalId: 'e1',
        loanStatus: 'Loan Open',
        loanStatusKey: 'loan open',
        loanStatusUpdatedAt: new Date('2026-06-01T00:00:00Z'),
        loanNumber: 'L-2'
      }
    ]
    const [plan] = planInboundContactCollapse({
      rows: [
        {
          email: 'x@y.com',
          externalId: 'e1',
          setDoc: {
            ...readInboundLoanStatusFields(
              { loanStatus: 'Funded', loanNumber: 'L-1', loanStatusUpdatedAt: '2026-01-01T00:00:00Z' },
              '2026-01-01T00:00:00Z'
            )
          }
        }
      ],
      existing
    })
    expect(plan?.setDoc.loanNumber).toBe('L-2')
    const files = plan?.setDoc.loanFiles as Array<{ loanNumber: string }>
    expect(files.map((f) => f.loanNumber)).toEqual(['L-2', 'L-1'])
  })

  it('summaries put the loan behind the status first and the others after', () => {
    const out = loanFileSummaries({
      loanNumber: 'L-1',
      loanStatus: 'Funded',
      loanStatusUpdatedAt: new Date('2026-01-01T00:00:00Z'),
      loanFiles: [
        { loanNumber: 'L-2', loanStatus: 'Loan Open', updatedAt: new Date('2026-06-01T00:00:00Z') }
      ]
    })
    expect(out.map((f) => f.loanNumber)).toEqual(['L-1', 'L-2'])
    expect(out[1]?.status).toBe('Loan Open')
  })

  it('has no loan files for a contact without loan numbers', () => {
    expect(loanFileSummaries({ loanStatus: 'Funded' })).toEqual([])
  })
})
