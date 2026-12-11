/**
 * Beefree/Unlayer-style emails size icons with:
 *   <div style="max-width:65px"><img style="width:100%" width="65"></div>
 * Grapes collapses those wrappers; `width:100%` becomes a few pixels.
 * Bake small fixed widths onto the img before `setComponents`.
 */

/** Same cutoff as fluidizeEmailBlockImages — leave heroes / full-bleed alone. */
export const EMAIL_ICON_WIDTH_MAX_PX = 280

function parseStyleDeclarations(style: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const part of style.split(';')) {
    const splitAt = part.indexOf(':')
    if (splitAt === -1) continue
    const key = part.slice(0, splitAt).trim().toLowerCase()
    const value = part.slice(splitAt + 1).trim()
    if (key) map.set(key, value)
  }
  return map
}

function serializeStyleDeclarations(style: Map<string, string>): string {
  return [...style.entries()].map(([key, value]) => `${key}: ${value}`).join('; ')
}

function upsertQuotedAttr(tag: string, name: string, value: string): string {
  const safe = value.replace(/"/g, '&quot;')
  const attr = new RegExp(`\\b${name}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+)`, 'i')
  if (attr.test(tag)) return tag.replace(attr, `${name}="${safe}"`)
  return tag.replace(/\/?>$/, (end) => ` ${name}="${safe}"${end}`)
}

function rewriteImageTag(tag: string, style: Map<string, string>): string {
  const serialized = serializeStyleDeclarations(style)
  if (!serialized) return tag.replace(/\s*\bstyle\s*=\s*(?:"[^"]*"|'[^']*')/i, '')
  return upsertQuotedAttr(tag, 'style', serialized)
}

function parsePxNumber(raw: string | undefined | null): number | null {
  if (!raw) return null
  const m = /^(\d+(?:\.\d+)?)(?:px)?$/i.exec(raw.trim())
  if (!m?.[1]) return null
  const n = Number(m[1])
  return Number.isFinite(n) && n > 0 ? n : null
}

function imgWidthAttrPx(tag: string): number | null {
  const widthAttr = /\bwidth\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag)
  const raw = (widthAttr?.[1] ?? widthAttr?.[2] ?? widthAttr?.[3] ?? '').trim()
  if (!raw || raw === '100%') return null
  return parsePxNumber(raw)
}

function styleMaxWidthPx(styleAttr: string): number | null {
  const style = parseStyleDeclarations(styleAttr)
  const max = style.get('max-width')
  if (!max || /100%/.test(max)) return null
  return parsePxNumber(max)
}

function applyFixedIconWidth(tag: string, px: number): string {
  const rounded = Math.max(1, Math.round(px))
  const styleMatch = tag.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
  const style = parseStyleDeclarations(styleMatch?.[1] ?? styleMatch?.[2] ?? '')
  style.set('display', style.get('display') || 'block')
  style.set('width', `${rounded}px`)
  style.set('max-width', `${rounded}px`)
  style.set('min-width', `${rounded}px`)
  if (!style.has('height') || style.get('height') === 'auto') style.set('height', 'auto')
  let next = rewriteImageTag(tag, style)
  next = upsertQuotedAttr(next, 'width', String(rounded))
  return next
}

function isSmallIconPx(px: number): boolean {
  return px > 0 && px < EMAIL_ICON_WIDTH_MAX_PX
}

/**
 * Rewrite small icon `<img>` tags so Grapes keeps a fixed px size instead of
 * `width:100%` inside a crushed cell. Heroes (≥ 280px) are left alone.
 */
export function hardenEmailIconImageWidths(html: string): string {
  if (!html || !/<img\b/i.test(html)) return html

  // 1) Parent div with max-width:Npx wrapping a single img — bake N onto the img.
  let out = html.replace(
    /<div\b([^>]*\bstyle\s*=\s*(?:"[^"]*"|'[^']*')[^>]*)>(\s*)(<img\b[^>]*>)(\s*)<\/div>/gi,
    (full, divAttrs: string, before: string, imgTag: string, after: string) => {
      const styleMatch = String(divAttrs).match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
      const wrapperPx = styleMaxWidthPx(styleMatch?.[1] ?? styleMatch?.[2] ?? '')
      if (wrapperPx == null || !isSmallIconPx(wrapperPx)) return full

      const attrPx = imgWidthAttrPx(imgTag)
      const px = attrPx != null && isSmallIconPx(attrPx) ? attrPx : wrapperPx
      if (!isSmallIconPx(px)) return full

      return `<div${divAttrs}>${before}${applyFixedIconWidth(imgTag, px)}${after}</div>`
    }
  )

  // 2) Any remaining small width= attr imgs still on width:100% style.
  out = out.replace(/<img\b[^>]*>/gi, (tag) => {
    const px = imgWidthAttrPx(tag)
    if (px == null || !isSmallIconPx(px)) return tag

    const styleMatch = tag.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i)
    const style = parseStyleDeclarations(styleMatch?.[1] ?? styleMatch?.[2] ?? '')
    const widthStyle = (style.get('width') || '').trim()
    const maxStyle = (style.get('max-width') || '').trim()
    const alreadyFixed =
      /^(\d+(?:\.\d+)?)px$/i.test(widthStyle) &&
      /^(\d+(?:\.\d+)?)px$/i.test(maxStyle || widthStyle) &&
      !/100%/.test(widthStyle)
    if (alreadyFixed) {
      // Still ensure min-width + integer width attr for Grapes.
      return applyFixedIconWidth(tag, px)
    }
    return applyFixedIconWidth(tag, px)
  })

  return out
}
