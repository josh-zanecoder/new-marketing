import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('status-based campaign rules wiring', () => {
  it('every tenant API is behind the tenant permission', () => {
    for (const file of [
      'index.get.ts',
      'index.post.ts',
      '[id].patch.ts',
      '[id].delete.ts',
      'sync.post.ts'
    ]) {
      expect(read(`server/api/v1/tenant/status-rules/${file}`)).toContain('requireTenantStatusCampaignRules')
    }
  })

  it('the engine only runs while the feature is on (and not for other tenants)', () => {
    const svc = read('server/services/campaignStatusRules.service.ts')
    expect(svc).toContain('isStatusCampaignRulesActiveForConnection')
    const excl = read('server/utils/campaignStatusRules/statusRuleExclusion.ts')
    expect(excl).toContain('isStatusCampaignRulesActiveForConnection')
  })

  it('inbound contact events and bulk sync trigger the rules', () => {
    const inbound = read('server/kafka/handlers/inboundContacts.ts')
    expect(inbound).toContain('scheduleStatusRulesForContacts')
    expect(inbound).toContain('reconcileStatusRulesForConnection')
  })

  it('send checks the current status when the queue is built and before each batch', () => {
    const send = read('server/services/send-campaign.service.ts')
    expect(send.match(/findStatusExcludedEmails/g)?.length).toBeGreaterThanOrEqual(3)
    // A rule never owns the send: the owner can always send the campaign by hand.
    expect(send).not.toContain('isCampaignFedByStatusEnrollRule')
    expect(send).toContain('CAMPAIGN_RECIPIENT_STATUS_ABORTED')
  })

  it('the engine only adds and removes recipients and never starts a send', () => {
    const svc = read('server/services/campaignStatusRules.service.ts')
    expect(svc).not.toMatch(/emailQueue|enqueueCampaignBatch|beginCampaignSend/)
    expect(svc).toContain('ManualRecipient')
    expect(svc).not.toMatch(/status:\s*'Sending'/)
  })

  it('rules can be paused, started and deleted, and a paused rule is never loaded by the engine', () => {
    expect(read('server/utils/campaignStatusRules/statusRuleLoader.ts')).toMatch(/find\(\{ enabled: true \}\)/)
    const page = read('app/pages/tenant/status-rules/index.vue')
    expect(page).toContain("'Pause rule' : 'Start rule'")
    expect(page).toContain('Delete rule')
    expect(read('server/api/v1/tenant/status-rules/[id].delete.ts')).not.toMatch(/ManualRecipient|CampaignRecipient/)
    expect(read('server/api/v1/tenant/status-rules/[id].patch.ts')).toContain('reconcileStatusRulesForConnection')
  })

  it('every status-rules API endpoint and the page require the Status Automation permission', () => {
    for (const f of ['index.get', 'index.post', '[id].patch', '[id].delete', 'sync.post']) {
      expect(read(`server/api/v1/tenant/status-rules/${f}.ts`)).toContain('requireTenantStatusCampaignRules')
    }
    expect(read('app/pages/tenant/status-rules/index.vue')).toContain('allowTenantStatusCampaignRules.value === true')
    // /me only reports the flag when the tenant toggle AND the Marketing/OM role gate pass.
    const me = read('server/tenant/tenant-me.ts')
    expect(me).toMatch(/allowTenantStatusCampaignRules:\s*parseAllowTenantStatusCampaignRules[\s\S]*canRoleUseStatusCampaignRules/)
  })

  it('saving a campaign without recipients is only allowed through the permission flag', () => {
    for (const f of ['app/pages/tenant/campaigns/add.vue', 'app/pages/tenant/campaigns/edit/[id].vue']) {
      const src = read(f)
      expect(src).toContain('allowTenantStatusCampaignRules')
      expect(src).toMatch(/statusAutomationEnabled:\s*allowTenantStatusCampaignRules\.value/)
    }
  })

  it('the engine writes recipients only behind the permission check', () => {
    const svc = read('server/services/campaignStatusRules.service.ts')
    expect(svc.match(/isStatusCampaignRulesActiveForConnection\(conn\)/g)?.length).toBeGreaterThanOrEqual(4)
  })

  it('a campaign fed by a rule cannot be deleted', () => {
    expect(read('server/api/v1/tenant/campaigns/[id].delete.ts')).toContain('CampaignStatusRule')
  })

  it('a periodic reconcile plugin exists', () => {
    expect(read('server/plugins/status-campaign-rules-reconcile.ts')).toContain('reconcileStatusRulesForConnection')
  })

  it('the page is gated by the tenant permission and redirects when off', () => {
    const page = read('app/pages/tenant/status-rules/index.vue')
    expect(page).toContain('allowTenantStatusCampaignRules')
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('v-if="canUse"')
  })

  it('ticking a group shows its specific statuses as checked, and each one can still be unticked', () => {
    const page = read('app/pages/tenant/status-rules/index.vue')
    expect(page).toContain('v-if="canUse"')
    // group checkbox drops the group's separately-picked statuses
    expect(page).toContain('@change="toggleGroup(opt)"')
    // specific statuses read as checked while their group is ticked, and stay editable
    expect(page).toContain(':checked="isStatusChecked(opt)"')
    expect(page).toContain('@change="toggleStatusOption(opt)"')
    expect(page).not.toContain(':disabled="isCoveredByGroup(opt)"')
  })
})
