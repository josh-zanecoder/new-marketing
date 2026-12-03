import { createError } from 'h3'
import { FLYER_PDF_MIME } from '~~/shared/constants/flyerUpload'
import { isFlyerAeImageMime, isFlyerPdfMime } from '~~/shared/utils/flyerUpload'
import type { FlyerAePlacement, FlyerAeValues } from '~~/shared/types/flyerAePlacement'
import { FlyerPdfStampError, stampFlyerAeOnPdf } from '@server/utils/flyer/stampFlyerAeOnPdf'
import type { FlyerAeFontLoader } from '@server/utils/flyer/flyerAeFontEmbedder'
import { flyerImageToPdf } from '@server/utils/flyer/flyerImageToPdf'

const STAMP_FAILED_STATUS = 422

export type FlyerPrintBinary = { bytes: Uint8Array; contentType: string }

/**
 * Bytes to print. PDFs with AE placements get the AE values stamped on a copy; PNG / JPEG
 * images with placements become a one-page PDF with the values stamped on (content type
 * switches to PDF). Everything else is returned untouched.
 */
export async function buildFlyerPrintBinary(input: {
  buffer: Buffer
  contentType: string
  placements: ReadonlyArray<FlyerAePlacement>
  values: FlyerAeValues
  loadFont: FlyerAeFontLoader
}): Promise<FlyerPrintBinary> {
  const untouched = { bytes: input.buffer, contentType: input.contentType }
  if (input.placements.length === 0) return untouched

  const isPdf = isFlyerPdfMime(input.contentType)
  if (!isPdf && !isFlyerAeImageMime(input.contentType)) return untouched

  try {
    const pdfBytes = isPdf ? input.buffer : await flyerImageToPdf(input.buffer, input.contentType)
    const bytes = await stampFlyerAeOnPdf(pdfBytes, input.placements, input.values, input.loadFont)
    return { bytes, contentType: FLYER_PDF_MIME }
  } catch (error) {
    if (error instanceof FlyerPdfStampError) {
      throw createError({ statusCode: STAMP_FAILED_STATUS, message: error.message })
    }
    throw error
  }
}
