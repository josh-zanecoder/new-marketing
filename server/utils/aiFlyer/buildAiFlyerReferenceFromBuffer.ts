import type { AiFlyerReferenceImage } from './aiFlyerGenerateTypes'

/** Build a generate reference image from a downloaded flyer buffer. */
export function buildAiFlyerReferenceFromBuffer(input: {
  buffer: Buffer
  mime: string
  fileName: string
}): AiFlyerReferenceImage {
  const mime = input.mime.trim() || 'image/png'
  const base64 = input.buffer.toString('base64')
  return {
    dataUrl: `data:${mime};base64,${base64}`,
    fileName: input.fileName.trim() || 'current-flyer.png',
    mime,
    base64
  }
}
