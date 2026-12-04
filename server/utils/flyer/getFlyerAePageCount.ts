import { isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import { flyerImageToPdf } from './flyerImageToPdf'
import { getFlyerPdfPageCount } from './stampFlyerAeOnPdf'

const IMAGE_PAGE_COUNT = 1

/**
 * Pages AE fields can be placed on: the PDF's pages, or 1 for a PNG / JPEG (which is also
 * checked to be readable). Throws `FlyerPdfStampError` when the file cannot be stamped.
 */
export async function getFlyerAePageCount(bytes: Uint8Array, contentType: string): Promise<number> {
  if (isFlyerPdfMime(contentType)) return getFlyerPdfPageCount(bytes)
  await flyerImageToPdf(bytes, contentType)
  return IMAGE_PAGE_COUNT
}
