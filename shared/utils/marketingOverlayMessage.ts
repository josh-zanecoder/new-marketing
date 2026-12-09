/** Marketing → CRM/Retail host: hide outer Back/header while a full-viewport overlay is open. */
export const MARKETING_OVERLAY_MESSAGE = 'marketing:overlay' as const

export function buildMarketingOverlayPayload(open: boolean): {
  type: typeof MARKETING_OVERLAY_MESSAGE
  open: boolean
} {
  return { type: MARKETING_OVERLAY_MESSAGE, open: Boolean(open) }
}
