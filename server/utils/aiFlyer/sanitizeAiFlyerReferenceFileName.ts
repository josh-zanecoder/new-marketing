import { AI_FLYER_CREATE_REFERENCE_FILE_NAME_MAX } from '~~/shared/constants/aiFlyerCreateSecurity'

/** Safe short label for prompt / logs — strips control chars and path segments. */
export function sanitizeAiFlyerReferenceFileName(raw: unknown): string {
  const base = String(raw ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    ?.trim()
  const cleaned = (base || 'reference').slice(0, AI_FLYER_CREATE_REFERENCE_FILE_NAME_MAX)
  return cleaned || 'reference'
}
