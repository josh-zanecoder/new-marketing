function sameSet(a: readonly string[] | undefined, b: readonly string[]): boolean {
  const x = [...new Set(a ?? [])].sort()
  const y = [...new Set(b)].sort()
  return x.length === y.length && x.every((v, i) => v === y[i])
}

type StoredRuleMatch = {
  enabled?: boolean
  statuses?: string[]
  campaignId?: string
  includeExisting?: boolean
}

type EditedRuleMatch = {
  enabled: boolean
  kind: 'enroll' | 'exclude'
  statuses: string[]
  campaignId: string
  includeExisting: boolean
}

/**
 * What an edit changes about a rule, so the handler only does the work that is needed:
 * - `campaignChanged`: an enroll rule now feeds a different campaign (it must be re-checked).
 * - `restartClock`: the rule is being switched on, or what it matches changed, so only statuses
 *   entered from now on count. A rename or an owner-scope tweak keeps the rule's history.
 */
export function describeStatusRuleEdit(
  existing: StoredRuleMatch,
  input: EditedRuleMatch
): { campaignChanged: boolean; switchedOn: boolean; restartClock: boolean } {
  const wasEnabled = existing.enabled === true
  const campaignChanged =
    input.kind === 'enroll' && input.campaignId !== String(existing.campaignId ?? '')
  const matchChanged =
    !sameSet(existing.statuses, input.statuses) ||
    campaignChanged ||
    input.includeExisting !== (existing.includeExisting === true)
  const switchedOn = input.enabled && !wasEnabled
  return { campaignChanged, switchedOn, restartClock: input.enabled && (switchedOn || matchChanged) }
}
