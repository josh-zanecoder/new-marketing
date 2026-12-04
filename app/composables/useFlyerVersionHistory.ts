import type { TenantFlyerRow } from '~/composables/useFlyerApi'
import { resolveFlyerErrorMessage } from '~/utils/resolveFlyerErrorMessage'
import { FLYER_AE_REVISION_ORIGINAL } from '~~/shared/constants/flyerAeRevision'
import {
  buildFlyerVersionUseConfirmMessage,
  FLYER_VERSION_USE_FAILED,
  FLYER_VERSION_USE_SUCCESS
} from '~~/shared/constants/flyerVersionHistoryCopy'
import type { FlyerAeVersionState } from '~~/shared/types/flyerAeRevision'
import { buildFlyerVersionHistoryRows } from '~~/shared/utils/buildFlyerVersionHistoryRows'
import { flyerAeVersionLabel } from '~~/shared/utils/flyerAeVersionLabel'
import { buildFlyerFileUrl, buildFlyerPrintFileUrl } from '~~/shared/utils/flyerFileUrl'
import { isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'

/**
 * Version history for one flyer: the untouched Original plus every saved AE edit.
 * View / Print any version, or switch which one Print and View use.
 */
export function useFlyerVersionHistory(options: {
  flyers: Ref<TenantFlyerRow[]>
  canUse: Ref<boolean>
  printFlyer: (row: FlyerGroupItem, revision?: number) => void
  /** Open the AE editor on this flyer, starting from the given saved version. */
  editFlyer: (row: FlyerGroupItem, revision: number) => void | Promise<void>
  onVersionChanged: (flyerId: string, state: FlyerAeVersionState) => void
}) {
  const toast = useAppToast()
  const flyerApi = useFlyerApi()

  const historyFlyerId = ref<string | null>(null)
  const historyFlyer = computed(
    () => options.flyers.value.find((flyer) => flyer.id === historyFlyerId.value) ?? null
  )
  const historyRows = computed(() =>
    historyFlyer.value ? buildFlyerVersionHistoryRows(historyFlyer.value) : []
  )

  function openHistory(row: FlyerGroupItem) {
    historyFlyerId.value = row.id
  }

  function closeHistory() {
    if (switching.value) return
    historyFlyerId.value = null
    previewRevision.value = null
  }

  const previewRevision = ref<number | null>(null)
  const versionPreviewFlyer = computed(() => {
    const flyer = historyFlyer.value
    if (!flyer || previewRevision.value === null) return null
    return { ...flyer, name: `${flyer.name} — ${flyerAeVersionLabel(previewRevision.value)}` }
  })
  const versionPreviewUrl = computed(() => {
    const flyer = historyFlyer.value
    const revision = previewRevision.value
    if (!flyer || revision === null) return undefined
    if (revision !== FLYER_AE_REVISION_ORIGINAL) return buildFlyerPrintFileUrl(flyer.id, revision)
    // An image Original is shown as the image itself (no PDF viewer needed).
    return isFlyerPdfMime(flyer.contentType || '') ? buildFlyerFileUrl(flyer.id) : undefined
  })
  /** The preview URL is a PDF (stamped copy, or a PDF Original) — also true for image flyers. */
  const versionPreviewIsPdf = computed(() => Boolean(versionPreviewUrl.value))

  function viewRevision(revision: number) {
    previewRevision.value = revision
  }

  function closeVersionPreview() {
    previewRevision.value = null
  }

  /** Edit a saved version (0 = Original): the editor opens with its layout and saves a new version. */
  function editRevision(revision: number) {
    const flyer = historyFlyer.value
    if (!options.canUse.value || !flyer) return
    closeHistory()
    void options.editFlyer(flyer, revision)
  }

  function printRevision(revision: number) {
    if (historyFlyer.value) options.printFlyer(historyFlyer.value, revision)
  }

  function printPreviewedRevision() {
    if (previewRevision.value !== null) printRevision(previewRevision.value)
  }

  const pendingUseRevision = ref<number | null>(null)
  const switching = ref(false)
  const useConfirmMessage = computed(() =>
    pendingUseRevision.value === null
      ? ''
      : buildFlyerVersionUseConfirmMessage(flyerAeVersionLabel(pendingUseRevision.value))
  )

  function requestUse(revision: number) {
    if (!options.canUse.value || switching.value) return
    pendingUseRevision.value = revision
  }

  function cancelUse() {
    if (!switching.value) pendingUseRevision.value = null
  }

  async function confirmUse() {
    const flyerId = historyFlyer.value?.id
    const revision = pendingUseRevision.value
    if (!flyerId || revision === null || switching.value) return

    switching.value = true
    try {
      const { ok: _ok, ...state } = await flyerApi.setAeCurrentRevision(flyerId, revision)
      options.onVersionChanged(flyerId, state)
      toast.success(FLYER_VERSION_USE_SUCCESS)
      pendingUseRevision.value = null
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      console.error('[flyerVersionHistory] switch version failed', { flyerId, revision, error: message })
      toast.error(resolveFlyerErrorMessage(e, FLYER_VERSION_USE_FAILED))
    } finally {
      switching.value = false
    }
  }

  return {
    historyFlyer,
    historyRows,
    openHistory,
    closeHistory,
    versionPreviewFlyer,
    versionPreviewUrl,
    versionPreviewIsPdf,
    viewRevision,
    closeVersionPreview,
    editRevision,
    printRevision,
    printPreviewedRevision,
    pendingUseRevision,
    useConfirmMessage,
    switching,
    requestUse,
    cancelUse,
    confirmUse
  }
}
