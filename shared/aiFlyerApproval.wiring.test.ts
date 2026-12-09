import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')

describe('ai flyer approval wiring', () => {
  it('exposes require-AI-flyer-approval as a superadmin tenant permission', () => {
    const permissions = readFileSync(
      resolve(root, 'shared/tenantFeaturePermissions.ts'),
      'utf8'
    )
    expect(permissions).toContain("key: 'allowTenantRequireAiFlyerApproval'")
    expect(permissions).toContain("code: 'flyers:ai-approval'")
    expect(permissions).toContain("patchPath: 'allow-tenant-require-ai-flyer-approval'")

    const patch = readFileSync(
      resolve(
        root,
        'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-require-ai-flyer-approval.patch.ts'
      ),
      'utf8'
    )
    expect(patch).toContain('allowTenantRequireAiFlyerApproval')
    expect(patch).toContain('parseAllowTenantRequireAiFlyerApproval')
  })

  it('exposes flyer approvals APIs', () => {
    const approvals = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/approvals.get.ts'),
      'utf8'
    )
    const approve = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/[id]/approve.post.ts'),
      'utf8'
    )
    const reject = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/[id]/reject.post.ts'),
      'utf8'
    )
    expect(approvals).toContain('requireFlyerApprover')
    expect(approvals).toContain('AI_FLYER_APPROVAL_PENDING')
    expect(approve).toContain('flyerApprovalFieldsOnApprove')
    expect(reject).toContain('flyerApprovalFieldsOnReject')
    const notesOnly = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/[id]/approval-notes.post.ts'),
      'utf8'
    )
    expect(notesOnly).toContain('flyerApprovalFieldsOnNotesOnly')

  })

  it('sidebar Flyer approvals requires approval flag + approver', () => {
    const nav = readFileSync(resolve(root, 'app/constants/marketingSidebarNav.ts'), 'utf8')
    expect(nav).toContain("to: '/tenant/flyers/approvals'")
    expect(nav).toContain('requiresTenantRequireAiFlyerApproval: true')
    expect(nav).toContain('requiresFlyerApprover: true')

    const layout = readFileSync(resolve(root, 'app/layouts/default.vue'), 'utf8')
    expect(layout).toContain('requiresTenantRequireAiFlyerApproval')
    expect(layout).toContain('allowTenantRequireAiFlyerApproval')
    expect(layout).toContain('requiresFlyerApprover')
    expect(layout).toContain('canApproveFlyers')
    expect(layout).toContain('usePendingFlyerApprovalsCount')
  })

  it('approvals page opens view-only full preview', () => {
    const page = readFileSync(
      resolve(root, 'app/pages/tenant/flyers/approvals.vue'),
      'utf8'
    )
    expect(page).toContain('<TenantFlyerApprovalCard')
    expect(page).toContain('@full-view="openFullView(row)"')
    expect(page).toContain('<TenantFlyerApprovalCardSkeleton')
    const card = readFileSync(resolve(root, 'app/components/tenant/FlyerApprovalCard.vue'), 'utf8')
    expect(card).toContain('FLYER_APPROVAL_FULL_VIEW_LABEL')
    expect(card).toContain("emit('approve')")
    expect(card).toContain(':disabled="disabled || !notesDirty"')
    expect(page).toContain('TenantFlyerPreviewModal')
    expect(page).toContain('view-only')

    const preview = readFileSync(
      resolve(root, 'app/components/tenant/FlyerPreviewModal.vue'),
      'utf8'
    )
    expect(preview).toContain('viewOnly')
    expect(preview).toContain('isViewOnly')
  })

  it('approve/reject invalidate Marketing Flyers list cache', () => {
    const page = readFileSync(
      resolve(root, 'app/pages/tenant/flyers/approvals.vue'),
      'utf8'
    )
    expect(page).toContain('clearNuxtPayloadCache')
    expect(page).toContain('TENANT_FLYERS_CACHE_KEY')

    const library = readFileSync(
      resolve(root, 'app/pages/tenant/flyers/index.vue'),
      'utf8'
    )
    expect(library).toContain('loadAll({ force: true })')
    expect(library).toContain('onActivated')
  })

  it('marketing flyers access exposes canApproveFlyers', () => {
    const access = readFileSync(
      resolve(root, 'shared/utils/marketingFlyersAccess.ts'),
      'utf8'
    )
    expect(access).toContain('canApproveFlyers')
    expect(access).toContain('MARKETING_FLYERS_APPROVE_PERMISSION')
  })

  it('AI create/revise stamp approval when flag is on', () => {
    const create = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/ai-create.post.ts'),
      'utf8'
    )
    const revise = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/[id]/ai-revise.post.ts'),
      'utf8'
    )
    expect(create).toContain('flyerApprovalFieldsOnAiMutation')
    expect(revise).toContain('flyerApprovalFieldsOnAiMutation')
  })

  it('gates print when not approved', () => {
    const page = readFileSync(
      resolve(root, 'app/composables/useMarketingFlyersPage.ts'),
      'utf8'
    )
    expect(page).toContain('isAiFlyerPrintableStatus')
    expect(page).toContain('FLYER_PRINT_BLOCKED_NOT_APPROVED_MESSAGE')
  })
})