import { describe, expect, it } from 'vitest'
import { readInboundApplicationNumber, readInboundLoanStatusFields } from './inboundLoanStatus'

describe('readInboundApplicationNumber', () => {
  it('reads and trims the Retail application number', () => {
    expect(readInboundApplicationNumber({ applicationNumber: '  APPO00046 ' })).toBe('APPO00046')
  })

  it('returns empty when missing or not text', () => {
    expect(readInboundApplicationNumber({})).toBe('')
    expect(readInboundApplicationNumber({ applicationNumber: 46 })).toBe('')
    expect(readInboundApplicationNumber({ applicationNumber: '   ' })).toBe('')
  })
})

describe('readInboundLoanStatusFields with an application number', () => {
  const at = '2026-10-01T00:00:00Z'

  it('keeps the application number when there is no loan status (application only)', () => {
    expect(readInboundLoanStatusFields({ applicationNumber: 'APPO00046' }, at)).toEqual({
      applicationNumber: 'APPO00046',
    })
  })

  it('keeps the application number together with a loan status', () => {
    const out = readInboundLoanStatusFields(
      { applicationNumber: 'APPO00046', loanStatus: 'Loan Open', loanNumber: '2026003938' },
      at
    )
    expect(out.applicationNumber).toBe('APPO00046')
    expect(out.loanStatus).toBe('Loan Open')
    expect(out.loanNumber).toBe('2026003938')
  })

  it('adds nothing when neither a status nor an application number is sent', () => {
    expect(readInboundLoanStatusFields({ status: 'active_borrower' }, at)).toEqual({})
  })
})
