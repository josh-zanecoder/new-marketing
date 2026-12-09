import type { TenantFlyerRow } from '~/composables/useFlyerApi'
import { resolveFlyerErrorMessage } from '~/utils/resolveFlyerErrorMessage'
import { FLYER_AE_EDITOR_VERSION_LOAD_FAILED } from '~~/shared/constants/flyerAeEditorCopy'
import { TENANT_FLYERS_CACHE_KEY } from '~~/shared/constants/flyerCategory'
import type { FlyerAeVersionDetail, FlyerAeVersionState } from '~~/shared/types/flyerAeRevision'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'
import { mergeFlyerAeVersionState } from '~~/shared/utils/mergeFlyerAeVersionState'

/** Open/close the AE placement editor and merge version changes (save / switch) into the list. */
export function useFlyerAeEditorLauncher(
  flyers: Ref<TenantFlyerRow[]>,
  canEdit: Ref<boolean>
) {
  const toast = useAppToast()
  const flyerApi = useFlyerApi()

  const aeEditorOpen = ref(false)
  const aeEditorFlyer = ref<FlyerGroupItem | null>(null)
  /** Saved version the editor starts from; null = the version in use. */
  const aeEditorBase = ref<FlyerAeVersionDetail | null>(null)
  const aeEditorLoading = ref(false)

  /** `revision` starts the editor from that saved version (0 = Original) instead of the one in use. */
  async function openAeEditor(row: FlyerGroupItem, revision?: number) {
    if (!canEdit.value || aeEditorLoading.value) return
    aeEditorBase.value = null

    if (revision !== undefined) {
      aeEditorLoading.value = true
      try {
        aeEditorBase.value = await flyerApi.fetchAeVersion(row.id, revision)
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e)
        console.error('[flyerAeEditor] load version failed', { flyerId: row.id, revision, error: message })
        toast.error(resolveFlyerErrorMessage(e, FLYER_AE_EDITOR_VERSION_LOAD_FAILED))
        return
      } finally {
        aeEditorLoading.value = false
      }
    }

    aeEditorFlyer.value = row
    aeEditorOpen.value = true
  }

  function closeAeEditor() {
    aeEditorOpen.value = false
    aeEditorFlyer.value = null
    aeEditorBase.value = null
  }

  function onAeVersionChanged(flyerId: string, state: FlyerAeVersionState) {
    flyers.value = mergeFlyerAeVersionState(flyers.value, flyerId, state)
    useNuxtApp().payload.data[TENANT_FLYERS_CACHE_KEY] = flyers.value
  }

  return {
    aeEditorOpen,
    aeEditorFlyer,
    aeEditorBase,
    aeEditorLoading,
    openAeEditor,
    closeAeEditor,
    onAeVersionChanged
  }
}
