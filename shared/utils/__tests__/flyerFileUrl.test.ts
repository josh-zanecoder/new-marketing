import { describe, expect, it } from 'vitest'
import {
  buildAdminFlyerFileUrl,
  buildFlyerFileUrl,
  buildFlyerPrintFileUrl
} from '../flyerFileUrl'

describe('buildFlyerFileUrl', () => {
  it('builds an encoded same-origin file path', () => {
    expect(buildFlyerFileUrl('abc123')).toBe('/api/v1/tenant/flyers/abc123/file')
  })

  it('returns empty for blank ids', () => {
    expect(buildFlyerFileUrl('')).toBe('')
    expect(buildFlyerFileUrl('   ')).toBe('')
  })
})

describe('buildFlyerPrintFileUrl', () => {
  it('builds the stamped print path', () => {
    expect(buildFlyerPrintFileUrl('abc123')).toBe('/api/v1/tenant/flyers/abc123/print')
  })

  it('adds the version (including 0 = Original) when given', () => {
    expect(buildFlyerPrintFileUrl('abc123', 3)).toBe('/api/v1/tenant/flyers/abc123/print?revision=3')
    expect(buildFlyerPrintFileUrl('abc123', 0)).toBe('/api/v1/tenant/flyers/abc123/print?revision=0')
  })

  it('returns empty for blank ids', () => {
    expect(buildFlyerPrintFileUrl('  ')).toBe('')
  })
})

describe('buildAdminFlyerFileUrl', () => {
  it('builds an encoded admin file path', () => {
    expect(buildAdminFlyerFileUrl('tenant-1', 'flyer-1')).toBe(
      '/api/v1/admin/tenants/tenant-1/flyers/flyer-1/file'
    )
  })

  it('returns empty when tenant or flyer id is blank', () => {
    expect(buildAdminFlyerFileUrl('', 'flyer-1')).toBe('')
    expect(buildAdminFlyerFileUrl('tenant-1', '')).toBe('')
  })
})
