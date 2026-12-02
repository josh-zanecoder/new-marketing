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

describe('address-only re-send of a loan (loanDetailsOnly)', () => {
  const stored = {
    _id: 'a',
    email: 'x@y.com',
    externalId: 'e1',
    loanStatus: 'Loan Open',
    loanStatusKey: 'loan open',
    loanStatusUpdatedAt: new Date('2026-06-01T00:00:00Z'),
    loanStatusChangedAt: new Date('2026-06-01T00:00:00Z'),
    loanNumber: 'L-1',
    loanPropertyAddress: addr
  }
  const newAddr = { street: '9 Oak Ave', city: 'Dallas', state: 'TX', zip: '75201', county: 'Dallas' }

  function plan(payload: Record<string, unknown>, existing: unknown[] = [stored]) {
    const [p] = planInboundContactCollapse({
      rows: [
        {
          email: 'x@y.com',
          externalId: 'e1',
          setDoc: readInboundLoanStatusFields(payload, '2026-12-01T00:00:00Z') as Record<string, unknown>
        }
      ],
      existing: existing as never
    })
    return p!
  }

  const details = (over: Record<string, unknown> = {}) => ({
    loanStatus: 'Loan Open',
    loanNumber: 'L-1',
    loanStatusUpdatedAt: '2026-06-01T00:00:00Z',
    loanPropertyAddress: newAddr,
    loanDetailsOnly: true,
    ...over
  })

  it('reads the flag', () => {
    expect(readInboundLoanStatusFields(details(), 'x').loanDetailsOnly).toBe(true)
    expect(readInboundLoanStatusFields({ loanStatus: 'Loan Open' }, 'x')).not.toHaveProperty('loanDetailsOnly')
  })

  it('updates the address of the loan behind the status, even with an older event time', () => {
    const p = plan(details({ loanStatusUpdatedAt: '2026-01-01T00:00:00Z' }))
    expect(p.setDoc.loanPropertyAddress).toEqual(newAddr)
    expect(p.setDoc.loanNumber).toBe('L-1')
    const files = p.setDoc.loanFiles as Array<{ loanNumber: string; loanPropertyAddress: unknown }>
    expect(files).toHaveLength(1)
    expect(files[0]?.loanPropertyAddress).toEqual(newAddr)
  })

  it('never changes the status, the status time or when the status changed', () => {
    const p = plan(details({ loanStatus: 'Loan Funded', loanStatusUpdatedAt: '2026-11-01T00:00:00Z' }))
    expect(p.setDoc.loanStatus).toBe('Loan Open')
    expect(p.setDoc.loanStatusKey).toBe('loan open')
    expect(p.setDoc.loanStatusUpdatedAt).toEqual(stored.loanStatusUpdatedAt)
    expect(p.setDoc).not.toHaveProperty('loanStatusChangedAt')
  })

  it('does not store the marker on the contact', () => {
    expect(plan(details()).setDoc).not.toHaveProperty('loanDetailsOnly')
  })

  it('does not move the contact to another loan, but records that loan address in its list', () => {
    const p = plan(details({ loanNumber: 'L-0', loanStatusUpdatedAt: '2025-01-01T00:00:00Z' }))
    expect(p.setDoc.loanNumber).toBe('L-1')
    expect(p.setDoc.loanPropertyAddress).toEqual(addr)
    const files = p.setDoc.loanFiles as Array<{ loanNumber: string }>
    expect(files.map((f) => f.loanNumber).sort()).toEqual(['L-0', 'L-1'])
  })

  it('fills a legacy contact that has a status but no loan number when the status matches', () => {
    const legacy = { ...stored, loanNumber: undefined, loanPropertyAddress: undefined }
    const p = plan(details(), [legacy])
    expect(p.setDoc.loanNumber).toBe('L-1')
    expect(p.setDoc.loanPropertyAddress).toEqual(newAddr)
  })

  it('treats a contact with no stored status as a normal event', () => {
    const p = plan(details(), [{ _id: 'a', email: 'x@y.com', externalId: 'e1' }])
    expect(p.setDoc.loanStatus).toBe('Loan Open')
    expect(p.setDoc.loanNumber).toBe('L-1')
    expect(p.setDoc.loanPropertyAddress).toEqual(newAddr)
  })

  it('keeps the other loans of the contact untouched', () => {
    const other = {
      ...stored,
      loanFiles: [{ loanNumber: 'L-9', loanStatus: 'Funded', updatedAt: new Date('2025-01-01T00:00:00Z'), loanPropertyAddress: addr }]
    }
    const files = plan(details(), [other]).setDoc.loanFiles as Array<{ loanNumber: string; loanPropertyAddress: unknown }>
    expect(files.find((f) => f.loanNumber === 'L-9')?.loanPropertyAddress).toEqual(addr)
    expect(files.find((f) => f.loanNumber === 'L-1')?.loanPropertyAddress).toEqual(newAddr)
  })

  it('a normal older status event is still ignored (the flag is the only way in)', () => {
    const p = plan({
      loanStatus: 'Loan Prequal',
      loanNumber: 'L-1',
      loanStatusUpdatedAt: '2026-01-01T00:00:00Z',
      loanPropertyAddress: newAddr
    })
    expect(p.setDoc.loanStatus).toBe('Loan Open')
    expect(p.setDoc.loanPropertyAddress).toEqual(addr)
  })

  it('carries the county of the loan address', () => {
    expect((plan(details()).setDoc.loanPropertyAddress as { county?: string }).county).toBe('Dallas')
  })
})
