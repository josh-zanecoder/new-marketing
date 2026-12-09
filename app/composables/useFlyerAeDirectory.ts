import { FLYER_AE_PRINT_DIRECTORY_FAILED } from '~~/shared/constants/flyerAePrintCopy'
import type { FlyerAeValues } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'
import { emptyFlyerAeValues } from '~~/shared/utils/flyerAePrintSelection'
import { resolveFlyerErrorMessage } from '~/utils/resolveFlyerErrorMessage'

/** "My info" values + AEs the signed-in user may print for (loaded once per page visit). */
export function useFlyerAeDirectory() {
  const flyerApi = useFlyerApi()
  const { contactCopy } = useFlyerContactCopy()

  const self = ref<FlyerAeValues>(emptyFlyerAeValues())
  const aes = ref<FlyerAeDirectoryEntry[]>([])
  const pending = ref(false)
  const loaded = ref(false)
  const error = ref('')

  async function ensureLoaded() {
    if (loaded.value || pending.value) return
    pending.value = true
    error.value = ''
    try {
      const res = await flyerApi.fetchAeDirectory()
      self.value = res.self
      aes.value = res.aes ?? []
      loaded.value = true
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      console.error('[flyerAePrint] AE directory load failed', { error: message })
      error.value = contactCopy(resolveFlyerErrorMessage(e, FLYER_AE_PRINT_DIRECTORY_FAILED))
    } finally {
      pending.value = false
    }
  }

  return { self, aes, pending, loaded, error, ensureLoaded }
}
