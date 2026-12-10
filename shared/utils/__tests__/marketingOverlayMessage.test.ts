import { describe, expect, it } from 'vitest'
import {
  MARKETING_OVERLAY_MESSAGE,
  buildMarketingOverlayPayload
} from '../marketingOverlayMessage'

describe('marketingOverlayMessage', () => {
  it('builds the CRM overlay open/close payload', () => {
    expect(buildMarketingOverlayPayload(true)).toEqual({
      type: MARKETING_OVERLAY_MESSAGE,
      open: true
    })
    expect(buildMarketingOverlayPayload(false)).toEqual({
      type: MARKETING_OVERLAY_MESSAGE,
      open: false
    })
  })
})
