import { Types, type Connection } from 'mongoose'
import {
  namesFromContactPayload,
  type ContactDeletedEventEnvelope,
  type ContactEventEnvelope,
  type ContactPayload,
  type ContactUnsubscribedEventEnvelope
} from '../schemas/events/contactEvents'
import { unsubscribeContactsOnBounce } from '@server/utils/contact/unsubscribeContactsOnBounce'
import { logger } from '../../utils/logger'
import { getTenantClientModels } from '../../models/tenant/tenantClientModels'
import { getTenantConnectionForInboundEvent } from '../tenantConnection'
import {
  rebuildAllNonStaticRecipientListsForTenant,
  syncContactRecipientListMembership
} from '@server/utils/recipient/syncContactRecipientListMembership'
import {
  reconcileStatusRulesForConnection,
  scheduleStatusRulesForContacts
} from '@server/services/campaignStatusRules.service'
import {
  applyContactTypeFieldsToSetDoc,
  normalizeContactTypeInput
} from '@server/utils/contact/contactTypeWrite'
import { resolveDefaultContactTypeKey } from '@server/utils/contact/resolveDefaultContactTypeKey'
import { resolveMarketingInboundSyncUpsertBatchSize } from '../inboundSyncConstants'
import {
  readInboundLoanStatusFields,
  type InboundLoanStatusFields
} from '@server/utils/contact/inboundLoanStatus'
import type { InboundContactCollection } from '@server/utils/contact/collapseInboundContactsByEmail'
import { collapseInboundContactsForTenant } from '@server/utils/contact/collapseInboundContactsForTenant'
import { KAFKA_INBOUND_CONTACT_SOURCE } from '@server/utils/contact/inboundContactSource'
import {
  promoteAudienceOwner,
  shouldPromoteAudienceOwner
} from '@server/utils/contact/audienceOwnerMetadata'

function readContactProfileFromInboundPayload(
  payload: Record<string, unknown>
): { typeKey: string; subtypeKeys: string[] } | null {
  const raw = payload.contactProfile
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const typeKey = typeof o.typeKey === 'string' ? o.typeKey.trim().toLowerCase() : ''
  if (!typeKey) return null
  const sk = o.subtypeKeys
  const subtypeKeys = Array.isArray(sk)
    ? sk.map((x) => String(x).trim().toLowerCase()).filter(Boolean)
    : []
  return { typeKey, subtypeKeys }
}

function normalizeStringArray(raw: unknown, lower = false): string[] {
  if (!Array.isArray(raw)) return []
  const out = raw
    .map((x) => String(x ?? '').trim())
    .filter(Boolean)
    .map((x) => (lower ? x.toLowerCase() : x))
  return [...new Set(out)]
}

function readPartnerRelationshipsFromMetadata(
  metadata: Record<string, unknown>
): {
  partnerEmails: string[]
  partnerExternalIds: string[]
  partnerOwnerEmails: string[]
  partnerTypeKeys: string[]
  partnerNames: string[]
} | null {
  const relRaw = metadata.relationships
  if (!relRaw || typeof relRaw !== 'object') return null
  const rel = relRaw as Record<string, unknown>
  const partnerEmails = normalizeStringArray(rel.partnerEmails, true)
  const partnerExternalIds = normalizeStringArray(rel.partnerExternalIds, false)
  const partnerOwnerEmails = normalizeStringArray(rel.partnerOwnerEmails, true)
  const partnerTypeKeys = normalizeStringArray(rel.partnerTypeKeys, true)
  const partnerNames = normalizeStringArray(rel.partnerNames, false)
  if (
    !partnerEmails.length &&
    !partnerExternalIds.length &&
    !partnerOwnerEmails.length &&
    !partnerTypeKeys.length &&
    !partnerNames.length
  ) {
    return null
  }
  return { partnerEmails, partnerExternalIds, partnerOwnerEmails, partnerTypeKeys, partnerNames }
}

