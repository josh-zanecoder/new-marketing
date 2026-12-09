/**
 * Shared pending flyer-approval count for the marketing sidebar badge.
 * Gated by require-AI-flyer-approval flag + approver access.
 */
export function usePendingFlyerApprovalsCount() {
  const flyerApi = useFlyerApi()
  const {
    allowTenantRequireAiFlyerApproval,
    loadDefaultCampaignSender,
    loaded: approvalFlagLoaded
  } = useDefaultCampaignSender()
  const { canApproveFlyers } = useMarketingFlyersPermissions()

  const pendingCount = useState('marketing-pending-flyer-approvals-count', () => 0)
  const loading = useState('marketing-pending-flyer-approvals-loading', () => false)
  const lastFetchedAt = useState<number | null>(
    'marketing-pending-flyer-approvals-fetched-at',
    () => null
  )

  const canFetch = computed(
    () =>
      approvalFlagLoaded.value &&
      allowTenantRequireAiFlyerApproval.value === true &&
      canApproveFlyers.value === true
  )

  const showBadge = computed(() => canFetch.value && pendingCount.value > 0)

  const badgeLabel = computed(() => {
    const n = pendingCount.value
    if (n <= 0) return ''
    return n > 99 ? '99+' : String(n)
  })

  function setCount(n: number) {
    pendingCount.value = Math.max(0, Math.floor(n))
  }

  function syncFromFlyersLength(length: number) {
    setCount(length)
    lastFetchedAt.value = Date.now()
  }

  async function refreshPendingCount(options?: { force?: boolean }) {
    if (!approvalFlagLoaded.value) {
      await loadDefaultCampaignSender()
    }
    if (!canFetch.value) {
      setCount(0)
      lastFetchedAt.value = Date.now()
      return 0
    }

    const force = options?.force === true
    const staleMs = 30_000
    if (
      !force &&
      lastFetchedAt.value != null &&
      Date.now() - lastFetchedAt.value < staleMs &&
      !loading.value
    ) {
      return pendingCount.value
    }

    loading.value = true
    try {
      const res = await flyerApi.fetchPendingFlyerApprovals()
      const list = Array.isArray(res.flyers) ? res.flyers : []
      setCount(list.length)
      lastFetchedAt.value = Date.now()
      return pendingCount.value
    } catch {
      return pendingCount.value
    } finally {
      loading.value = false
    }
  }

  return {
    pendingCount,
    loading,
    canFetch,
    showBadge,
    badgeLabel,
    setCount,
    syncFromFlyersLength,
    refreshPendingCount
  }
}