import { describe, expect, it } from 'vitest'
import { AUDIENCE_ALL_TYPES, isAllTypesAudience } from '../recipientAudience'

describe('All types audience', () => {
  it('recognises the sentinel regardless of case and spacing', () => {
    expect(isAllTypesAudience(AUDIENCE_ALL_TYPES)).toBe(true)
    expect(isAllTypesAudience(' All_Types ')).toBe(true)
  })

  it('does not match real contact types or empty input', () => {
    expect(isAllTypesAudience('borrower')).toBe(false)
    expect(isAllTypesAudience('')).toBe(false)
    expect(isAllTypesAudience(undefined)).toBe(false)
  })
})