function readStatusFromPayloadAndMetadata(
  payload: Record<string, unknown>,
  metadata: Record<string, unknown>
): string {
  const fromPayload = typeof payload.status === 'string' ? payload.status.trim() : ''
  if (fromPayload) return fromPayload
  return typeof metadata.status === 'string' ? metadata.status.trim() : ''
}

function readStageFromPayloadAndMetadata(
  payload: Record<string, unknown>,
  metadata: Record<string, unknown>
): string {
  const fromPayload = typeof payload.stage === 'string' ? payload.stage.trim() : ''
  if (fromPayload) return fromPayload
  return typeof metadata.stage === 'string' ? metadata.stage.trim() : ''
}

function readOwnerFieldsFromMetadata(metadata: Record<string, unknown>): {
  ownerId: string
  ownerEmail: string
  ownerFirstName: string
  ownerLastName: string
  ownerAvatarUrl: string
  ownerPhone: string
  ownerNmls: string
} {
  return {
    ownerId: typeof metadata.ownerId === 'string' ? metadata.ownerId : '',
    ownerEmail: typeof metadata.ownerEmail === 'string' ? metadata.ownerEmail : '',
    ownerFirstName:
      typeof metadata.ownerFirstName === 'string' ? metadata.ownerFirstName.trim() : '',
    ownerLastName: typeof metadata.ownerLastName === 'string' ? metadata.ownerLastName.trim() : '',
    ownerAvatarUrl:
      typeof metadata.ownerAvatarUrl === 'string' ? metadata.ownerAvatarUrl.trim() : '',
    ownerPhone: typeof metadata.ownerPhone === 'string' ? metadata.ownerPhone.trim() : '',
    ownerNmls:
      typeof metadata.ownerNmls === 'string'
        ? metadata.ownerNmls.trim()
        : typeof metadata.ownerNmls === 'number' && Number.isFinite(metadata.ownerNmls)
          ? String(metadata.ownerNmls)
          : ''
  }
}

function ownerFieldsForContactMetadata(
  metadata: Record<string, unknown>
): Record<string, string> {
  const owner = readOwnerFieldsFromMetadata(metadata)
  return {
    ...(owner.ownerId ? { ownerId: owner.ownerId } : {}),
    ...(owner.ownerEmail ? { ownerEmail: owner.ownerEmail } : {}),
    ...(owner.ownerFirstName ? { ownerFirstName: owner.ownerFirstName } : {}),
    ...(owner.ownerLastName ? { ownerLastName: owner.ownerLastName } : {}),
    ...(owner.ownerAvatarUrl ? { ownerAvatarUrl: owner.ownerAvatarUrl } : {}),
    ...(owner.ownerPhone ? { ownerPhone: owner.ownerPhone } : {}),
    ...(owner.ownerNmls ? { ownerNmls: owner.ownerNmls } : {})
  }
}

type SyncSnapshotContact = {
  externalId: string
  firstName?: string
  lastName?: string
  /** @deprecated sync payloads may still send single name */
  name?: string
  email: string
  phone?: string
  company?: string
  address?: Record<string, unknown>
  contactType?: string
  contactTypes?: string[]
  channel?: string
  metadata?: Record<string, unknown>
  /** Optional LendingQB loan status (see ContactPayload). */
  loanStatus?: string
  loanStatusUpdatedAt?: string
}

type SyncSnapshotUpsertRow = {
  externalId: string
  email: string
  firstName: string
  lastName: string
  phone: string
  address: Record<string, unknown>
  company: string
  channel: string
  ownerId: string
  ownerEmail: string
  ownerFirstName: string
  ownerLastName: string
  ownerAvatarUrl: string
  ownerPhone: string
  status: string
  stage: string
  loanStatusFields: InboundLoanStatusFields
  /** Normalized keys written to `contactType` on the tenant contact. */
  contactTypeKeys: string[]
  partnerRelationships: {
    partnerEmails: string[]
    partnerExternalIds: string[]
    partnerOwnerEmails: string[]
    partnerTypeKeys: string[]
    partnerNames: string[]
  } | null
}

