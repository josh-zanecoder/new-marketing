const FALLBACK_FILE_NAME = 'flyer'
const NON_HEADER_SAFE = /[^\x20-\x7e]|["\\;%]/g

/** RFC 5987: encodeURIComponent plus the characters it leaves that are not allowed in `filename*`. */
function encodeRfc5987(value: string): string {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  )
}

/**
 * `Content-Disposition: inline` value for any file name. Header values must be Latin-1 / printable,
 * so names with em dashes, accents, emoji or line breaks get an ASCII fallback `filename` plus
 * the exact UTF-8 name in `filename*`.
 */
export function buildInlineContentDisposition(fileName: string): string {
  const name = String(fileName ?? '').replace(/[\r\n]+/g, ' ').trim() || FALLBACK_FILE_NAME
  const ascii = name.replace(NON_HEADER_SAFE, '_')
  return `inline; filename="${ascii}"; filename*=UTF-8''${encodeRfc5987(name)}`
}
