import { createError } from 'h3'
import type { AiFlyerReferenceImage } from './aiFlyerGenerateTypes'
import { parseAiFlyerReferenceDataUrl } from './parseAiFlyerReferenceDataUrl'
import { sanitizeAiFlyerReferenceFileName } from './sanitizeAiFlyerReferenceFileName'

type ReferenceBody = { dataUrl?: unknown; fileName?: unknown }

export type AiFlyerParsedReferences = {
  images: AiFlyerReferenceImage[]
  fileNames: string[]
}

/** Uploaded `references: [{ dataUrl, fileName }]` → images (PDFs contribute file names only). */
export function parseAiFlyerUploadReferences(raw: unknown): AiFlyerParsedReferences {
  const items = Array.isArray(raw) ? (raw as ReferenceBody[]) : []
  const images: AiFlyerReferenceImage[] = []
  const fileNames: string[] = []
  for (const item of items) {
    const dataUrl = typeof item?.dataUrl === 'string' ? item.dataUrl.trim() : ''
    const fileName = sanitizeAiFlyerReferenceFileName(item?.fileName)
    const parsed = parseAiFlyerReferenceDataUrl(dataUrl)
    if (!parsed) {
      throw createError({
        statusCode: 400,
        message: 'Each reference must be a valid PDF or image data URL under 4MB'
      })
    }
    fileNames.push(fileName)
    if (parsed.isImage) {
      images.push({ dataUrl, fileName, mime: parsed.mime, base64: parsed.base64 })
    }
  }
  return { images, fileNames }
}
