import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'
import {
  FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE,
  FLYER_SHARE_FORBIDDEN_MESSAGE,
  FLYER_SHARE_MAX_CONTACTS,
  FLYER_SHARE_NO_CONTACTS_MESSAGE,
  FLYER_SHARE_SUCCESS_TOAST,
  FLYER_SHARE_TENANT_DISABLED_MESSAGE,
  FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE
} from '~~/shared/constants/flyerShareCopy'
import { isFlyerShareAllowedByApproval } from '~~/shared/utils/assertFlyerShareAllowed'

type ShareContactRow = { id: string; name: string; email: string }

/** Modal + send flow for Share flyer to contact. */
export function useShareFlyerToContacts() {
  const flyerApi = useFlyerApi()
  const marketingApi = useTenantMarketingApi()
  const toast = useAppToast()
  const { canShareFlyers } = useMarketingFlyersPermissions()
  const {
    allowTenantShareFlyers,
    allowTenantRequireAiFlyerApproval,
    loadDefaultCampaignSender,
    loaded: tenantFlagsLoaded
  } = useDefaultCampaignSender()
  void loadDefaultCampaignSender()

  const open = ref(false)
  const flyer = ref<FlyerGroupItem | null>(null)
  const contacts = ref<ShareContactRow[]>([])
  const selectedIds = ref<string[]>([])
  const searchQuery = ref('')
  const pendingLoad = ref(false)
  const pendingSend = ref(false)
  const loadError = ref('')

  const shareFeatureEnabled = computed(
    () => tenantFlagsLoaded.value && allowTenantShareFlyers.value === true
  )

  const approvalRequired = computed(
    () => tenantFlagsLoaded.value && allowTenantRequireAiFlyerApproval.value === true
  )

  function canShareFlyerRow(row: { approvalStatus?: string | null }): boolean {
    if (!shareFeatureEnabled.value || !canShareFlyers.value) return false
    return isFlyerShareAllowedByApproval({
      approvalRequired: approvalRequired.value,
      approvalStatus: row.approvalStatus
    })
  }

  const filteredContacts = computed(() => {
    const q = searchQuery.value.trim().toLowerCase()
    if (!q) return contacts.value
    return contacts.value.filter((c) => {
      const name = (c.name || '').toLowerCase()
      const email = (c.email || '').toLowerCase()
      return name.includes(q) || email.includes(q)
    })
  })

  const selectedCount = computed(() => selectedIds.value.length)

  function toggleContact(id: string) {
    const set = new Set(selectedIds.value)
    if (set.has(id)) set.delete(id)
    else {
      if (set.size >= FLYER_SHARE_MAX_CONTACTS) {
        toast.error(FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE)
        return
      }
      set.add(id)
    }
    selectedIds.value = [...set]
  }

  function isSelected(id: string): boolean {
    return selectedIds.value.includes(id)
  }

  async function loadContacts() {
    pendingLoad.value = true
    loadError.value = ''
    try {
      const res = await marketingApi.fetchRecipientListResource()
      const rows = Array.isArray(res.contacts) ? res.contacts : []
      contacts.value = rows
        .filter((c) => Boolean(String(c.email || '').trim()))
        .map((c) => ({
          id: String(c.id),
          name: String(c.name || '').trim(),
          email: String(c.email || '').trim()
        }))
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'data' in err
          ? String((err as { data?: { message?: string } }).data?.message || '')
          : ''
      loadError.value = msg || 'Could not load contacts.'
      contacts.value = []
    } finally {
      pendingLoad.value = false
    }
  }

  function openShare(row: FlyerGroupItem) {
    if (!canShareFlyerRow(row)) {
      const message = !shareFeatureEnabled.value
        ? FLYER_SHARE_TENANT_DISABLED_MESSAGE
        : !canShareFlyers.value
          ? FLYER_SHARE_FORBIDDEN_MESSAGE
          : FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE
      toast.error(message)
      return
    }
    flyer.value = row
    selectedIds.value = []
    searchQuery.value = ''
    open.value = true
    void loadContacts()
  }

  function closeShare() {
    if (pendingSend.value) return
    open.value = false
    flyer.value = null
    selectedIds.value = []
    searchQuery.value = ''
    loadError.value = ''
  }

  async function sendShare() {
    const target = flyer.value
    if (!target || pendingSend.value) return
    if (!selectedIds.value.length) {
      toast.error(FLYER_SHARE_NO_CONTACTS_MESSAGE)
      return
    }
    pendingSend.value = true
    try {
      const res = await flyerApi.shareFlyerToContacts(target.id, {
        contactIds: selectedIds.value
      })
      const suffix =
        res.failed > 0 ? ` (${res.sent} sent, ${res.failed} failed)` : ` to ${res.sent}`
      toast.success(`${FLYER_SHARE_SUCCESS_TOAST}${suffix}`)
      pendingSend.value = false
      closeShare()
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'data' in err
          ? String((err as { data?: { message?: string } }).data?.message || '')
          : ''
      toast.error(msg || 'Could not share flyer')
      pendingSend.value = false
    }
  }

  return {
    open,
    flyer,
    contacts,
    filteredContacts,
    selectedIds,
    selectedCount,
    searchQuery,
    pendingLoad,
    pendingSend,
    loadError,
    canShareFlyers,
    canShareFlyerRow,
    openShare,
    closeShare,
    toggleContact,
    isSelected,
    sendShare,
    loadContacts
  }
}
