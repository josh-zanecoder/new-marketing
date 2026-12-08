import { describe, expect, it } from 'vitest'
import { canReviseAiFlyer } from '../canReviseAiFlyer'

describe('canReviseAiFlyer', () => {
  it('allows AI image flyers only', () => {
    expect(
      canReviseAiFlyer({ source: 'ai', contentType: 'image/png' })
    ).toBe(true)
    expect(
      canReviseAiFlyer({ source: 'upload', contentType: 'image/png' })
    ).toBe(false)
    expect(
      canReviseAiFlyer({ source: 'ai', contentType: 'application/pdf' })
    ).toBe(false)
  })
})
