/**
 * Campaign / template email preview modal viewport helpers.
 * Below Tailwind `sm` (640px) the desktop/phone width toggle is redundant —
 * the modal is already phone chrome, so force the mobile preview frame.
 */

export const EMAIL_PREVIEW_DESKTOP_MIN_WIDTH_MQ = '(min-width: 640px)' as const

export type EmailPreviewWidthMode = 'desktop' | 'mobile'

export function isEmailPreviewDesktopViewport(
  matchesMinWidth640: boolean | (() => boolean)
): boolean {
  return typeof matchesMinWidth640 === 'function' ? matchesMinWidth640() : matchesMinWidth640
}

/** Initial / open mode: mobile viewport → mobile frame; otherwise desktop. */
export function defaultEmailPreviewWidthMode(
  isDesktopViewport: boolean
): EmailPreviewWidthMode {
  return isDesktopViewport ? 'desktop' : 'mobile'
}

export function shouldShowEmailPreviewWidthToggle(isDesktopViewport: boolean): boolean {
  return isDesktopViewport
}
