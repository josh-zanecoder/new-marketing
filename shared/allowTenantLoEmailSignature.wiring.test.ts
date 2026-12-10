import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseAllowTenantLoEmailSignature } from './allowTenantLoEmailSignature'
import {
  emptyTenantFeaturePermissionState,
  TENANT_FEATURE_PERMISSIONS,
  tenantFeaturePermissionStateFrom
} from './tenantFeaturePermissions'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('LO email signature: permission wiring (default OFF)', () => {
  it('missing registry value stays OFF; only explicit true turns it on', () => {
    expect(parseAllowTenantLoEmailSignature(undefined)).toBe(false)
    expect(parseAllowTenantLoEmailSignature(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantLoEmailSignature).toBe(false)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantLoEmailSignature).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantLoEmailSignature: true })
        .allowTenantLoEmailSignature
    ).toBe(true)
  })

  it('catalog exposes patchPath allow-tenant-lo-email-signature', () => {
    const entry = TENANT_FEATURE_PERMISSIONS.find(
      (p) => p.key === 'allowTenantLoEmailSignature'
    )
    expect(entry?.patchPath).toBe('allow-tenant-lo-email-signature')
    expect(entry?.code).toBe('campaigns:lo-email-signature')
    expect(entry?.group).toBe('campaigns')
  })

  it('admin can PATCH allow-tenant-lo-email-signature', () => {
    const src = read(
      'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-lo-email-signature.patch.ts'
    )
    expect(src).toContain('$set: { allowTenantLoEmailSignature }')
    expect(src).toContain('allowTenantLoEmailSignature is required (boolean)')
    expect(src).toContain('parseAllowTenantLoEmailSignature')
  })

  it('the permission reaches /me and the tenant flags composable', () => {
    expect(read('server/tenant/tenant-me.ts')).toContain('allowTenantLoEmailSignature')
    expect(read('app/composables/useDefaultCampaignSender.ts')).toContain(
      'allowTenantLoEmailSignature'
    )
  })

  it('campaign send and test send append the LO signature when the flag is on', () => {
    const send = read('server/services/send-campaign.service.ts')
    expect(send).toContain('parseAllowTenantLoEmailSignature')
    expect(send).toContain('appendLoEmailSignature')
    expect(send).toContain('buildLoEmailSignatureProfile')
    const testSend = read('server/services/send-test-email.service.ts')
    expect(testSend).toContain('allowTenantLoEmailSignature')
    expect(testSend).toContain('appendLoEmailSignature')
  })
})
