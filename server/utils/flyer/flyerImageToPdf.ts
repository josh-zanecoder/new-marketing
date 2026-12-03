import { PDFDocument, type PDFImage } from 'pdf-lib'
import { flyerAeImagePageSize } from '~~/shared/utils/flyerAeImagePage'
import { normalizeFlyerMime } from '~~/shared/utils/flyerUpload'
import { FlyerPdfStampError } from './stampFlyerAeOnPdf'
import { readJpegExifOrientation } from './readJpegExifOrientation'

const PNG_MIME = 'image/png'
const JPEG_MIME = 'image/jpeg'
const ORIENTATION_NORMAL = 1

export const FLYER_IMAGE_UNREADABLE_MESSAGE =
  'This image cannot be edited (it may be damaged).' as const
export const FLYER_IMAGE_ROTATED_MESSAGE =
  'This photo is rotated by its camera data. Re-save it as a normal JPG or PNG to add AE info.' as const

async function embedImage(pdf: PDFDocument, bytes: Uint8Array, mime: string): Promise<PDFImage> {
  if (mime === PNG_MIME) return pdf.embedPng(bytes)
  if (mime === JPEG_MIME) {
    if (readJpegExifOrientation(bytes) !== ORIENTATION_NORMAL) {
      throw new FlyerPdfStampError(FLYER_IMAGE_ROTATED_MESSAGE)
    }
    return pdf.embedJpg(bytes)
  }
  throw new FlyerPdfStampError(FLYER_IMAGE_UNREADABLE_MESSAGE)
}

/**
 * One-page PDF that shows the image edge to edge. The page is a fixed width (see
 * `flyerAeImagePageSize`) so AE field sizes mean the same thing as in the editor.
 */
export async function flyerImageToPdf(bytes: Uint8Array, contentType: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  try {
    // pdf-lib reads `bytes.buffer` from offset 0, which is wrong for pooled Node Buffers.
    const image = await embedImage(pdf, new Uint8Array(bytes), normalizeFlyerMime(contentType))
    const { widthPt, heightPt } = flyerAeImagePageSize(image.width, image.height)
    const page = pdf.addPage([widthPt, heightPt])
    page.drawImage(image, { x: 0, y: 0, width: widthPt, height: heightPt })
  } catch (error) {
    if (error instanceof FlyerPdfStampError) throw error
    const message = error instanceof Error ? error.message : String(error)
    console.error('[flyerAeStamp] could not embed image', { error: message })
    throw new FlyerPdfStampError(FLYER_IMAGE_UNREADABLE_MESSAGE)
  }
  return pdf.save({ useObjectStreams: false })
}
