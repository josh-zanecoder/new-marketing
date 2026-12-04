import { describe, expect, it } from 'vitest'
import {
  MARKETING_FLYERS_EDIT_PERMISSION,
  MARKETING_FLYERS_READ_PERMISSION,
} from '../../constants/marketingFlyersPermissions'
import { resolveFlyerPrintPermission } from '../resolveFlyerPrintPermission'

describe('resolveFlyerPrintPermission', () => {
  it('needs read for the version in use', () => {
    expect(resolveFlyerPrintPermission(undefined)).toBe(MARKETING_FLYERS_READ_PERMISSION)
  })

  it('needs edit for any explicit revision, including the Original', () => {
    expect(resolveFlyerPrintPermission(0)).toBe(MARKETING_FLYERS_EDIT_PERMISSION)
    expect(resolveFlyerPrintPermission(3)).toBe(MARKETING_FLYERS_EDIT_PERMISSION)
  })
})
