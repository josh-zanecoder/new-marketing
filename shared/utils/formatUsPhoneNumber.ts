/** US phone formatting: `(123) 123-1234`, progressive while typing, never more than 10 digits. */

const US_PHONE_NATIONAL_DIGITS = 10
const US_PHONE_WITH_COUNTRY_DIGITS = 11
const US_COUNTRY_CODE = '1'

/**
 * Format a US phone number as `(123) 123-1234`. Partial input formats progressively
 * (`1234` → `(123) 4`); a leading US country code (`1…`, 11 digits) is dropped.
 * US numbers only: anything past 10 digits is dropped, so extra typing is ignored.
 */
export function formatUsPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  const withoutCountryCode =
    digits.length >= US_PHONE_WITH_COUNTRY_DIGITS && digits.startsWith(US_COUNTRY_CODE)
      ? digits.slice(1)
      : digits
  const national = withoutCountryCode.slice(0, US_PHONE_NATIONAL_DIGITS)
  if (national.length <= 3) return national
  const area = national.slice(0, 3)
  const rest = national.slice(3)
  if (rest.length <= 3) return `(${area}) ${rest}`
  return `(${area}) ${rest.slice(0, 3)}-${rest.slice(3)}`
}
