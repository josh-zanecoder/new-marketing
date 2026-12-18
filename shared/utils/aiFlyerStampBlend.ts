import type { AiFlyerStampRect } from './aiFlyerComplianceStampLayout'

export type AiFlyerRgb = [number, number, number]

type RgbaPixels = { width: number; height: number; data: Uint8Array }

/** Max RGB distance treated as "same color" as the asset background. */
export const AI_FLYER_STAMP_BG_TOLERANCE = 42
/** Share of border pixels that must match for the background to count as solid. */
export const AI_FLYER_STAMP_SOLID_BORDER_SHARE = 0.85
/** Max luminance gap between asset background and flyer color to drop the background. */
export const AI_FLYER_STAMP_KNOCKOUT_MAX_LUMINANCE_GAP = 0.4
/** Below this contrast ratio a transparent asset gets a contrasting card. */
export const AI_FLYER_STAMP_MIN_CONTRAST = 2

function distance(a: AiFlyerRgb, b: AiFlyerRgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

function median(values: number[]): number {
  if (!values.length) return 255
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]!
}

function medianColor(samples: AiFlyerRgb[]): AiFlyerRgb {
  return [
    median(samples.map((s) => s[0])),
    median(samples.map((s) => s[1])),
    median(samples.map((s) => s[2]))
  ]
}

function rgbAt(image: RgbaPixels, x: number, y: number): AiFlyerRgb {
  const i = (y * image.width + x) * 4
  return [image.data[i]!, image.data[i + 1]!, image.data[i + 2]!]
}

