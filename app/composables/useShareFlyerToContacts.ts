import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'
import {
  FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE,
  FLYER_SHARE_FORBIDDEN_MESSAGE,
  FLYER_SHARE_MAX_CONTACTS,
  FLYER_SHARE_NO_CONTACTS_MESSAGE,
  FLYER_SHARE_TENANT_DISABLED_MESSAGE,
  FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE
} from '~~/shared/constants/flyerShareCopy'
import {
  FLYER_SHARE_RECIPIENT_MODE_CONTACTS,
  type FlyerShareRecipientMode
} from '~~/shared/constants/flyerShareRecipientMode'
import { isFlyerShareAllowedByApproval } from '~~/shared/utils/assertFlyerShareAllowed'
import {
  flyerShareErrorResult,
  flyerShareSentResult,
  type FlyerShareResult
} from '~~/shared/utils/flyerShareResult'

type ShareContactRow = { id: string; name: string; email: string }

/** Modal + send flow for Share flyer to contacts and / or recipient lists. */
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
  const messageBody = ref('')
  const messageModalOpen = ref(false)
  const mode = ref<FlyerShareRecipientMode>(FLYER_SHARE_RECIPIENT_MODE_CONTACTS)
  const recipientLists = useShareFlyerRecipientLists(searchQuery)
  const pendingLoad = ref(false)
  const pendingSend = ref(false)
  const loadError = ref('')
  const shareResult = ref<FlyerShareResult | null>(null)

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
  const hasSelection = computed(
    () => selectedCount.value > 0 || recipientLists.selectedListCount.value > 0
  )

  function setMode(next: FlyerShareRecipientMode) {
    mode.value = next
    searchQuery.value = ''
  }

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
      recipientLists.setLists(res.lists)
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'data' in err
          ? String((err as { data?: { message?: string } }).data?.message || '')
          : ''
      loadError.value = msg || 'Could not load contacts.'
      contacts.value = []
      recipientLists.setLists([])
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
    messageBody.value = ''
    messageModalOpen.value = false
    recipientLists.resetListSelection()
    setMode(FLYER_SHARE_RECIPIENT_MODE_CONTACTS)
    open.value = true
    void loadContacts()
  }

  function closeShare() {
    if (pendingSend.value) return
    open.value = false
    messageModalOpen.value = false
    flyer.value = null
    selectedIds.value = []
    recipientLists.resetListSelection()
    searchQuery.value = ''
    messageBody.value = ''
    loadError.value = ''
  }

  async function sendShare() {
    const target = flyer.value
    if (!target || pendingSend.value) return
    if (!hasSelection.value) {
      toast.error(FLYER_SHARE_NO_CONTACTS_MESSAGE)
      return
    }
    messageModalOpen.value = false
    pendingSend.value = true
    try {
      const res = await flyerApi.shareFlyerToContacts(target.id, {
        contactIds: selectedIds.value,
        recipientListIds: recipientLists.selectedListIds.value,
        messageHtml: messageBody.value
      })
      pendingSend.value = false
      closeShare()
      shareResult.value = flyerShareSentResult(res)
    } catch (err: unknown) {
      console.error('[flyerShare] send failed', {
        flyerId: target.id,
        error: err instanceof Error ? err.message : String(err)
      })
      pendingSend.value = false
      shareResult.value = flyerShareErrorResult(err)
    }
  }

  function openMessageComposer() {
    if (!hasSelection.value) {
      toast.error(FLYER_SHARE_NO_CONTACTS_MESSAGE)
      return
    }
    messageModalOpen.value = true
  }

  function closeMessageComposer() {
    if (!pendingSend.value) messageModalOpen.value = false
  }

  function sendShareWithoutMessage() {
    messageBody.value = ''
    void sendShare()
  }

  function dismissShareResult() {
    shareResult.value = null
  }

  /** Error modal "Try again": the Share modal (and selection) is still open underneath. */
  function retryShare() {
    dismissShareResult()
    void sendShare()
  }

  return {
    open,
    flyer,
    contacts,
    filteredContacts,
    selectedIds,
    selectedCount,
    hasSelection,
    searchQuery,
    messageBody,
    messageModalOpen,
    mode,
    setMode,
    filteredLists: recipientLists.filteredLists,
    selectedListCount: recipientLists.selectedListCount,
    toggleList: recipientLists.toggleList,
    isListSelected: recipientLists.isListSelected,
    pendingLoad,
    pendingSend,
    loadError,
    shareResult,
    dismissShareResult,
    retryShare,
    canShareFlyers,
    canShareFlyerRow,
    openShare,
    closeShare,
    openMessageComposer,
    closeMessageComposer,
    toggleContact,
    isSelected,
    sendShare,
    sendShareWithoutMessage,
    loadContacts
  }
}
