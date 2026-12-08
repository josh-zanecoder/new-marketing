/**
 * Email Template Editor (template builder) mobile layout helpers.
 * Below Tailwind `lg` (1024px) the fixed 384px tools rail overflows phone
 * viewports — switch Tools / Preview surfaces instead of side-by-side.
 */

export const EMAIL_TEMPLATE_EDITOR_DESKTOP_MQ = '(min-width: 1024px)' as const

export type EmailTemplateEditorMobileSurface = 'tools' | 'preview'

export function defaultEmailTemplateEditorMobileSurface(): EmailTemplateEditorMobileSurface {
  return 'tools'
}

export function shouldShowEmailTemplateEditorMobileSurfaceToggle(
  isDesktopViewport: boolean
): boolean {
  return !isDesktopViewport
}
