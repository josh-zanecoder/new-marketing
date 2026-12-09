import { FLYER_AE_REVISION_PARAM } from '../constants/flyerAeRevision'

/** Same-origin flyer binary URL (inline PDF/image for native browser viewer + print). */
export function buildFlyerFileUrl(flyerId: string): string {
  const id = String(flyerId ?? '').trim()
  if (!id) return ''
  return `/api/v1/tenant/flyers/${encodeURIComponent(id)}/file`
}

/**
 * Print-ready PDF with the signed-in AE's info stamped on (never cached, never shared).
 * `revision` picks a saved version (0 = Original); omitted = the version in use.
 */
export function buildFlyerPrintFileUrl(flyerId: string, revision?: number): string {
  const id = String(flyerId ?? '').trim()
  if (!id) return ''
  const base = `/api/v1/tenant/flyers/${encodeURIComponent(id)}/print`
  return typeof revision === 'number' ? `${base}?${FLYER_AE_REVISION_PARAM}=${revision}` : base
}

/** Admin same-origin flyer binary (includes soft-deleted docs for trash preview). */
export function buildAdminFlyerFileUrl(tenantId: string, flyerId: string): string {
  const tid = String(tenantId ?? '').trim()
  const id = String(flyerId ?? '').trim()
  if (!tid || !id) return ''
  return `/api/v1/admin/tenants/${encodeURIComponent(tid)}/flyers/${encodeURIComponent(id)}/file`
}
