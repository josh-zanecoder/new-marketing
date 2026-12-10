import {
  FLYER_AE_FIELD_EMAIL,
  FLYER_AE_FIELD_NAME,
  FLYER_AE_FIELD_NMLS,
  FLYER_AE_FIELD_PHONE,
  FLYER_AE_FIELDS,
  type FlyerAeField
} from '../constants/flyerAePlacement'
import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF,
  type FlyerAePrintSource
} from '../constants/flyerAePrintSource'
import type { FlyerAeValues } from '../types/flyerAePlacement'
import type { FlyerAeDirectoryEntry, FlyerAePrintRequest } from '../types/flyerAePrint'
import { formatFlyerNmls } from './formatFlyerNmls'
import { formatUsPhoneNumber } from './formatUsPhoneNumber'
import { cleanFlyerAeManualValue } from './normalizeFlyerAePrintRequest'

export function emptyFlyerAeValues(): FlyerAeValues {
  return {
    [FLYER_AE_FIELD_NAME]: '',
    [FLYER_AE_FIELD_PHONE]: '',
    [FLYER_AE_FIELD_EMAIL]: '',
    [FLYER_AE_FIELD_NMLS]: ''
  }
}

/** Phones print as `(123) 123-1234`, NMLS as `NMLS #123456`. */
function withPrintFormats(values: FlyerAeValues): FlyerAeValues {
  return {
    ...values,
    [FLYER_AE_FIELD_PHONE]: formatUsPhoneNumber(values[FLYER_AE_FIELD_PHONE]),
    [FLYER_AE_FIELD_NMLS]: formatFlyerNmls(values[FLYER_AE_FIELD_NMLS])
  }
}

export function flyerAeValuesFromDirectoryEntry(entry: FlyerAeDirectoryEntry): FlyerAeValues {
  return withPrintFormats({
    [FLYER_AE_FIELD_NAME]: entry.name,
    [FLYER_AE_FIELD_PHONE]: entry.phone,
    [FLYER_AE_FIELD_EMAIL]: entry.email,
    [FLYER_AE_FIELD_NMLS]: entry.nmls
  })
}

export function hasAnyFlyerAeValue(values: FlyerAeValues): boolean {
  return FLYER_AE_FIELDS.some((field) => values[field].trim())
}

/** Case-insensitive match on name, email, phone or NMLS. */
export function filterFlyerAeDirectory(
  entries: ReadonlyArray<FlyerAeDirectoryEntry>,
  query: string
): FlyerAeDirectoryEntry[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return [...entries]
  return entries.filter((entry) =>
    [entry.name, entry.email, entry.phone, entry.nmls].some((value) => value.toLowerCase().includes(needle))
  )
}

export type FlyerAePrintSelection = {
  source: FlyerAePrintSource
  self: FlyerAeValues
  ae: FlyerAeDirectoryEntry | null
  manual: FlyerAeValues
}

/** What the print step shows under "This will be printed on the flyer". */
export function flyerAePrintPreviewValues(selection: FlyerAePrintSelection): FlyerAeValues {
  if (selection.source === FLYER_AE_PRINT_SOURCE_AE) {
    return selection.ae ? flyerAeValuesFromDirectoryEntry(selection.ae) : emptyFlyerAeValues()
  }
  if (selection.source === FLYER_AE_PRINT_SOURCE_MANUAL) {
    return withPrintFormats(
      Object.fromEntries(
        FLYER_AE_FIELDS.map((field) => [field, cleanFlyerAeManualValue(selection.manual[field])])
      ) as FlyerAeValues
    )
  }
  return withPrintFormats(selection.self)
}

/**
 * Edit one value in the editor. Editing on "whoever prints it" / "a specific AE" starts
 * from the values currently showing and saves as typed-in values, so the version prints
 * exactly what was edited (the AE directory and session values are never overwritten).
 */
export function editFlyerAeSelectionValue(
  selection: FlyerAePrintSelection,
  field: FlyerAeField,
  value: string
): FlyerAePrintSelection {
  const edited =
    field === FLYER_AE_FIELD_PHONE ? formatUsPhoneNumber(value) : value
  if (selection.source === FLYER_AE_PRINT_SOURCE_MANUAL) {
    return { ...selection, manual: { ...selection.manual, [field]: edited } }
  }
  const manual = { ...flyerAePrintPreviewValues(selection), [field]: edited }
  return { ...selection, source: FLYER_AE_PRINT_SOURCE_MANUAL, manual }
}

/** Switch "whose info" option. Switching to typed-in always starts with empty fields,
 * so the previous AE / self values never leak into a fresh hand-typed version. */
export function selectFlyerAePrintSource(
  selection: FlyerAePrintSelection,
  next: FlyerAePrintSource
): FlyerAePrintSelection {
  if (next === FLYER_AE_PRINT_SOURCE_MANUAL) {
    return { ...selection, source: next, manual: emptyFlyerAeValues() }
  }
  return { ...selection, source: next }
}

/** Request body for the selection, or null while it is incomplete (button stays disabled). */
export function buildFlyerAePrintRequest(selection: FlyerAePrintSelection): FlyerAePrintRequest | null {
  if (selection.source === FLYER_AE_PRINT_SOURCE_AE) {
    return selection.ae ? { source: FLYER_AE_PRINT_SOURCE_AE, aeEmail: selection.ae.email } : null
  }
  if (selection.source === FLYER_AE_PRINT_SOURCE_MANUAL) {
    const values = flyerAePrintPreviewValues(selection)
    return hasAnyFlyerAeValue(values) ? { source: FLYER_AE_PRINT_SOURCE_MANUAL, values } : null
  }
  return { source: FLYER_AE_PRINT_SOURCE_SELF }
}
