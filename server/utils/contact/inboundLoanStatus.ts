import { normalizeLendingQbStatus } from '~~/shared/lendingQbStatusCategories'
import { readLoanFileEntries, type LoanFileEntry } from './loanFiles'

export type InboundLoanPropertyAddress = {
  street: string
  city: string
  state: string
  zip: string
  /** Only present when the CRM sent one (older events carry none). */
  county?: string
}

export type InboundLoanStatusFields = {
  loanStatus?: string
  loanStatusKey?: string
  loanStatusUpdatedAt?: Date
  loanPropertyAddress?: InboundLoanPropertyAddress
  /** Loan number of the loan file the status belongs to. */
  loanNumber?: string
  /** Loan application number (`APP…`) from Retail. Stored even without a loan status. */
  applicationNumber?: string
  /** Every loan file the event reports (merged with the stored ones when written). */
  loanFiles?: LoanFileEntry[]
  /**
   * The loan is re-sent only because its address changed. Marketing updates that loan's address and
   * never touches the contact's status (see `applyLoanDetailsOnlyPolicy`).
   */
  loanDetailsOnly?: boolean
}

function readLoanPropertyAddress(value: unknown): InboundLoanPropertyAddress | undefined {
  if (!value || typeof value !== 'object') return undefined
  const row = value as Record<string, unknown>
  const text = (key: string) => (typeof row[key] === 'string' ? row[key].trim() : '')
  return {
    street: text('street'),
    city: text('city'),
    state: text('state'),
    zip: text('zip'),
    ...(typeof row.county === 'string' ? { county: text('county') } : {}),
  }
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' && !(value instanceof Date)) return null
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Read the optional LendingQB loan status off an inbound contact payload.
 * Returns `{}` when the event carries none (so the stored loan status is left untouched).
 * `fallbackAt` (the event `occurredAt`) is used when the CRM did not send `loanStatusUpdatedAt`.
 */
/**
 * Retail's loan application number (`LoanApplication.loanNumber`, e.g. `APP…`) for this borrower.
 * Shown when the borrower has an application but no LendingQB loan status yet.
 */
export function readInboundApplicationNumber(payload: Record<string, unknown>): string {
  return typeof payload.applicationNumber === 'string' ? payload.applicationNumber.trim() : ''
}

export function readInboundLoanStatusFields(
  payload: Record<string, unknown>,
  fallbackAt: unknown
): InboundLoanStatusFields {
  const applicationNumber = readInboundApplicationNumber(payload)
  const applicationFields: InboundLoanStatusFields = applicationNumber ? { applicationNumber } : {}
  const raw = typeof payload.loanStatus === 'string' ? payload.loanStatus.trim() : ''
  if (!raw) return applicationFields
  const key = normalizeLendingQbStatus(raw)
  if (!key) return applicationFields
  const at = parseDate(payload.loanStatusUpdatedAt) ?? parseDate(fallbackAt) ?? new Date()
  const loanPropertyAddress = readLoanPropertyAddress(payload.loanPropertyAddress)
  const loanNumber = typeof payload.loanNumber === 'string' ? payload.loanNumber.trim() : ''
  const loanFiles = readLoanFileEntries([
    ...(Array.isArray(payload.loanFiles) ? payload.loanFiles : []),
    ...(loanNumber
      ? [{ loanNumber, loanStatus: raw, loanStatusUpdatedAt: at, loanPropertyAddress }]
      : []),
  ])
  return {
    ...applicationFields,
    loanStatus: raw,
    loanStatusKey: key,
    loanStatusUpdatedAt: at,
    ...(loanPropertyAddress ? { loanPropertyAddress } : {}),
    ...(loanNumber ? { loanNumber } : {}),
    ...(loanFiles.length ? { loanFiles } : {}),
    ...(payload.loanDetailsOnly === true ? { loanDetailsOnly: true } : {}),
  }
}
