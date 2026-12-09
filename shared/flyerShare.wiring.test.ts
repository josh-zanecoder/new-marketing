import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')

describe('flyer share with contacts wiring', () => {
  it('exposes share flyers as a superadmin tenant permission', () => {
    const permissions = readFileSync(
      resolve(root, 'shared/tenantFeaturePermissions.ts'),
      'utf8'
    )
    expect(permissions).toContain("key: 'allowTenantShareFlyers'")
    expect(permissions).toContain("code: 'flyers:share-contacts'")
    expect(permissions).toContain("patchPath: 'allow-tenant-share-flyers'")

    const patch = readFileSync(
      resolve(
        root,
        'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-share-flyers.patch.ts'
      ),
      'utf8'
    )
    expect(patch).toContain('allowTenantShareFlyers')
    expect(patch).toContain('parseAllowTenantShareFlyers')
  })

  it('gates share API on tenant flag + CRM share permission', () => {
    const share = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/[id]/share.post.ts'),
      'utf8'
    )
    expect(share).toContain('requireTenantMarketingFlyers')
    expect(share).toContain('requireTenantShareFlyers')
    expect(share).toContain('MARKETING_FLYERS_SHARE_PERMISSION')
  })

  it('uses the flyer name as the email subject with no "Flyer:" prefix', () => {
    const service = readFileSync(
      resolve(root, 'server/services/shareFlyerEmail.service.ts'),
      'utf8'
    )
    expect(service).toContain('subjectRaw || flyerName')
    expect(service).not.toContain('Flyer:')
    expect(service).not.toContain('FLYER_SHARE_SUBJECT_PREFIX')
  })

  it('FE share composable requires tenant share flag', () => {
    const composable = readFileSync(
      resolve(root, 'app/composables/useShareFlyerToContacts.ts'),
      'utf8'
    )
    expect(composable).toContain('allowTenantShareFlyers')
    expect(composable).toContain('shareFeatureEnabled')
    expect(composable).toContain('FLYER_SHARE_TENANT_DISABLED_MESSAGE')
  })
})
