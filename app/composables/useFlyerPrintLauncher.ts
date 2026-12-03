import { FLYER_PRINT_POPUP_BLOCKED } from '~~/shared/constants/flyerVersionHistoryCopy'
import { openFlyerForPrint } from '~~/shared/utils/flyerPrint'
import { flyerPrintsWithAeInfo } from '~~/shared/utils/flyerAePrintNeeds'
import type { FlyerGroupItem } from '~~/shared/utils/groupFlyersByCategory'

/**
 * Print entry point for cards, preview and Version history. Whose info goes on a version is
 * saved in the AE editor, so printing never asks — it opens that version's stamped copy
 * (or the upload as-is for the Original).
 */
export function useFlyerPrintLauncher() {
  const toast = useAppToast()
  const printPreview = useFlyerPrintPreview()

  function printFlyer(row: FlyerGroupItem, revision?: number) {
    // PDFs open Doc-Request-style in the page; images keep the blank-sheet print tab.
    if (printPreview.openPreview(row, revision)) return
    const ok = openFlyerForPrint({
      flyerId: row.id,
      url: row.imageUrl,
      name: row.name,
      contentType: row.contentType,
      withAeInfo: flyerPrintsWithAeInfo(row, revision),
      aeRevision: revision
    })
    if (!ok) toast.error(FLYER_PRINT_POPUP_BLOCKED)
  }

  return { printFlyer, printPreview }
}
