import {
  FLYER_AE_ALIGN_LEFT,
  FLYER_AE_ALIGNMENTS,
  FLYER_AE_COLOR_DEFAULT,
  FLYER_AE_FIELDS,
  FLYER_AE_FONT_SIZE_DEFAULT,
  FLYER_AE_FONT_SIZE_MAX,
  FLYER_AE_FONT_SIZE_MIN,
  FLYER_AE_HEX_COLOR_PATTERN,
  FLYER_AE_WIDTH_MIN,
  type FlyerAeAlign,
  type FlyerAeField
} from '../constants/flyerAePlacement'
import type { FlyerAePlacement } from '../types/flyerAePlacement'
import { normalizeFlyerAeFont } from './flyerAeFontFace'

const FIELD_SET = new Set<string>(FLYER_AE_FIELDS)
const ALIGN_SET = new Set<string>(FLYER_AE_ALIGNMENTS)

export class FlyerAePlacementError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FlyerAePlacementError'
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function requireFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new FlyerAePlacementError(`${label} must be a number`)
  }
  return value
}

function normalizeColor(value: unknown): string {
  const raw = typeof value === 'string' ? value.trim() : ''
  return FLYER_AE_HEX_COLOR_PATTERN.test(raw) ? raw.toLowerCase() : FLYER_AE_COLOR_DEFAULT
}

function normalizeOne(raw: unknown): FlyerAePlacement {
  if (!raw || typeof raw !== 'object') {
    throw new FlyerAePlacementError('Each placement must be an object')
  }
  const row = raw as Record<string, unknown>

  const field = typeof row.field === 'string' ? row.field : ''
  if (!FIELD_SET.has(field)) {
    throw new FlyerAePlacementError('Unknown AE field')
  }

  const page = requireFiniteNumber(row.page, 'page')
  if (!Number.isInteger(page) || page < 0) {
    throw new FlyerAePlacementError('page must be a non-negative integer')
  }

  const width = clamp(requireFiniteNumber(row.width, 'width'), FLYER_AE_WIDTH_MIN, 1)
  const x = clamp(requireFiniteNumber(row.x, 'x'), 0, 1 - width)
  const y = clamp(requireFiniteNumber(row.y, 'y'), 0, 1)

  const fontSize =
    row.fontSize === undefined
      ? FLYER_AE_FONT_SIZE_DEFAULT
      : clamp(
          requireFiniteNumber(row.fontSize, 'fontSize'),
          FLYER_AE_FONT_SIZE_MIN,
          FLYER_AE_FONT_SIZE_MAX
        )

  const alignRaw = typeof row.align === 'string' ? row.align : ''
  const align: FlyerAeAlign = ALIGN_SET.has(alignRaw)
    ? (alignRaw as FlyerAeAlign)
    : FLYER_AE_ALIGN_LEFT

  return {
    field: field as FlyerAeField,
    page,
    x,
    y,
    width,
    fontSize,
    color: normalizeColor(row.color),
    align,
    bold: row.bold === true,
    font: normalizeFlyerAeFont(row.font)
  }
}

/**
 * Validate + clamp AE placements from an API body.
 * Throws {@link FlyerAePlacementError} on malformed input; keeps the last entry per field.
 */
export function normalizeFlyerAePlacements(input: unknown): FlyerAePlacement[] {
  if (!Array.isArray(input)) {
    throw new FlyerAePlacementError('placements must be an array')
  }
  if (input.length > FLYER_AE_FIELDS.length * 2) {
    throw new FlyerAePlacementError('Too many placements')
  }

  const byField = new Map<FlyerAeField, FlyerAePlacement>()
  for (const raw of input) {
    const placement = normalizeOne(raw)
    byField.set(placement.field, placement)
  }

  return FLYER_AE_FIELDS.flatMap((field) => {
    const placement = byField.get(field)
    return placement ? [placement] : []
  })
}
