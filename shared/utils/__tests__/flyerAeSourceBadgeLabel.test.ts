import { describe, expect, it } from 'vitest'
import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF
} from '../../constants/flyerAePrintSource'
import { FLYER_AE_PRINT_SOURCE_LABELS } from '../../constants/flyerAePrintCopy'
import type { FlyerAePlacement } from '../../types/flyerAePlacement'
import { defaultFlyerAeSource } from '../flyerAeSource'
import { flyerAeSourceBadgeLabel } from '../flyerAeSourceBadgeLabel'

const placement = { field: 'name', page: 0, x: 0, y: 0, width: 0.2, fontSize: 12 } as FlyerAePlacement
const base = { contentType: 'application/pdf', aePlacements: [placement] }

const withValues = (source: typeof FLYER_AE_PRINT_SOURCE_AE | typeof FLYER_AE_PRINT_SOURCE_MANUAL, name: string) => ({
  ...base,
  aeSource: {
    source,
    aeEmail: '',
    values: { ...defaultFlyerAeSource().values, name }
  }
})

describe('flyerAeSourceBadgeLabel', () => {
  it('shows the chosen option for whoever prints it', () => {
    expect(flyerAeSourceBadgeLabel({ ...base, aeSource: defaultFlyerAeSource() })).toBe(
      FLYER_AE_PRINT_SOURCE_LABELS[FLYER_AE_PRINT_SOURCE_SELF]
    )
  })

  it('appends the AE name for a specific AE', () => {
    expect(flyerAeSourceBadgeLabel(withValues(FLYER_AE_PRINT_SOURCE_AE, 'Jane Doe'))).toBe(
      `${FLYER_AE_PRINT_SOURCE_LABELS[FLYER_AE_PRINT_SOURCE_AE]}: Jane Doe`
    )
  })

  it('shows the typed option, with the name when typed', () => {
    expect(flyerAeSourceBadgeLabel(withValues(FLYER_AE_PRINT_SOURCE_MANUAL, ''))).toBe(
      FLYER_AE_PRINT_SOURCE_LABELS[FLYER_AE_PRINT_SOURCE_MANUAL]
    )
    expect(flyerAeSourceBadgeLabel(withValues(FLYER_AE_PRINT_SOURCE_MANUAL, ' Sam '))).toBe(
      `${FLYER_AE_PRINT_SOURCE_LABELS[FLYER_AE_PRINT_SOURCE_MANUAL]}: Sam`
    )
  })

  it('has no badge when the version in use has no AE fields or no source', () => {
    expect(flyerAeSourceBadgeLabel({ ...base, aePlacements: [], aeSource: defaultFlyerAeSource() })).toBeNull()
    expect(flyerAeSourceBadgeLabel(base)).toBeNull()
  })
})
