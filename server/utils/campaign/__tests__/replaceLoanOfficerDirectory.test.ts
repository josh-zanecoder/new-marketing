import { describe, expect, it, vi } from 'vitest'
import { replaceLoanOfficerDirectoryFromSync } from '../replaceLoanOfficerDirectory'

describe('replaceLoanOfficerDirectoryFromSync', () => {
  it('upserts snapshot emails and soft-deletes missing ones', async () => {
    const bulkWrite = vi.fn(async () => undefined)
    const updateMany = vi.fn(async () => undefined)
    const model = { bulkWrite, updateMany }
    const conn = {
      models: { LoanOfficerDirectory: model },
      model: vi.fn()
    }

    const count = await replaceLoanOfficerDirectoryFromSync(conn as never, [
      {
        email: 'A@Example.com',
        firstName: 'Ada',
        lastName: 'Lovelace',
        displayName: 'Ada Lovelace',
        externalId: '1'
      },
      { email: 'a@example.com', firstName: 'Dup', lastName: 'Skip' },
      { email: 'bob@example.com', firstName: 'Bob', lastName: '' }
    ])

    expect(count).toBe(2)
    expect(bulkWrite).toHaveBeenCalledTimes(1)
    const ops = bulkWrite.mock.calls[0]?.[0] as Array<{ updateOne: { filter: { email: string } } }>
    expect(ops.map((o) => o.updateOne.filter.email)).toEqual([
      'a@example.com',
      'bob@example.com'
    ])
    expect(updateMany).toHaveBeenCalledWith(
      { email: { $nin: ['a@example.com', 'bob@example.com'] }, deletedAt: null },
      { $set: { deletedAt: expect.any(Date) } }
    )
  })

  it('clears the directory when Retail sends an empty LO snapshot', async () => {
    const bulkWrite = vi.fn(async () => undefined)
    const updateMany = vi.fn(async () => undefined)
    const conn = {
      models: { LoanOfficerDirectory: { bulkWrite, updateMany } },
      model: vi.fn()
    }

    const count = await replaceLoanOfficerDirectoryFromSync(conn as never, [])
    expect(count).toBe(0)
    expect(bulkWrite).not.toHaveBeenCalled()
    expect(updateMany).toHaveBeenCalledWith(
      { email: { $nin: [] }, deletedAt: null },
      { $set: { deletedAt: expect.any(Date) } }
    )
  })
})