async function persistInboundContact(
  tenantConn: Connection,
  setDoc: Record<string, unknown>
): Promise<void> {
  const models = getTenantClientModels(tenantConn)
  const { keptIds, retiredIds } = await collapseInboundContactsForTenant({
    tenantConn,
    Contact: models.Contact as unknown as InboundContactCollection,
    source: KAFKA_INBOUND_CONTACT_SOURCE,
    rows: [
      {
        email: String(setDoc.email ?? ''),
        externalId: String(setDoc.externalId ?? ''),
        setDoc
      }
    ]
  })
  for (const id of [...keptIds, ...retiredIds]) {
    if (!Types.ObjectId.isValid(id)) continue
    await syncContactRecipientListMembership(tenantConn, new Types.ObjectId(id))
  }
  // Status automation: react to the contact's current LendingQB status (never blocks the event).
  scheduleStatusRulesForContacts(
    tenantConn,
    keptIds.filter((id) => Types.ObjectId.isValid(id))
  )
}

export async function createContactFromCreatedEvent(contactEvent: ContactEventEnvelope): Promise<void> {
  const tenantConn = await getTenantConnectionForInboundEvent(contactEvent.tenantId, {
    eventType: contactEvent.eventType,
    dBname: contactEvent.dBname
  })
  if (!tenantConn) return
  const email = String(contactEvent.payload.email || '').toLowerCase()
  const rawPayloadMetadata =
    (contactEvent.payload as unknown as { metadata?: Record<string, unknown> }).metadata ?? {}
  // Advanced Recipient Filtering tenants only (see audienceOwnerMetadata.ts).
  const payloadMetadata = (await shouldPromoteAudienceOwner(tenantConn, [rawPayloadMetadata]))
    ? promoteAudienceOwner(rawPayloadMetadata)
    : rawPayloadMetadata
  const status = readStatusFromPayloadAndMetadata(
    contactEvent.payload as unknown as Record<string, unknown>,
    payloadMetadata
  )
  const stage = readStageFromPayloadAndMetadata(
    contactEvent.payload as unknown as Record<string, unknown>,
    payloadMetadata
  )
  const { firstName, lastName } = namesFromContactPayload(contactEvent.payload)
  const p = contactEvent.payload as ContactPayload & { contactTypes?: unknown }
  const setDoc: Record<string, unknown> = {
    externalId: contactEvent.payload.externalId,
    source: KAFKA_INBOUND_CONTACT_SOURCE,
    firstName,
    lastName,
    email,
    phone: contactEvent.payload.phone ?? '',
    address: contactEvent.payload.address,
    company: contactEvent.payload.company || '',
    channel: contactEvent.payload.channel ?? 'email',
    status,
    stage,
    deletedAt: null,
    metadata: {
      ...payloadMetadata,
      ...ownerFieldsForContactMetadata(payloadMetadata)
    },
    // Only present when the CRM sent a LendingQB loan status; otherwise the stored one is kept.
    ...readInboundLoanStatusFields(
      contactEvent.payload as unknown as Record<string, unknown>,
      contactEvent.occurredAt
    )
  }
  const fromMulti = normalizeContactTypeInput(p.contactTypes)
  const fromSingle = normalizeContactTypeInput(p.contactType)
  setDoc.contactType = fromMulti.length ? fromMulti : fromSingle
  await applyContactTypeFieldsToSetDoc(setDoc, tenantConn)
  const profile = readContactProfileFromInboundPayload(p as unknown as Record<string, unknown>)
  if (profile) {
    setDoc.contactProfile = profile
  }
  const relationships = readPartnerRelationshipsFromMetadata(payloadMetadata)
  if (relationships) {
    setDoc.metadata = {
      ...(setDoc.metadata as Record<string, unknown>),
      relationships
    }
  }
  await persistInboundContact(tenantConn, setDoc)
}

