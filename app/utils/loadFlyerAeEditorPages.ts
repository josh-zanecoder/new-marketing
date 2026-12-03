import { buildFlyerAeEditorRenderingLabel } from '~~/shared/constants/flyerAeEditorCopy'
import { flyerAeImagePageSize } from '~~/shared/utils/flyerAeImagePage'
import { buildFlyerFileUrl } from '~~/shared/utils/flyerFileUrl'
import { isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import {
  renderFlyerPdfPageSnapshotsFromBytes,
  type FlyerPdfPageSnapshot
} from '~/utils/renderFlyerPdfPages'

/** An image flyer is one page: the image itself on a fixed-width page (same as the print copy). */
function loadFlyerImagePage(url: string): Promise<FlyerPdfPageSnapshot[]> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const { widthPt, heightPt } = flyerAeImagePageSize(image.naturalWidth, image.naturalHeight)
      resolve([{ dataUrl: url, widthPt, heightPt }])
    }
    image.onerror = () => reject(new Error('Flyer image could not be loaded'))
    image.src = url
  })
}

async function loadFlyerPdfPages(
  url: string,
  onProgress: (label: string) => void
): Promise<FlyerPdfPageSnapshot[]> {
  const res = await fetch(url, { credentials: 'include' })
  if (!res.ok) throw new Error(`Flyer file HTTP ${res.status}`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  return renderFlyerPdfPageSnapshotsFromBytes(bytes, {
    onPage: (pageNumber, total) => onProgress(buildFlyerAeEditorRenderingLabel(pageNumber, total))
  })
}

/** Pages the AE editor shows for a flyer: every PDF page, or the single image page. */
export function loadFlyerAeEditorPages(
  flyer: { id: string; contentType?: string },
  onProgress: (label: string) => void
): Promise<FlyerPdfPageSnapshot[]> {
  const url = buildFlyerFileUrl(flyer.id)
  return isFlyerPdfMime(flyer.contentType || '')
    ? loadFlyerPdfPages(url, onProgress)
    : loadFlyerImagePage(url)
}
