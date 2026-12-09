import type { PDFPageProxy } from 'pdfjs-dist'
import {
  FLYER_PDF_PREVIEW_IMAGE_TYPE,
  FLYER_PDF_PREVIEW_MAX_SCALE,
  FLYER_PDF_PREVIEW_MAX_WIDTH
} from '~~/shared/constants/flyerPdfPreview'
import { ensureFlyerPdfjsWorker } from '~/utils/ensureFlyerPdfjsWorker'

export type FlyerPdfPageSnapshot = {
  dataUrl: string
  /** Visual page size in PDF points (rotation applied). */
  widthPt: number
  heightPt: number
}

async function renderPageToImage(
  page: PDFPageProxy,
  maxWidth: number
): Promise<FlyerPdfPageSnapshot> {
  const baseViewport = page.getViewport({ scale: 1 })
  const scale = Math.min(maxWidth / baseViewport.width, FLYER_PDF_PREVIEW_MAX_SCALE)
  const viewport = page.getViewport({ scale: scale > 0 ? scale : 1 })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  await page.render({ canvasContext: ctx, viewport }).promise
  return {
    dataUrl: canvas.toDataURL(FLYER_PDF_PREVIEW_IMAGE_TYPE),
    widthPt: baseViewport.width,
    heightPt: baseViewport.height
  }
}

/** Rasterize every PDF page to a lossless PNG plus its point size (used by the AE placement editor). */
export async function renderFlyerPdfPageSnapshotsFromBytes(
  bytes: Uint8Array,
  options?: {
    maxWidth?: number
    onPage?: (pageNumber: number, total: number, dataUrl: string) => void
  }
): Promise<FlyerPdfPageSnapshot[]> {
  const pdfjs = await ensureFlyerPdfjsWorker()
  const maxWidth = options?.maxWidth ?? FLYER_PDF_PREVIEW_MAX_WIDTH
  const pdf = await pdfjs.getDocument({ data: bytes }).promise
  const pages: FlyerPdfPageSnapshot[] = []
  try {
    const total = pdf.numPages
    for (let pageNumber = 1; pageNumber <= total; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const snapshot = await renderPageToImage(page, maxWidth)
      pages.push(snapshot)
      options?.onPage?.(pageNumber, total, snapshot.dataUrl)
    }
    return pages
  } finally {
    await pdf.destroy()
  }
}

/** Rasterize every PDF page to PNG data URLs for the in-app preview (no browser PDF chrome). */
export async function renderFlyerPdfPagesFromBytes(
  bytes: Uint8Array,
  options?: {
    maxWidth?: number
    onPage?: (pageNumber: number, total: number, dataUrl: string) => void
  }
): Promise<string[]> {
  const snapshots = await renderFlyerPdfPageSnapshotsFromBytes(bytes, options)
  return snapshots.map((snapshot) => snapshot.dataUrl)
}
