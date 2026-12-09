import { describe, expect, it } from 'vitest'
import { isAiFlyerProviderSafetyRejection } from '../isAiFlyerProviderSafetyRejection'

describe('isAiFlyerProviderSafetyRejection', () => {
  it('detects OpenAI moderation rejections', () => {
    expect(isAiFlyerProviderSafetyRejection(new Error('Your request was rejected by the safety system.'))).toBe(true)
    expect(isAiFlyerProviderSafetyRejection(new Error('moderation_blocked'))).toBe(true)
  })

  it('detects Gemini safety blocks', () => {
    expect(isAiFlyerProviderSafetyRejection(new Error('Gemini response did not include an image (blockReason=SAFETY)'))).toBe(true)
    expect(isAiFlyerProviderSafetyRejection(new Error('Gemini response did not include an image (finishReason=IMAGE_SAFETY)'))).toBe(true)
  })

  it('ignores ordinary failures', () => {
    expect(isAiFlyerProviderSafetyRejection(new Error('Gemini response did not include an image (finishReason=STOP)'))).toBe(false)
    expect(isAiFlyerProviderSafetyRejection(new Error('Incorrect API key provided'))).toBe(false)
    expect(isAiFlyerProviderSafetyRejection(null)).toBe(false)
  })
})
