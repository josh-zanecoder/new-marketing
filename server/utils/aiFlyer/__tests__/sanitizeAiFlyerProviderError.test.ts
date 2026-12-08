import { describe, expect, it } from 'vitest'
import { AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE } from '~~/shared/constants/aiFlyerCreateSecurity'
import {
  aiFlyerProviderErrorLogMessage,
  sanitizeAiFlyerProviderErrorForClient
} from '../sanitizeAiFlyerProviderError'

describe('sanitizeAiFlyerProviderError', () => {
  it('never returns raw upstream text to clients', () => {
    expect(
      sanitizeAiFlyerProviderErrorForClient(new Error('sk-secret key rejected at https://api'))
    ).toBe(AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE)
  })

  it('truncates log messages', () => {
    expect(aiFlyerProviderErrorLogMessage(new Error('x'.repeat(600))).length).toBe(500)
  })
})
