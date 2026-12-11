import { ASYNC_DATA_SETTLED_STATUSES } from '~/constants/asyncDataStatus'

export type FlyerApprovalsTenantFlags = Pick<
  ReturnType<typeof useDefaultCampaignSender>,
  'allowTenantMarketingFlyers' | 'allowTenantRequireAiFlyerApproval' | 'loaded'
>

/**
 * Who may open Flyer approvals. `accessResolved` stays false until both the tenant flags and
 * `/me` (approver permission) have loaded, so the page never decides "empty" or "no access" early.
 *
 * `tenantFlags` should be the caller's `useDefaultCampaignSender()` (shared `useState` cache).
 * Prefer passing the same object that awaits `loadDefaultCampaignSender()` so access waits on that load.
 */
export function useFlyerApprovalsAccess(tenantFlags: FlyerApprovalsTenantFlags) {
  const {
    allowTenantMarketingFlyers,
    allowTenantRequireAiFlyerApproval,
    loaded: tenantFlagsLoaded
  } = tenantFlags
  const { status: meStatus } = useMarketingMe()
  const { canApproveFlyers } = useMarketingFlyersPermissions()

  const accessResolved = computed(
    () => tenantFlagsLoaded.value && ASYNC_DATA_SETTLED_STATUSES.has(meStatus.value)
  )

  const canAccess = computed(
    () =>
      accessResolved.value &&
      allowTenantMarketingFlyers.value === true &&
      allowTenantRequireAiFlyerApproval.value === true &&
      canApproveFlyers.value === true
  )

  return { accessResolved, canAccess }
}
