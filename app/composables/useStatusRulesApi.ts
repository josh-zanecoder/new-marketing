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
  campaignName: string
  campaignStatus: string
  queue: { pending: number; sent: number; removed: number; failed: number }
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

/** Status Automation HTTP client. */
export function useStatusRulesApi() {
  const { tenantFetchInit } = useTenantMarketingApi()
  const base = '/api/v1/tenant/status-rules'
  return {
    load: () => $fetch<StatusRulesPayload>(base, tenantFetchInit()),
    create: (body: StatusRuleBody) =>
      $fetch<{ ok: boolean; rule: StatusRuleRow }>(base, tenantFetchInit({ method: 'POST', body })),
    update: (id: string, body: StatusRuleBody | { enabled: boolean }) =>
      $fetch<{ ok: boolean; rule: StatusRuleRow }>(
        `${base}/${id}`,
        tenantFetchInit({ method: 'PATCH', body })
      ),
    remove: (id: string) =>
      $fetch<{ ok: boolean }>(`${base}/${id}`, tenantFetchInit({ method: 'DELETE' })),
    syncNow: () =>
      $fetch<{ ok: boolean; enrolled: number; reopened: number; removed: number }>(
        `${base}/sync`,
        tenantFetchInit({ method: 'POST', timeout: 120000 })
      )
  }
}
