import type { StatusRuleKind } from '~~/shared/campaignStatusRules'

export type StatusRuleRow = {
  id: string
  name: string
  kind: StatusRuleKind
  enabled: boolean
  statuses: string[]
  campaignId: string
  campaignScope: 'all' | 'selected'
  campaignIds: string[]
  includeExisting: boolean
  enabledAt: string | null
  lastRunAt: string | null
  lastError: string
  /** Everyone this rule has added / taken out so far. */
  totalEnrolled: number
  totalRemoved: number
  campaignName: string
  campaignStatus: string
  /** People currently listed on the campaign this rule feeds. */
  enrolledCount: number
}

export type StatusRuleStatusOption = {
  value: string
  label: string
  kind: 'category' | 'status'
  count: number
  category?: string | null
}

export type StatusRulesPayload = {
  feature: { lendingQbStatusOn: boolean; active: boolean }
  rules: StatusRuleRow[]
  campaigns: Array<{ id: string; name: string; status: string }>
  statuses: StatusRuleStatusOption[]
}

export type StatusRuleBody = {
  name: string
  kind: StatusRuleKind
  statuses: string[]
  enabled: boolean
  campaignId?: string
  campaignScope?: 'all' | 'selected'
  campaignIds?: string[]
  includeExisting?: boolean
}

/** Save result. `warning` is set when the rule was saved but its first run hit a problem. */
export type StatusRuleSaveResponse = { ok: boolean; rule: StatusRuleRow; warning?: string }

/** Status Automation HTTP client. */
export function useStatusRulesApi() {
  const { tenantFetchInit } = useTenantMarketingApi()
  const base = '/api/v1/tenant/status-rules'
  return {
    load: () => $fetch<StatusRulesPayload>(base, tenantFetchInit()),
    create: (body: StatusRuleBody) =>
      $fetch<StatusRuleSaveResponse>(base, tenantFetchInit({ method: 'POST', body })),
    update: (id: string, body: StatusRuleBody | { enabled: boolean }) =>
      $fetch<StatusRuleSaveResponse>(
        `${base}/${id}`,
        tenantFetchInit({ method: 'PATCH', body })
      ),
    remove: (id: string) =>
      $fetch<{ ok: boolean }>(`${base}/${id}`, tenantFetchInit({ method: 'DELETE' }))
  }
}
