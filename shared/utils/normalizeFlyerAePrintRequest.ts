import { FLYER_AE_FIELD_NMLS, FLYER_AE_FIELD_PHONE, FLYER_AE_FIELDS } from '../constants/flyerAePlacement'
import {
  FLYER_AE_MANUAL_VALUE_MAX_LENGTH,
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF
} from '../constants/flyerAePrintSource'
import type { FlyerAeValues } from '../types/flyerAePlacement'
import type { FlyerAePrintRequest } from '../types/flyerAePrint'
import { formatFlyerNmls } from './formatFlyerNmls'
import { formatUsPhoneNumber } from './formatUsPhoneNumber'

export class FlyerAePrintRequestError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FlyerAePrintRequestError'
  }
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g

/** Single-line, length-capped text safe to stamp on a PDF. */
export function cleanFlyerAeManualValue(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value
    .replace(CONTROL_CHARS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, FLYER_AE_MANUAL_VALUE_MAX_LENGTH)
}

function normalizeManualValues(input: unknown): FlyerAeValues {
  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const values = Object.fromEntries(
    FLYER_AE_FIELDS.map((field) => {
      const value = cleanFlyerAeManualValue(raw[field])
      if (field === FLYER_AE_FIELD_PHONE) return [field, formatUsPhoneNumber(value)]
      if (field === FLYER_AE_FIELD_NMLS) return [field, formatFlyerNmls(value)]
      return [field, value]
    })
  ) as FlyerAeValues
  if (!FLYER_AE_FIELDS.some((field) => values[field])) {
    throw new FlyerAePrintRequestError('Enter at least one detail to print')
  }
  return values
}

/**
 * Validate the print body. Missing / empty body means "my info" (session values).
 * Throws {@link FlyerAePrintRequestError} on malformed input.
 */
export function normalizeFlyerAePrintRequest(input: unknown): FlyerAePrintRequest {
  if (input === undefined || input === null || input === '') {
    return { source: FLYER_AE_PRINT_SOURCE_SELF }
  }
  if (typeof input !== 'object') {
    throw new FlyerAePrintRequestError('Print request must be an object')
  }
  const body = input as Record<string, unknown>

  switch (body.source ?? FLYER_AE_PRINT_SOURCE_SELF) {
    case FLYER_AE_PRINT_SOURCE_SELF:
      return { source: FLYER_AE_PRINT_SOURCE_SELF }
    case FLYER_AE_PRINT_SOURCE_AE: {
      const aeEmail = typeof body.aeEmail === 'string' ? body.aeEmail.trim().toLowerCase() : ''
      if (!aeEmail) throw new FlyerAePrintRequestError('Choose an AE to print for')
      return { source: FLYER_AE_PRINT_SOURCE_AE, aeEmail }
    }
    case FLYER_AE_PRINT_SOURCE_MANUAL:
      return { source: FLYER_AE_PRINT_SOURCE_MANUAL, values: normalizeManualValues(body.values) }
    default:
      throw new FlyerAePrintRequestError('Unknown print source')
  }
}