export async function updateContactFromUpdatedEvent(contactEvent: ContactEventEnvelope): Promise<void> {
  const tenantConn = await getTenantConnectionForInboundEvent(contactEvent.tenantId, {
    eventType: contactEvent.eventType,
    dBname: contactEvent.dBname
  })
  if (!tenantConn) return
  const email = String(contactEvent.payload.email || '').toLowerCase()
  const rawPayloadMetadataU =
    (contactEvent.payload as unknown as { metadata?: Record<string, unknown> }).metadata ?? {}
  // Advanced Recipient Filtering tenants only (see audienceOwnerMetadata.ts).
  const payloadMetadata = (await shouldPromoteAudienceOwner(tenantConn, [rawPayloadMetadataU]))
    ? promoteAudienceOwner(rawPayloadMetadataU)
    : rawPayloadMetadataU
  const status = readStatusFromPayloadAndMetadata(
    contactEvent.payload as unknown as Record<string, unknown>,
    payloadMetadata
  )
  const stage = readStageFromPayloadAndMetadata(
    contactEvent.payload as unknown as Record<string, unknown>,
    payloadMetadata
  )
  const { firstName: fnU, lastName: lnU } = namesFromContactPayload(contactEvent.payload)
  const pU = contactEvent.payload as ContactPayload & { contactTypes?: unknown }
  const setDocU: Record<string, unknown> = {
    externalId: contactEvent.payload.externalId,
    source: KAFKA_INBOUND_CONTACT_SOURCE,
    firstName: fnU,
    lastName: lnU,
    email,
    phone: contactEvent.payload.phone ?? '',
    address: contactEvent.payload.address,
    company: contactEvent.payload.company || '',
    channel: contactEvent.payload.channel ?? 'email',
    status,
    stage,
    deletedAt: null,
    metadata: {
      ...payloadMetadata,
      ...ownerFieldsForContactMetadata(payloadMetadata)
    },
    // Only present when the CRM sent a LendingQB loan status; otherwise the stored one is kept.
    ...readInboundLoanStatusFields(
      contactEvent.payload as unknown as Record<string, unknown>,
      contactEvent.occurredAt
    )
  }
  const fromMultiU = normalizeContactTypeInput(pU.contactTypes)
  const fromSingleU = normalizeContactTypeInput(pU.contactType)
  setDocU.contactType = fromMultiU.length ? fromMultiU : fromSingleU
  await applyContactTypeFieldsToSetDoc(setDocU, tenantConn)
  const profileU = readContactProfileFromInboundPayload(pU as unknown as Record<string, unknown>)
  if (profileU) {
    setDocU.contactProfile = profileU
  }
  const relationshipsU = readPartnerRelationshipsFromMetadata(payloadMetadata)
  if (relationshipsU) {
    setDocU.metadata = {
      ...(setDocU.metadata as Record<string, unknown>),
      relationships: relationshipsU
    }
  }
  await persistInboundContact(tenantConn, setDocU)
}

export async function softDeleteContactFromDeletedEvent(
  deletedEvent: ContactDeletedEventEnvelope
): Promise<void> {
  const tenantConn = await getTenantConnectionForInboundEvent(deletedEvent.tenantId, {
    eventType: deletedEvent.eventType,
    dBname: deletedEvent.dBname
  })
  if (!tenantConn) return
  const models = getTenantClientModels(tenantConn)
  const deletedAt = new Date()
  const payloadMetadata =
    (deletedEvent.payload as unknown as { metadata?: Record<string, unknown> }).metadata ?? {}
  await models.Contact.updateOne(
    {
      externalId: deletedEvent.payload.externalId,
      source: KAFKA_INBOUND_CONTACT_SOURCE
    },
    {
      $set: {
        deletedAt,
        metadata: {
          deletedAt: deletedEvent.occurredAt,
          ...ownerFieldsForContactMetadata(payloadMetadata)
        }
      }
    }
  )
  const doc = await models.Contact.findOne(
    {
      externalId: deletedEvent.payload.externalId,
      source: KAFKA_INBOUND_CONTACT_SOURCE
    },
    { _id: 1 }
  ).lean()
  if (doc?._id) {
    await syncContactRecipientListMembership(tenantConn, doc._id as Types.ObjectId)
  }
}