export function aiFlyerRgbToHex(rgb: AiFlyerRgb): string {
  return `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

export function aiFlyerRelativeLuminance(rgb: AiFlyerRgb): number {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as AiFlyerRgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function aiFlyerContrastRatio(a: AiFlyerRgb, b: AiFlyerRgb): number {
  const la = aiFlyerRelativeLuminance(a)
  const lb = aiFlyerRelativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/**
 * Median flyer color in a ring just outside `rect` (clipped to the canvas),
 * i.e. what the stamped asset visually sits on. With `includeInterior`, the
 * area inside `rect` is sampled too (the blank zone the AI reserved).
 */
export function sampleAiFlyerSurroundColor(
  canvas: RgbaPixels,
  rect: AiFlyerStampRect,
  ring: number,
  includeInterior = false
): AiFlyerRgb {
  const samples: AiFlyerRgb[] = []
  const x0 = Math.max(0, rect.x - ring)
  const y0 = Math.max(0, rect.y - ring)
  const x1 = Math.min(canvas.width, rect.x + rect.width + ring)
  const y1 = Math.min(canvas.height, rect.y + rect.height + ring)
  const step = Math.max(1, Math.floor(Math.max(x1 - x0, y1 - y0) / 400))
  for (let y = y0; y < y1; y += step) {
    for (let x = x0; x < x1; x += step) {
      const insideRect =
        x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height
      if (includeInterior || !insideRect) samples.push(rgbAt(canvas, x, y))
    }
  }
  return medianColor(samples)
}

export type AiFlyerAssetBackground =
  | { kind: 'transparent'; foreground: AiFlyerRgb }
  | { kind: 'solid'; color: AiFlyerRgb }
  | { kind: 'busy'; color: AiFlyerRgb }

/** Classify the asset border: already transparent, one solid color, or mixed. */
export function detectAiFlyerAssetBackground(asset: RgbaPixels): AiFlyerAssetBackground {
  const border: AiFlyerRgb[] = []
  let transparent = 0
  let total = 0
  const push = (x: number, y: number) => {
    total += 1
    if (asset.data[(y * asset.width + x) * 4 + 3]! < 16) transparent += 1
    else border.push(rgbAt(asset, x, y))
  }
  for (let x = 0; x < asset.width; x += 1) {
    push(x, 0)
    push(x, asset.height - 1)
  }
  for (let y = 1; y < asset.height - 1; y += 1) {
    push(0, y)
    push(asset.width - 1, y)
  }

  if (transparent / total >= 0.5) {
    const opaque: AiFlyerRgb[] = []
    const step = Math.max(1, Math.floor((asset.width * asset.height) / 20000))
    for (let p = 0; p < asset.width * asset.height; p += step) {
      if (asset.data[p * 4 + 3]! > 200) {
        opaque.push([asset.data[p * 4]!, asset.data[p * 4 + 1]!, asset.data[p * 4 + 2]!])
      }
    }
    return { kind: 'transparent', foreground: medianColor(opaque) }
  }

  const color = medianColor(border)
  const matching = border.filter((c) => distance(c, color) <= AI_FLYER_STAMP_BG_TOLERANCE).length
  return matching / border.length >= AI_FLYER_STAMP_SOLID_BORDER_SHARE
    ? { kind: 'solid', color }
    : { kind: 'busy', color }
}

/**
 * Make the solid background transparent by flood-filling from the border,
 * so enclosed areas of the same color (e.g. inside the Equal Housing mark)
 * stay intact. Anti-aliased edge pixels get partial alpha.
 */
export function knockOutAiFlyerAssetBackground(asset: RgbaPixels, background: AiFlyerRgb): void {
  const { width, height, data } = asset
  const tolerance = AI_FLYER_STAMP_BG_TOLERANCE
  const visited = new Uint8Array(width * height)
  const stack: number[] = []
  const tryPush = (p: number) => {
    if (visited[p]) return
    const color: AiFlyerRgb = [data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!]
    if (data[p * 4 + 3]! >= 16 && distance(color, background) > tolerance) return
    visited[p] = 1
    stack.push(p)
  }
  for (let x = 0; x < width; x += 1) {
    tryPush(x)
    tryPush((height - 1) * width + x)
  }
  for (let y = 0; y < height; y += 1) {
    tryPush(y * width)
    tryPush(y * width + width - 1)
  }
  while (stack.length) {
    const p = stack.pop()!
    data[p * 4 + 3] = 0
    const x = p % width
    const y = (p - x) / width
    if (x > 0) tryPush(p - 1)
    if (x < width - 1) tryPush(p + 1)
    if (y > 0) tryPush(p - width)
    if (y < height - 1) tryPush(p + width)
  }

  for (let p = 0; p < width * height; p += 1) {
    if (visited[p]) continue
    const x = p % width
    const y = (p - x) / width
    const touchesBackground =
      (x > 0 && visited[p - 1]) ||
      (x < width - 1 && visited[p + 1]) ||
      (y > 0 && visited[p - width]) ||
      (y < height - 1 && visited[p + width])
    if (!touchesBackground) continue
    const color: AiFlyerRgb = [data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!]
    const d = distance(color, background)
    if (d < tolerance * 2) {
      const keep = (d - tolerance) / tolerance
      data[p * 4 + 3] = Math.round(data[p * 4 + 3]! * Math.max(0, Math.min(1, keep)))
    }
  }
}

/** Widest empty gap kept between footer sections, as a share of the content height. */
export const AI_FLYER_STAMP_FOOTER_MAX_GAP_RATIO = 0.4

/**
 * Remove background-only margins and shrink wide background-only column gaps
 * so the footer content fills more of the flyer width. Only pure background
 * rows/columns are removed; content pixels are copied unchanged.
 * Returns null when the background is busy or nothing would change.
 */
export function compactAiFlyerFooterPixels(asset: RgbaPixels): RgbaPixels | null {
  const background = detectAiFlyerAssetBackground(asset)
  if (background.kind === 'busy') return null
  const { width, height, data } = asset
  const isBackground = (p: number) => {
    if (data[p * 4 + 3]! < 16) return true
    if (background.kind === 'transparent') return false
    const color: AiFlyerRgb = [data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!]
    return distance(color, background.color) <= AI_FLYER_STAMP_BG_TOLERANCE
  }

  const columnHasContent = new Array<boolean>(width).fill(false)
  const rowHasContent = new Array<boolean>(height).fill(false)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isBackground(y * width + x)) {
        columnHasContent[x] = true
        rowHasContent[y] = true
      }
    }
  }
  const top = rowHasContent.indexOf(true)
  if (top < 0) return null
  const bottom = rowHasContent.lastIndexOf(true)
  const contentHeight = bottom - top + 1
  const maxGap = Math.max(2, Math.round(contentHeight * AI_FLYER_STAMP_FOOTER_MAX_GAP_RATIO))

  const keptColumns: number[] = []
  let gap: number[] = []
  for (let x = columnHasContent.indexOf(true); x <= columnHasContent.lastIndexOf(true); x += 1) {
    if (columnHasContent[x]) {
      if (gap.length) {
        const keep = Math.min(gap.length, maxGap)
        const start = Math.floor((gap.length - keep) / 2)
        keptColumns.push(...gap.slice(start, start + keep))
        gap = []
      }
      keptColumns.push(x)
    } else {
      gap.push(x)
    }
  }

  if (keptColumns.length === width && contentHeight === height) return null
  const out = new Uint8Array(keptColumns.length * contentHeight * 4)
  for (let y = 0; y < contentHeight; y += 1) {
    for (let i = 0; i < keptColumns.length; i += 1) {
      const from = ((top + y) * width + keptColumns[i]!) * 4
      const to = (y * keptColumns.length + i) * 4
      out[to] = data[from]!
      out[to + 1] = data[from + 1]!
      out[to + 2] = data[from + 2]!
      out[to + 3] = data[from + 3]!
    }
  }
  return { width: keptColumns.length, height: contentHeight, data: out }
}

export type AiFlyerStampBlendPlan = {
  /** Fill painted behind the asset (soft-edged). */
  fill: AiFlyerRgb
  /** Drop the asset's solid background so it sits directly on `fill`. */
  knockOut: AiFlyerRgb | null
}

/**
 * Pick how an asset blends into the flyer: match the surrounding flyer color
 * and drop the asset's own background unless that would hurt legibility.
 */
export function planAiFlyerStampBlend(
  surround: AiFlyerRgb,
  background: AiFlyerAssetBackground
): AiFlyerStampBlendPlan {
  if (background.kind === 'transparent') {
    if (aiFlyerContrastRatio(background.foreground, surround) >= AI_FLYER_STAMP_MIN_CONTRAST) {
      return { fill: surround, knockOut: null }
    }
    const lightForeground = aiFlyerRelativeLuminance(background.foreground) > 0.5
    return { fill: lightForeground ? [17, 17, 17] : [255, 255, 255], knockOut: null }
  }
  if (background.kind === 'solid') {
    const gap = Math.abs(
      aiFlyerRelativeLuminance(background.color) - aiFlyerRelativeLuminance(surround)
    )
    return gap <= AI_FLYER_STAMP_KNOCKOUT_MAX_LUMINANCE_GAP
      ? { fill: surround, knockOut: background.color }
      : { fill: background.color, knockOut: null }
  }
  return { fill: surround, knockOut: null }
}
