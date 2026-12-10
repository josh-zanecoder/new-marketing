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

  it('shares to recipient lists as well as contacts', () => {
    const share = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/[id]/share.post.ts'),
      'utf8'
    )
    expect(share).toContain('recipientListIds')
    const service = readFileSync(
      resolve(root, 'server/services/shareFlyerEmail.service.ts'),
      'utf8'
    )
    expect(service).toContain('resolveFlyerShareRecipientEmails')

    const composable = readFileSync(
      resolve(root, 'app/composables/useShareFlyerToContacts.ts'),
      'utf8'
    )
    expect(composable).toContain('useShareFlyerRecipientLists')
    expect(composable).toContain('recipientListIds: recipientLists.selectedListIds.value')

    const modal = readFileSync(resolve(root, 'app/components/tenant/ShareFlyerModal.vue'), 'utf8')
    expect(modal).toContain('<TenantShareFlyerRecipientModeTabs')
    expect(modal).toContain('<TenantShareFlyerRecipientListRows')
    expect(modal).toContain('<Transition :name="FLYER_SHARE_MODAL_TRANSITION">')
    expect(modal).toContain('ai-flyer-create-modal__panel')
    expect(modal).toContain('max-w-3xl')
    expect(modal).toContain('<TenantShareFlyerRecipientRowsSkeleton')
    expect(modal).not.toContain('Loading contacts…')

    const rows = readFileSync(
      resolve(root, 'app/components/tenant/ShareFlyerRecipientListRows.vue'),
      'utf8'
    )
    expect(rows).toContain('useShareFlyerListMembers()')
    expect(rows).toContain('<TenantShareFlyerListMembers')
    const membersPanel = readFileSync(
      resolve(root, 'app/components/tenant/ShareFlyerListMembers.vue'),
      'utf8'
    )
    expect(membersPanel).toContain('<TenantShareFlyerListMembersSkeleton')

    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('@toggle-list="toggleShareList"')
    expect(page).toContain('@update:mode="setShareMode"')
  })

  it('shows a sending loader and a success / partial / error result modal (no toasts)', () => {
    const composable = readFileSync(
      resolve(root, 'app/composables/useShareFlyerToContacts.ts'),
      'utf8'
    )
    expect(composable).toContain('shareResult.value = flyerShareSentResult(res)')
    expect(composable).toContain('shareResult.value = flyerShareErrorResult(err)')
    expect(composable).not.toContain('toast.success')

    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('<TenantFlyerShareSendingLoader')
    expect(page).toContain(':open="sharePendingSend"')
    expect(page).toContain('<TenantFlyerShareResultModal')
    expect(page).toContain('@retry="retryShare"')

    const members = readFileSync(
      resolve(root, 'app/components/tenant/ShareFlyerListMembers.vue'),
      'utf8'
    )
    expect(members).toContain('recipientInitials(')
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
