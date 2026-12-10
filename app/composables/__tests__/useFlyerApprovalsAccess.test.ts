import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { computed, ref } from 'vue'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('computed', computed)

const tenantFlagsLoaded = ref(false)
const allowTenantMarketingFlyers = ref(false)
const allowTenantRequireAiFlyerApproval = ref(false)
const meStatus = ref('idle')
const canApproveFlyers = ref(false)

const tenantFlags = {
  allowTenantMarketingFlyers,
  allowTenantRequireAiFlyerApproval,
  loaded: tenantFlagsLoaded
}

vi.stubGlobal('useMarketingMe', () => ({ status: meStatus }))
vi.stubGlobal('useMarketingFlyersPermissions', () => ({ canApproveFlyers }))

let useFlyerApprovalsAccess: typeof import('../useFlyerApprovalsAccess').useFlyerApprovalsAccess

beforeAll(async () => {
  ;({ useFlyerApprovalsAccess } = await import('../useFlyerApprovalsAccess'))
})

beforeEach(() => {
  tenantFlagsLoaded.value = false
  allowTenantMarketingFlyers.value = true
  allowTenantRequireAiFlyerApproval.value = true
  meStatus.value = 'idle'
  canApproveFlyers.value = true
})

describe('useFlyerApprovalsAccess', () => {
  it('stays unresolved until both tenant flags and /me have loaded', () => {
    const { accessResolved, canAccess } = useFlyerApprovalsAccess(tenantFlags)
    expect(accessResolved.value).toBe(false)

    tenantFlagsLoaded.value = true
    meStatus.value = 'pending'
    expect(accessResolved.value).toBe(false)
    expect(canAccess.value).toBe(false)

    meStatus.value = 'success'
    expect(accessResolved.value).toBe(true)
    expect(canAccess.value).toBe(true)
  })

  it('resolves to no access when /me fails or the user cannot approve', () => {
    const { accessResolved, canAccess } = useFlyerApprovalsAccess(tenantFlags)
    tenantFlagsLoaded.value = true
    meStatus.value = 'error'
    canApproveFlyers.value = false
    expect(accessResolved.value).toBe(true)
    expect(canAccess.value).toBe(false)
  })

  it('denies access when AI flyer approval is off for the tenant', () => {
    const { canAccess } = useFlyerApprovalsAccess(tenantFlags)
    tenantFlagsLoaded.value = true
    meStatus.value = 'success'
    allowTenantRequireAiFlyerApproval.value = false
    expect(canAccess.value).toBe(false)
  })
})

describe('Flyer approvals page waits for access before showing empty / no-access', () => {
  const page = readFileSync(resolve(__dirname, '../../pages/tenant/flyers/approvals.vue'), 'utf8')

  it('passes the same sender instance it loads (otherwise skeleton never clears)', () => {
    expect(page).toContain('const tenantSender = useDefaultCampaignSender()')
    expect(page).toContain('= tenantSender')
    expect(page).toContain('useFlyerApprovalsAccess(tenantSender)')
    expect(page).toContain('void loadDefaultCampaignSender()')
  })

  it('does not load or clear the list while access is unresolved', () => {
    expect(page).toMatch(/async function loadApprovals\(\) \{\s*if \(!accessResolved\.value\) return/)
    expect(page).toContain('const pending = ref(true)')
  })

  it('shows the no-access notice only after access resolved', () => {
    expect(page).toContain('v-if="accessResolved && !canAccess"')
  })
})
