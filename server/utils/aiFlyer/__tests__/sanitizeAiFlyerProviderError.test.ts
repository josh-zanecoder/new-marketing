import { describe, expect, it } from 'vitest'
import { AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE } from '~~/shared/constants/aiFlyerCreateSecurity'
import {
  AI_FLYER_PROVIDER_SAFETY_MESSAGE,
  AI_FLYER_PROVIDER_SAFETY_STATUS_CODE
} from '~~/shared/constants/aiFlyerProviderSafety'
import {
  aiFlyerProviderErrorLogMessage,
  aiFlyerProviderErrorStatusCode,
  sanitizeAiFlyerProviderErrorForClient
} from '../sanitizeAiFlyerProviderError'

const OPENAI_SAFETY = new Error(
  'Your request was rejected by the safety system. If you believe this is an error, contact us at help.openai.com and include the request ID req_123.'
)

describe('sanitizeAiFlyerProviderError', () => {
  it('never returns raw upstream text to clients', () => {
    expect(
      sanitizeAiFlyerProviderErrorForClient(new Error('sk-secret key rejected at https://api'))
    ).toBe(AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE)
    expect(aiFlyerProviderErrorStatusCode(new Error('boom'))).toBe(502)
  })

  it('maps safety rejections to a fixable 422 without the request id', () => {
    expect(sanitizeAiFlyerProviderErrorForClient(OPENAI_SAFETY)).toBe(AI_FLYER_PROVIDER_SAFETY_MESSAGE)
    expect(aiFlyerProviderErrorStatusCode(OPENAI_SAFETY)).toBe(AI_FLYER_PROVIDER_SAFETY_STATUS_CODE)
  })

  it('truncates log messages', () => {
    expect(aiFlyerProviderErrorLogMessage(new Error('x'.repeat(600))).length).toBe(500)
  })
})
