import { describe, expect, it, vi } from 'vitest'
import { countSendableContacts } from '../sendableContactCount'

function modelReturning(result: unknown) {
  const allowDiskUse = vi.fn(async () => [result])
  const aggregate = vi.fn(() => ({ allowDiskUse }))
  return { model: { aggregate, collection: { name: 'contacts' } } as never, aggregate }
}

describe('countSendableContacts', () => {
  it('returns the de-duplicated total from the same pipeline the preview uses', async () => {
    const { model, aggregate } = modelReturning({ total: [{ n: 239 }] })
    expect(await countSendableContacts(model, { contactType: 'borrower' })).toBe(239)
    const pipeline = (aggregate.mock.calls[0] as unknown as [unknown[]])[0]
    const text = JSON.stringify(pipeline)
    // valid email check, unsubscribed-sibling guard and one-per-email grouping are all present
    expect(text).toContain('__normalizedEmail')
    expect(text).toContain('__unsubscribedSibling')
    expect(text).toContain('"from":"contacts"')
    expect(text).toContain('$group')
  })

  it('is 0 when nothing matches', async () => {
    const { model } = modelReturning({ total: [] })
    expect(await countSendableContacts(model, {})).toBe(0)
  })

  it('is 0 when the aggregate returns no document', async () => {
    const { model } = modelReturning(undefined)
    expect(await countSendableContacts(model, {})).toBe(0)
  })
})
