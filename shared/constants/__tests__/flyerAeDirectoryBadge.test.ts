import { describe, expect, it } from 'vitest'
import { FLYER_AE_DIRECTORY_BADGE } from '../flyerAePrintCopy'

describe('flyerAeDirectoryBadge', () => {
  it('labels every directory entry as an AE', () => {
    expect(FLYER_AE_DIRECTORY_BADGE).toBe('AE')
  })
})
