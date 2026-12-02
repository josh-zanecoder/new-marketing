export const CONTACT_EVENT_TYPES = {
  CREATED: 'contact.created',
  UPDATED: 'contact.updated',
  DELETED: 'contact.deleted',
  UNSUBSCRIBED: 'contact.unsubscribed',
} as const

export type ContactEventType = (typeof CONTACT_EVENT_TYPES)[keyof typeof CONTACT_EVENT_TYPES]

export type ContactAddress = {
  street: string
  unit?: string
  city: string
  state: string
  county: string
}

export type ContactPayload = {
  externalId: string
  tenantId: string
  dBname: string
  /** Preferred; use together when CRM sends split names. */
  firstName?: string
  lastName?: string
  /** @deprecated inbound-only; stored as firstName when last not sent */
  name?: string
  email: string
  phone?: string
  company: string
  address: ContactAddress
  /** Single CRM / marketing type key (legacy triad or tenant-defined). */
  contactType?: string
  /** Multiple type keys when CRM sends a list (preferred for multi-label). */
  contactTypes?: string[]
  /** Structured segment (e.g. retail partner type + subtype keys). */
  contactProfile?: { typeKey: string; subtypeKeys?: string[] }
  /** Contact lifecycle/status from source system. */
  status?: string
  /** Optional stage from source system (pipeline stage, etc.). */
  stage?: string
  /**
   * LendingQB loan status exactly as the LOS reports it (never rewritten). Optional and only sent
   * when the CRM learns a new loan status; ordinary contact updates omit it. Invalid values are
   * ignored by the consumer instead of rejecting the whole event.
   */
  loanStatus?: string
  /** ISO time the loan status changed in the CRM. Used to ignore out-of-order events. */
  loanStatusUpdatedAt?: string
  /**
   * Subject-property address of the loan file that produced `loanStatus`. Only applied together
   * with a loan status, so an ordinary contact update cannot wipe it.
   */
  loanPropertyAddress?: {
    street?: string
    city?: string
    state?: string
    zip?: string
    county?: string
  }
  /** Loan number of the loan file that produced `loanStatus`. */
  loanNumber?: string
  /**
   * True when the loan is re-sent only because its property address changed (status unchanged):
   * the address of that loan is updated and the contact's loan status is left alone.
   */
  loanDetailsOnly?: boolean
  /** Every loan file of the borrower the CRM knows (number, status, time, property address). */
  loanFiles?: Array<{
    loanNumber: string
    loanStatus?: string
    loanStatusUpdatedAt?: string
    loanPropertyAddress?: { street?: string; city?: string; state?: string; zip?: string; county?: string }
  }>
  channel: string | null
}

/** Resolve Kafka / CRM payload into stored first + last (no word-splitting). */
export function namesFromContactPayload(p: ContactPayload): { firstName: string; lastName: string } {
  const fn = typeof p.firstName === 'string' ? p.firstName.trim() : ''
  const ln = typeof p.lastName === 'string' ? p.lastName.trim() : ''
  if (fn || ln) return { firstName: fn, lastName: ln }
  const legacy = typeof p.name === 'string' ? p.name.trim() : ''
  return { firstName: legacy, lastName: '' }
}

export type ContactEventEnvelope = {
  eventType: typeof CONTACT_EVENT_TYPES.CREATED | typeof CONTACT_EVENT_TYPES.UPDATED
  occurredAt: string
  dBname: string
  tenantId: string
  payload: ContactPayload
}

export type ContactDeletedPayload = {
  externalId: string
  tenantId: string
  dBname: string
}

export type ContactDeletedEventEnvelope = {
  eventType: typeof CONTACT_EVENT_TYPES.DELETED
  occurredAt: string
  dBname: string
  tenantId: string
  payload: ContactDeletedPayload
}

/** CRM ratesheet bounce (or similar) — unsubscribe marketing contacts by email. */
export type ContactUnsubscribedPayload = {
  email: string
  tenantId: string
  dBname: string
  reason?: string
  source?: string
  event?: string
  messageId?: string
}

export type ContactUnsubscribedEventEnvelope = {
  eventType: typeof CONTACT_EVENT_TYPES.UNSUBSCRIBED
  occurredAt: string
  dBname: string
  tenantId: string
  payload: ContactUnsubscribedPayload
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

export function parseContactDeletedEventEnvelope(input: unknown): ContactDeletedEventEnvelope | null {
  if (!isObject(input)) return null
  if (input.eventType !== CONTACT_EVENT_TYPES.DELETED) return null
  if (typeof input.occurredAt !== 'string') return null
  if (typeof input.dBname !== 'string') return null
  if (typeof input.tenantId !== 'string') return null
  if (!isObject(input.payload)) return null
  const p = input.payload
  if (typeof p.externalId !== 'string') return null
  if (typeof p.tenantId !== 'string') return null
  if (typeof p.dBname !== 'string') return null
  return input as ContactDeletedEventEnvelope
}

export function parseContactUnsubscribedEventEnvelope(
  input: unknown
): ContactUnsubscribedEventEnvelope | null {
  if (!isObject(input)) return null
  if (input.eventType !== CONTACT_EVENT_TYPES.UNSUBSCRIBED) return null
  if (typeof input.occurredAt !== 'string') return null
  if (typeof input.dBname !== 'string') return null
  if (typeof input.tenantId !== 'string') return null
  if (!isObject(input.payload)) return null
  const p = input.payload
  if (typeof p.email !== 'string' || !p.email.trim()) return null
  if (typeof p.tenantId !== 'string') return null
  if (typeof p.dBname !== 'string') return null
  return input as ContactUnsubscribedEventEnvelope
}

export function parseContactEventEnvelope(input: unknown): ContactEventEnvelope | null {
  if (!isObject(input)) return null
  const eventType = input.eventType
  if (eventType !== CONTACT_EVENT_TYPES.CREATED && eventType !== CONTACT_EVENT_TYPES.UPDATED) return null
  if (typeof input.occurredAt !== 'string') return null
  if (typeof input.dBname !== 'string') return null
  if (typeof input.tenantId !== 'string') return null
  if (!isObject(input.payload)) return null

  const p = input.payload
  if (typeof p.externalId !== 'string') return null
  if (typeof p.tenantId !== 'string') return null
  if (typeof p.dBname !== 'string') return null
  if (
    !(
      typeof p.name === 'string'
      || typeof p.firstName === 'string'
      || typeof p.lastName === 'string'
    )
  ) {
    return null
  }
  if (typeof p.email !== 'string') return null
  if (!(typeof p.phone === 'string' || typeof p.phone === 'undefined')) return null
  if (typeof p.company !== 'string') return null
  if (!isObject(p.address)) return null
  if (typeof p.address.street !== 'string') return null
  if (typeof p.address.city !== 'string') return null
  if (typeof p.address.state !== 'string') return null
  if (typeof p.address.county !== 'string') return null
  const multi = p.contactTypes
  const single = p.contactType
  const hasTypes =
    (Array.isArray(multi) && multi.some((x) => String(x ?? '').trim())) ||
    (typeof single === 'string' && single.trim()) ||
    (Array.isArray(single) && single.some((x) => String(x ?? '').trim()))
  if (!hasTypes) return null
  if (!(typeof p.status === 'string' || typeof p.status === 'undefined')) return null
  if (!(typeof p.stage === 'string' || typeof p.stage === 'undefined')) return null
  if (!(typeof p.channel === 'string' || p.channel === null)) return null

  return input as ContactEventEnvelope
}