export async function upsertContactsFromSyncSnapshot(params: {
  tenantId: string
  dBname: string
  occurredAt: string
  contacts: SyncSnapshotContact[]
  heartbeat?: () => Promise<void>
}): Promise<number> {
  const tenantConn = await getTenantConnectionForInboundEvent(params.tenantId, {
    eventType: 'marketing.sync.requested',
    dBname: params.dBname
  })

  if (!tenantConn || !Array.isArray(params.contacts) || params.contacts.length === 0) return 0

  const models = getTenantClientModels(tenantConn)
  const defaultTypeKey = await resolveDefaultContactTypeKey(tenantConn)
  const batchSize = resolveMarketingInboundSyncUpsertBatchSize()
  let totalSynced = 0

  for (let start = 0; start < params.contacts.length; start += batchSize) {
    const contactSlice = params.contacts.slice(start, start + batchSize)
    totalSynced += await upsertContactSyncSlice(
      tenantConn,
      models,
      defaultTypeKey,
      params.occurredAt,
      contactSlice
    )
    await params.heartbeat?.()
  }

  return totalSynced
}

async function upsertContactSyncSlice(
  tenantConn: Awaited<ReturnType<typeof getTenantConnectionForInboundEvent>>,
  models: ReturnType<typeof getTenantClientModels>,
  defaultTypeKey: string,
  occurredAt: string,
  contacts: SyncSnapshotContact[]
): Promise<number> {
  if (!tenantConn || contacts.length === 0) return 0

  // Advanced Recipient Filtering tenants only: looked up once per slice, and only when it carries a
  // corrected owner.
  const promoteOwner = await shouldPromoteAudienceOwner(
    tenantConn,
    contacts.map((c) => c.metadata)
  )

  const rows = contacts
    .map((c) => {
      const externalId = String(c.externalId || '').trim()
      const email = String(c.email || '').trim().toLowerCase()

      if (!externalId || !email) return null

      const rawMetadata = c.metadata ?? {}
      const payloadMetadata = promoteOwner ? promoteAudienceOwner(rawMetadata) : rawMetadata
      const ownerFields = readOwnerFieldsFromMetadata(payloadMetadata)

      const status = readStatusFromPayloadAndMetadata(
        c as unknown as Record<string, unknown>,
        payloadMetadata
      )

      const stage = readStageFromPayloadAndMetadata(
        c as unknown as Record<string, unknown>,
        payloadMetadata
      )

      const fn = String(c.firstName ?? '').trim()
      const ln = String(c.lastName ?? '').trim()
      const legacy = String(c.name ?? '').trim()

      const firstName = fn || legacy
      const lastName = ln

      let contactTypeKeys = normalizeContactTypeInput(
        Array.isArray(c.contactTypes) && c.contactTypes.length
          ? c.contactTypes
          : c.contactType
      )

      if (!contactTypeKeys.length) {
        contactTypeKeys = [defaultTypeKey]
      }

      const row: SyncSnapshotUpsertRow = {
        externalId,
        email,
        firstName,
        lastName,
        phone: c.phone ?? '',
        address: c.address ?? {},
        company: c.company ?? '',
        channel: c.channel ?? 'email',
        ownerId: ownerFields.ownerId,
        ownerEmail: ownerFields.ownerEmail,
        ownerFirstName: ownerFields.ownerFirstName,
        ownerLastName: ownerFields.ownerLastName,
        ownerAvatarUrl: ownerFields.ownerAvatarUrl,
        ownerPhone: ownerFields.ownerPhone,
        status,
        stage,
        loanStatusFields: readInboundLoanStatusFields(
          c as unknown as Record<string, unknown>,
          occurredAt
        ),
        contactTypeKeys,
        partnerRelationships: readPartnerRelationshipsFromMetadata(payloadMetadata)
      }

      return row
    })
    .filter((x): x is SyncSnapshotUpsertRow => Boolean(x))

  if (rows.length === 0) return 0

  const snapDocs = await Promise.all(
    rows.map(async (r) => {
      const snapSet: Record<string, unknown> = {
        externalId: r.externalId,
        source: KAFKA_INBOUND_CONTACT_SOURCE,
        firstName: r.firstName,
        lastName: r.lastName,
        email: r.email,
        phone: r.phone,
        address: r.address,
        company: r.company,
        channel: r.channel,
        status: r.status,
        stage: r.stage,
        deletedAt: null,
        metadata: {
          ...ownerFieldsForContactMetadata({
            ownerId: r.ownerId,
            ownerEmail: r.ownerEmail,
            ownerFirstName: r.ownerFirstName,
            ownerLastName: r.ownerLastName,
            ownerAvatarUrl: r.ownerAvatarUrl,
            ownerPhone: r.ownerPhone
          }),
          ...(r.partnerRelationships ? { relationships: r.partnerRelationships } : {}),
          syncOccurredAt: occurredAt
        },
        contactType: r.contactTypeKeys,
        ...r.loanStatusFields
      }

      await applyContactTypeFieldsToSetDoc(snapSet, tenantConn)

      return {
        row: r,
        snapSet
      }
    })
  )

  await collapseInboundContactsForTenant({
    tenantConn,
    Contact: models.Contact as unknown as InboundContactCollection,
    source: KAFKA_INBOUND_CONTACT_SOURCE,
    rows: snapDocs.map(({ row, snapSet }) => ({
      email: row.email,
      externalId: row.externalId,
      setDoc: snapSet
    }))
  })

  // List membership is deferred to end-of-sync (see finalizeInboundSyncRecipientLists).
  return rows.length
}

