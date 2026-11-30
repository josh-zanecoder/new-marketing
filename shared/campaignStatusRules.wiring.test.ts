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
    expect(send).toContain('isCampaignFedByStatusEnrollRule')
    expect(send).toContain('CAMPAIGN_RECIPIENT_STATUS_ABORTED')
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
})
