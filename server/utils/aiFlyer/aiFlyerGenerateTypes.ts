export type AiFlyerReferenceImage = {
  /** `data:<mime>;base64,...` */
  dataUrl: string
  fileName: string
  mime: string
  /** Raw base64 payload (no data-url prefix). */
  base64: string
}

export type AiFlyerGeneratedImage = {
  mime: 'image/png' | 'image/jpeg' | 'image/webp'
  base64: string
  provider: 'openai' | 'anthropic' | 'gemini'
  model: string
}

export function aiFlyerGeneratedDataUrl(image: AiFlyerGeneratedImage): string {
  return `data:${image.mime};base64,${image.base64}`
}
