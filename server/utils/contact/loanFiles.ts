import { normalizeLendingQbStatus } from '~~/shared/lendingQbStatusCategories'

/** One loan file (Retail Origination) of a borrower contact. */
export type LoanFileEntry = {
  loanNumber: string
  loanStatus: string
  loanStatusKey?: string
  updatedAt?: Date
  loanPropertyAddress?: { street: string; city: string; state: string; zip: string; county?: string }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value
  if (typeof value === 'string' && value.trim()) {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? undefined : parsed
  }
  return undefined
}

function readAddress(value: unknown): LoanFileEntry['loanPropertyAddress'] {
  if (!value || typeof value !== 'object') return undefined
  const row = value as Record<string, unknown>
  return {
    street: text(row.street),
    city: text(row.city),
    state: text(row.state),
    zip: text(row.zip),
    ...(typeof row.county === 'string' ? { county: text(row.county) } : {})
  }
}

/** Read loan file rows from a Kafka payload or a stored contact. Rows without a loan number are dropped. */
export function readLoanFileEntries(value: unknown): LoanFileEntry[] {
  if (!Array.isArray(value)) return []
  const out: LoanFileEntry[] = []
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue
    const row = raw as Record<string, unknown>
    const loanNumber = text(row.loanNumber)
    if (!loanNumber) continue
    const loanStatus = text(row.loanStatus)
    const key = loanStatus ? normalizeLendingQbStatus(loanStatus) : ''
    const updatedAt = toDate(row.updatedAt) ?? toDate(row.loanStatusUpdatedAt)
    const loanPropertyAddress = readAddress(row.loanPropertyAddress)
    out.push({
      loanNumber,
      loanStatus,
      ...(key ? { loanStatusKey: key } : {}),
      ...(updatedAt ? { updatedAt } : {}),
      ...(loanPropertyAddress ? { loanPropertyAddress } : {})
    })
  }
  return out
}

/** The loan file a contact's own loan status fields describe (undefined without a loan number). */
export function loanFileEntryFromStatusFields(doc: {
  loanNumber?: unknown
  loanStatus?: unknown
  loanStatusUpdatedAt?: unknown
  loanPropertyAddress?: unknown
}): LoanFileEntry[] {
  return readLoanFileEntries([
    {
      loanNumber: doc.loanNumber,
      loanStatus: doc.loanStatus,
      loanStatusUpdatedAt: doc.loanStatusUpdatedAt,
      loanPropertyAddress: doc.loanPropertyAddress
    }
  ])
}

/** Every loan file a stored contact knows about: its list plus the loan its status fields describe. */
export function storedLoanFileEntries(doc: {
  loanNumber?: unknown
  loanStatus?: unknown
  loanStatusUpdatedAt?: unknown
  loanPropertyAddress?: unknown
  loanFiles?: unknown
}): LoanFileEntry[] {
  return [...readLoanFileEntries(doc.loanFiles), ...loanFileEntryFromStatusFields(doc)]
}

/** Union by loan number; the newest row wins per loan; newest loan first. */
export function mergeLoanFileEntries(lists: LoanFileEntry[][]): LoanFileEntry[] {
  const byNumber = new Map<string, LoanFileEntry>()
  for (const entry of lists.flat()) {
    const current = byNumber.get(entry.loanNumber)
    const at = entry.updatedAt?.getTime() ?? 0
    const currentAt = current?.updatedAt?.getTime() ?? 0
    if (!current || at >= currentAt) byNumber.set(entry.loanNumber, entry)
  }
  return [...byNumber.values()].sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0))
}

/** Loan file as the API returns it (status already in its display wording). */
export type LoanFileSummary = {
  loanNumber: string
  status: string
  address: { street: string; city: string; state: string; zip: string }
}

/**
 * Loan file summaries for a contact, newest first. `loanNumber` (the one behind the contact's
 * status pill) is always first so the UI can show it and count the rest as "+N".
 */
export function loanFileSummaries(
  doc: Parameters<typeof storedLoanFileEntries>[0],
  statusLabel: (raw: string) => string = (raw) => raw
): LoanFileSummary[] {
  const primary = typeof doc.loanNumber === 'string' ? doc.loanNumber.trim() : ''
  const entries = mergeLoanFileEntries([storedLoanFileEntries(doc)])
  const ordered = [
    ...entries.filter((entry) => entry.loanNumber === primary),
    ...entries.filter((entry) => entry.loanNumber !== primary)
  ]
  return ordered.map((entry) => ({
    loanNumber: entry.loanNumber,
    status: statusLabel(entry.loanStatus),
    address: {
      street: entry.loanPropertyAddress?.street ?? '',
      city: entry.loanPropertyAddress?.city ?? '',
      state: entry.loanPropertyAddress?.state ?? '',
      zip: entry.loanPropertyAddress?.zip ?? ''
    }
  }))
}
