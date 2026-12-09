import { describe, expect, it } from 'vitest'
import { sanitizeAiFlyerReferenceFileName } from '../sanitizeAiFlyerReferenceFileName'

describe('sanitizeAiFlyerReferenceFileName', () => {
  it('strips paths and control characters', () => {
    expect(sanitizeAiFlyerReferenceFileName('../../etc/passwd\n.png')).toBe('passwd.png')
    expect(sanitizeAiFlyerReferenceFileName('')).toBe('reference')
  })

  it('truncates long names', () => {
    const long = `${'a'.repeat(200)}.png`
    expect(sanitizeAiFlyerReferenceFileName(long).length).toBeLessThanOrEqual(120)
  })
})
