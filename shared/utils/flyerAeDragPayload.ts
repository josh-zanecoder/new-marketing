import {
  FLYER_AE_DRAG_DATA_TYPE,
  FLYER_AE_FIELDS,
  type FlyerAeField
} from '../constants/flyerAePlacement'

const FIELD_SET = new Set<string>(FLYER_AE_FIELDS)

/** `dataTransfer` payload when dragging a field chip from the palette. */
export function buildFlyerAeDragPayload(field: FlyerAeField): string {
  return JSON.stringify({ kind: FLYER_AE_DRAG_DATA_TYPE, field })
}

/** Field from a palette drop, or null for anything else dropped on the page. */
export function parseFlyerAeDragPayload(raw: string | null | undefined): FlyerAeField | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { kind?: unknown; field?: unknown }
    if (parsed.kind !== FLYER_AE_DRAG_DATA_TYPE) return null
    return typeof parsed.field === 'string' && FIELD_SET.has(parsed.field)
      ? (parsed.field as FlyerAeField)
      : null
  } catch {
    // ignore: non-JSON text (e.g. a dragged link) is not a palette field
    return null
  }
}
