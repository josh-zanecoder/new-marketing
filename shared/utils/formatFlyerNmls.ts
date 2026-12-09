const NMLS_PREFIX = 'NMLS #'
const NMLS_ID_MAX_LENGTH = 20

/** `"123456"` / `"NMLS 123456"` / `"nmls#123456"` → `"NMLS #123456"`; blank stays blank. */
export function formatFlyerNmls(raw: unknown): string {
  const id = String(raw ?? '')
    .replace(/^\s*nmls\s*(?:id)?\s*#?\s*/i, '')
    .replace(/[^0-9A-Za-z-]/g, '')
    .slice(0, NMLS_ID_MAX_LENGTH)
  return id ? `${NMLS_PREFIX}${id}` : ''
}
