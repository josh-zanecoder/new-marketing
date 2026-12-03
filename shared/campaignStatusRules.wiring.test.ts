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
      '[id].delete.ts'
    ]) {
      expect(read(`server/api/v1/tenant/status-rules/${file}`)).toContain('requireTenantStatusCampaignRules')
    }
  })

  it('creating, editing and turning on a rule refuses a contradicting enroll/remove pair', () => {
    expect(read('server/api/v1/tenant/status-rules/index.post.ts')).toContain('assertNoStatusRuleConflict')
    const patch = read('server/api/v1/tenant/status-rules/[id].patch.ts')
    expect(patch.match(/assertNoStatusRuleConflict\(/g)?.length).toBe(2)
    expect(read('server/utils/campaignStatusRules/statusRuleApi.ts')).toContain('findStatusRuleConflict')
    const page = read('app/pages/tenant/status-rules/index.vue')
    // The modal checks live and blocks Save, before anything reaches the server.
    expect(page).toContain('findStatusRuleConflict')
    expect(page).toContain('status-rule-conflict')
    expect(page).toContain('missing.length > 0 || !!formConflict')
  })

  it('deleting a rule asks in the app modal, not the browser confirm box', () => {
    const page = read('app/pages/tenant/status-rules/index.vue')
    expect(page).not.toContain('window.confirm')
    expect(page).toContain('<ClientConfirmationModal')
    expect(page).toContain('@click="askRemove(row)"')
    expect(page).toContain('@confirm="confirmRemove"')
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
    expect(read('server/api/v1/tenant/status-rules/[id].patch.ts')).toContain('runRuleAfterSave')
    expect(read('server/api/v1/tenant/status-rules/index.post.ts')).toContain('runRuleAfterSave')
    expect(read('server/utils/campaignStatusRules/statusRuleApi.ts')).toContain('reconcileStatusRulesForConnection')
  })

  it('every status-rules API endpoint and the page require the Status Automation permission', () => {
    for (const f of ['index.get', 'index.post', '[id].patch', '[id].delete']) {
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

  it('a campaign fed by a rule cannot be deleted, even while the rule is paused', () => {
    const del = read('server/api/v1/tenant/campaigns/[id].delete.ts')
    expect(del).toContain('CampaignStatusRule')
    expect(del).toMatch(/kind: 'enroll', campaignId: String\(id\)/)
    expect(del).not.toMatch(/enabled: true,\s*campaignId/)
    // Auto Remove rules lose the deleted campaign, and the opt-outs go with it.
    expect(del).toContain('$pull: { campaignIds: String(id) }')
    expect(del).toContain('CampaignStatusRuleOptOut')
  })

  it('saving a campaign applies recipient differences and sends back when the list was loaded', () => {
    const put = read('server/api/v1/tenant/campaigns/[id].put.ts')
    expect(put).toContain('syncCampaignManualRecipients')
    expect(put).toContain('recipientsLoadedAt')
    expect(read('server/api/v1/tenant/campaigns/[id].get.ts')).toContain('recipientsLoadedAt')
    expect(read('app/pages/tenant/campaigns/edit/[id].vue')).toContain('recipientsLoadedAt')
  })

  it('create and edit tell the owner when the first run failed', () => {
    expect(read('app/pages/tenant/status-rules/index.vue')).toContain('res.warning')
    expect(read('server/plugins/status-campaign-rules-reconcile.ts')).toContain('acquireRunLock')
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

describe('status automation page: skeleton loaders (no loading words)', () => {
  const page = read('app/pages/tenant/status-rules/index.vue')

  it('shows a skeleton of the page, not "Loading…", while the rules load', () => {
    expect(page).not.toContain('Loading…')
    expect(page).toContain('<TenantStatusRulesSkeleton v-if="pending && !data" />')
  })

  it('shows the page outline while the permission is still being checked', () => {
    expect(page).toContain('v-else-if="!flagLoaded"')
  })

  it('the Save button shows a skeleton bar while saving, not "Saving…"', () => {
    expect(page).not.toContain('Saving…')
    expect(page).toContain('animate-pulse')
  })

  it('the skeleton has the same blocks as the page and is hidden from screen readers', () => {
    const skeleton = read('app/components/tenant/StatusRulesSkeleton.vue')
    expect(skeleton).toContain('aria-hidden="true"')
    expect(skeleton).toContain('animate-pulse')
    expect(skeleton).toContain("key: 'enroll'")
    expect(skeleton).toContain("key: 'exclude'")
  })
})
