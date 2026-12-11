import { AI_FLYER_CREATE_REFERENCE_FILE_NAME_MAX } from '~~/shared/constants/aiFlyerCreateSecurity'

/** Safe short label for prompt / logs — strips control chars and path segments. */
export function sanitizeAiFlyerReferenceFileName(raw: unknown): string {
  const base = Array.from(String(raw ?? ''), (ch) => {
    const code = ch.codePointAt(0) ?? 0
    return code <= 0x1f || code === 0x7f ? '' : ch
  })
    .join('')
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.trim()
  const cleaned = (base || 'reference').slice(0, AI_FLYER_CREATE_REFERENCE_FILE_NAME_MAX)
  return cleaned || 'reference'
}