/** Rebuild dynamic/filter recipient lists once after the final sync chunk. */
export async function finalizeInboundSyncRecipientLists(params: {
  tenantId: string
  dBname: string
  heartbeat?: () => Promise<void>
}): Promise<{ listCount: number; memberCount: number; concurrency: number }> {
  const tenantConn = await getTenantConnectionForInboundEvent(params.tenantId, {
    eventType: 'marketing.sync.requested',
    dBname: params.dBname
  })
  if (!tenantConn) return { listCount: 0, memberCount: 0, concurrency: 0 }
  const rebuilt = await rebuildAllNonStaticRecipientListsForTenant(tenantConn as Connection, {
    heartbeat: params.heartbeat
  })
  // Status automation: a bulk sync carries no per-contact events, so catch up once at the end.
  try {
    await reconcileStatusRulesForConnection(tenantConn as Connection)
  } catch (err) {
    console.error('[StatusRules] post-sync reconcile failed', err)
  }
  return rebuilt
}

/**
 * CRM ratesheet bounce unsubscribe → flip marketing Contact.isUnsubscribe by email.
 * Idempotent; no-ops when the email is unknown or already unsubscribed.
 */
export async function unsubscribeContactFromUnsubscribedEvent(
  event: ContactUnsubscribedEventEnvelope
): Promise<{ updated: number; alreadyUnsubscribed: number; notFound: boolean; skipped: boolean }> {
  const tenantConn = await getTenantConnectionForInboundEvent(event.tenantId, {
    eventType: event.eventType,
    dBname: event.dBname
  })
  if (!tenantConn) {
    logger.warn('contact.unsubscribed skipped (tenant connection not found)', {
      tenantId: event.tenantId,
      dBname: event.dBname,
      email: event.payload.email
    })
    return { updated: 0, alreadyUnsubscribed: 0, notFound: true, skipped: true }
  }

  const reason = String(event.payload.reason || 'ratesheet_bounce').trim() || 'ratesheet_bounce'
  const result = await unsubscribeContactsOnBounce(tenantConn, {
    email: event.payload.email,
    reason,
    messageId: event.payload.messageId
  })
  logger.info('contact.unsubscribed applied', {
    tenantId: event.tenantId,
    dBname: event.dBname,
    email: event.payload.email,
    reason,
    source: event.payload.source || '',
    ...result
  })
  return result
}
