import {
  detectAiFlyerAssetBackground,
  knockOutAiFlyerAssetBackground
} from '~~/shared/utils/aiFlyerStampBlend'

/** Longest side kept when re-encoding, so the PNG stays well under the upload limit. */
const MAX_SIDE_PX = 1000

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Image failed to load'))
    img.src = src
  })
}

/**
 * PNG data URL of `src` with its solid border background (e.g. white) made transparent,
 * flood-filled from the edges so enclosed areas keep their color. Null when the image
 * already has no solid background or can't be read (e.g. a cross-origin link).
 */
export async function removeAiFlyerImageBackground(src: string): Promise<string | null> {
  try {
    const img = await loadImage(src)
    const scale = Math.min(1, MAX_SIDE_PX / Math.max(img.naturalWidth, img.naturalHeight))
    const width = Math.max(1, Math.round(img.naturalWidth * scale))
    const height = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, width, height)
    const imageData = ctx.getImageData(0, 0, width, height)
    const pixels = { width, height, data: new Uint8Array(imageData.data.buffer) }
    const background = detectAiFlyerAssetBackground(pixels)
    if (background.kind !== 'solid') return null
    knockOutAiFlyerAssetBackground(pixels, background.color)
    ctx.putImageData(imageData, 0, 0)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}
