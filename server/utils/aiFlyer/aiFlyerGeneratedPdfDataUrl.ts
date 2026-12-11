import { jsPDF } from 'jspdf'
import type { AiFlyerGeneratedImage } from './aiFlyerGenerateTypes'

const PDF_PAGE_WIDTH_PT = 612

/** Wrap the generated raster image in a one-page, print-ready PDF. */
export function aiFlyerGeneratedPdfDataUrl(image: AiFlyerGeneratedImage): string {
  const bytes = Uint8Array.from(Buffer.from(image.base64, 'base64'))
  const format = image.mime === 'image/jpeg' ? 'JPEG' : image.mime === 'image/webp' ? 'WEBP' : 'PNG'
  const probe = new jsPDF({ unit: 'pt' })
  const properties = probe.getImageProperties(bytes)
  const width = Number(properties.width)
  const height = Number(properties.height)
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Generated flyer image could not be prepared as a PDF.')
  }

  const pageHeight = Math.round((PDF_PAGE_WIDTH_PT * height) / width)
  const pdf = new jsPDF({
    orientation: pageHeight > PDF_PAGE_WIDTH_PT ? 'portrait' : 'landscape',
    unit: 'pt',
    format: [PDF_PAGE_WIDTH_PT, pageHeight]
  })
  pdf.addImage(bytes, format, 0, 0, PDF_PAGE_WIDTH_PT, pageHeight)
  const pdfBytes = Buffer.from(pdf.output('arraybuffer'))
  return `data:application/pdf;base64,${pdfBytes.toString('base64')}`
}
