import { buildFlyerFileUrl } from '~~/shared/utils/flyerFileUrl'
import { readFlyerFileErrorMessage } from '~~/shared/utils/readFlyerFileErrorMessage'
import { renderFlyerPdfPagesFromBytes } from '~/utils/renderFlyerPdfPages'

/** Load a flyer PDF and rasterize pages for the chrome-free preview modal. */
export function useFlyerPdfPreviewPages(
  flyerId: Ref<string>,
  enabled: Ref<boolean>,
  fileUrl?: Ref<string | undefined> | Ref<string>
) {
  const pages = ref<string[]>([])
  const pending = ref(false)
  const failed = ref(false)
  const errorMessage = ref('')
  const progressLabel = ref('')
  /** Only the newest load may write state; older ones (id / URL changed mid-render) are dropped. */
  let latestLoad = 0

  async function load() {
    const loadId = ++latestLoad
    const id = flyerId.value.trim()
    const url = String(fileUrl?.value ?? '').trim() || buildFlyerFileUrl(id)
    if (!enabled.value || !id || !url || !import.meta.client) {
      pages.value = []
      pending.value = false
      return
    }

    pending.value = true
    failed.value = false
    errorMessage.value = ''
    pages.value = []
    progressLabel.value = 'Loading PDF…'

    try {
      const res = await fetch(url, { credentials: 'include' })
      if (!res.ok) throw new Error(await readFlyerFileErrorMessage(res))
      const bytes = new Uint8Array(await res.arrayBuffer())
      const rendered = await renderFlyerPdfPagesFromBytes(bytes, {
        onPage: (pageNumber, total) => {
          if (loadId === latestLoad) progressLabel.value = `Rendering page ${pageNumber} of ${total}…`
        }
      })
      if (loadId !== latestLoad) return
      if (!rendered.length) throw new Error('PDF has no pages')
      pages.value = rendered
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('[flyerPdfPreview] render failed', { flyerId: id, url, error: message })
      if (loadId !== latestLoad) return
      failed.value = true
      errorMessage.value = message
      pages.value = []
    } finally {
      if (loadId === latestLoad) {
        pending.value = false
        progressLabel.value = ''
      }
    }
  }

  watch(
    [flyerId, enabled, () => fileUrl?.value ?? ''],
    () => {
      void load()
    },
    { immediate: true }
  )

  return { pages, pending, failed, errorMessage, progressLabel, reload: load }
}
