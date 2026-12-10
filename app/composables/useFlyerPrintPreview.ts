import {
  flyerPrintsAsPdf,
  resolveFlyerPrintUrl
} from '~~/shared/utils/flyerPrint'
import { flyerPrintsWithAeInfo } from '~~/shared/utils/flyerAePrintNeeds'
import { flyerAeVersionLabel } from '~~/shared/utils/flyerAeVersionLabel'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'

export type FlyerPrintPreviewTarget = {
  flyerId: string
  url: string
  title: string
  fileName: string
}

/**
 * State for the Doc-Request-style print preview: an in-page PDF viewer (browser controls)
 * instead of a raw new tab. PDFs and PNG / JPEG (served as PDF) open here; other images keep the print tab.
 */
export function useFlyerPrintPreview() {
  const open = ref(false)
  const target = ref<FlyerPrintPreviewTarget | null>(null)

  /** Version label for the header ("Edited v2"), or '' for the version in use. */
  const subtitle = ref('')

  function resolveTarget(row: FlyerGroupItem, revision?: number): FlyerPrintPreviewTarget | null {
    const withAeInfo = flyerPrintsWithAeInfo(row, revision)
    if (!flyerPrintsAsPdf({ contentType: row.contentType, withAeInfo })) return null
    const url = resolveFlyerPrintUrl({
      flyerId: row.id,
      url: row.imageUrl,
      contentType: row.contentType,
      withAeInfo,
      aeRevision: revision
    })
    if (!url) return null
    return {
      flyerId: row.id,
      url,
      title: row.name,
      fileName: `${row.name.replace(/\.[^.]+$/, '')}.pdf`
    }
  }

  function openPreview(row: FlyerGroupItem, revision?: number): boolean {
    const next = resolveTarget(row, revision)
    if (!next) return false
    target.value = next
    subtitle.value = typeof revision === 'number' ? flyerAeVersionLabel(revision) : ''
    open.value = true
    return true
  }

  function closePreview() {
    open.value = false
    target.value = null
  }

  return { open, target, subtitle, openPreview, closePreview }
}
