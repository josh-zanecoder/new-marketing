import { describe, expect, it } from 'vitest'
import { planInboundContactCollapse } from './collapseInboundContactsByEmail'

const at = (iso: string) => new Date(iso)

function planFor(params: {
  incoming?: { key: string; label: string; at: string }
  existing?: { key: string; at: string }
}) {
  const [plan] = planInboundContactCollapse({
    rows: [
      {
        email: 'a@example.com',
        externalId: 'b-1',
        setDoc: params.incoming
          ? {
              firstName: 'A',
              loanStatus: params.incoming.label,
              loanStatusKey: params.incoming.key,
              loanStatusUpdatedAt: at(params.incoming.at)
            }
          : { firstName: 'A' }
      }
    ],
    existing: params.existing
      ? [
          {
            _id: 'c1',
            email: 'a@example.com',
            externalId: 'b-1',
            createdAt: '2026-01-01T00:00:00.000Z',
            loanStatus: 'x',
            loanStatusKey: params.existing.key,
            loanStatusUpdatedAt: at(params.existing.at)
          }
        ]
      : []
  })
  return plan!
}

describe('loanStatusChangedAt', () => {
  it('is set when a brand new contact arrives with a status', () => {
    const plan = planFor({ incoming: { key: 'lead new', label: 'Lead New', at: '2026-11-01T00:00:00.000Z' } })
    expect(plan.setDoc.loanStatusChangedAt).toEqual(at('2026-11-01T00:00:00.000Z'))
  })

  it('is set when the status changes to a different one', () => {
    const plan = planFor({
      existing: { key: 'lead new', at: '2026-11-01T00:00:00.000Z' },
      incoming: { key: 'processing', label: 'Processing', at: '2026-11-05T00:00:00.000Z' }
    })
    expect(plan.setDoc.loanStatusChangedAt).toEqual(at('2026-11-05T00:00:00.000Z'))
  })

  it('is NOT set when the same status is sent again (re-sent event or full sync)', () => {
    const plan = planFor({
      existing: { key: 'processing', at: '2026-11-01T00:00:00.000Z' },
      incoming: { key: 'processing', label: 'Processing', at: '2026-11-20T00:00:00.000Z' }
    })
    expect(plan.setDoc).not.toHaveProperty('loanStatusChangedAt')
  })

  it('is NOT set by an ordinary contact event with no status', () => {
    const plan = planFor({ existing: { key: 'processing', at: '2026-11-01T00:00:00.000Z' } })
    expect(plan.setDoc).not.toHaveProperty('loanStatusChangedAt')
  })

  it('is NOT set when an older event arrives after a newer status was stored', () => {
    const plan = planFor({
      existing: { key: 'processing', at: '2026-11-10T00:00:00.000Z' },
      incoming: { key: 'lead new', label: 'Lead New', at: '2026-11-01T00:00:00.000Z' }
    })
    expect(plan.setDoc.loanStatusKey).toBe('processing')
    expect(plan.setDoc).not.toHaveProperty('loanStatusChangedAt')
  })
})
