import { Resvg } from '@resvg/resvg-js'
import { beforeAll, describe, expect, it } from 'vitest'
import { AI_FLYER_COMPLIANCE_ASSETS_MISSING_MESSAGE } from '~~/shared/constants/aiFlyerComplianceAssetsCopy'
import type { AiFlyerFooterRowLayout } from '~~/shared/utils/aiFlyerComplianceFooterRow'
import type {
  AiFlyerComplianceStampLayout,
  AiFlyerStampRect
} from '~~/shared/utils/aiFlyerComplianceStampLayout'
import { buildAiFlyerGeneratePrompt } from '~~/shared/utils/buildAiFlyerGeneratePrompt'
import { buildAiFlyerRevisePrompt } from '~~/shared/utils/buildAiFlyerRevisePrompt'
import { parseAiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'
import { ensureAiFlyerFooterFontFiles } from '../aiFlyerFooterFont'
import type { AiFlyerGeneratedImage } from '../aiFlyerGenerateTypes'
import { readAiFlyerRasterSize } from '../readAiFlyerRasterSize'
import { resolveAiFlyerComplianceStampPlan } from '../resolveAiFlyerComplianceStampPlan'
import {
  prepareAiFlyerComplianceStampAssets,
  stampAiFlyerComplianceAssets
} from '../stampAiFlyerComplianceAssets'

type Rgb = [number, number, number]

function svgPngBase64(width: number, height: number, body: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`
  return Buffer.from(new Resvg(svg).render().asPng()).toString('base64')
}

/** Logo: left half navy mark, right half orange wordmark area (400×120). */
const LOGO_BASE64 = svgPngBase64(
  400,
  120,
  '<rect width="200" height="120" fill="#1F3A93"/><rect x="200" width="200" height="120" fill="#F28C28"/>'
)
/** Equal Housing stand-in: green left half, purple right half (200×200, no background). */
const EHO_BASE64 = svgPngBase64(
  200,
  200,
  '<rect width="100" height="200" fill="#2E7D32"/><rect x="100" width="100" height="200" fill="#8E24AA"/>'
)
const FOOTER_LABEL =
  'Sistar Mortgage Company is an Equal Housing Lender. This is not a commitment to lend. Rates, terms and programs are subject to change without notice.'
const FOOTER_NMLS = ['Corporate NMLS#: 68434', 'AZ License#: BK-0945946', 'CA License#: 603F241'].join('\n')

/** Fake AI output at the OpenAI size, with a stray watermark in the footer band. */
function fakeAiFlyer(fill = '#F5EEDC', extra = ''): AiFlyerGeneratedImage {
  const base64 = svgPngBase64(
    1088,
    1360,
    [
      `<rect width="1088" height="1360" fill="${fill}"/>`,
      '<rect x="400" y="1320" width="280" height="30" fill="#00FFFF"/>',
      '<rect x="300" y="600" width="480" height="200" fill="#123456"/>',
      extra
    ].join('')
  )
  return { mime: 'image/png', base64, provider: 'openai', model: 'gpt-image-1' }
}

function decodePixels(base64: string) {
  const size = readAiFlyerRasterSize(Buffer.from(base64, 'base64'))!
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}"><image width="${size.width}" height="${size.height}" href="data:image/png;base64,${base64}"/></svg>`
  const rendered = new Resvg(svg).render()
  // `rendered.pixels` copies the whole buffer on every access.
  const pixels = rendered.pixels
  return {
    width: rendered.width,
    height: rendered.height,
    at(x: number, y: number): Rgb {
      const i = (Math.round(y) * rendered.width + Math.round(x)) * 4
      return [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!]
    }
  }
}

function hex(color: string): Rgb {
  const n = Number.parseInt(color.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function expectColor(actual: Rgb, expected: string) {
  const want = hex(expected)
  for (let i = 0; i < 3; i += 1) {
    expect(Math.abs(actual[i]! - want[i]!)).toBeLessThanOrEqual(2)
  }
}

/** Sample a point at fractional (fx, fy) inside a stamped rect. */
function inside(rect: AiFlyerStampRect, fx: number, fy: number) {
  return [rect.x + rect.width * fx, rect.y + rect.height * fy] as const
}

/** Row-relative rect → flyer pixels. */
function onFlyer(layout: AiFlyerComplianceStampLayout, row: AiFlyerFooterRowLayout, rect: AiFlyerStampRect) {
  const scale = layout.footer.width / row.width
  return {
    x: layout.footer.x + rect.x * scale,
    y: layout.footer.y + rect.y * scale,
    width: rect.width * scale,
    height: rect.height * scale
  }
}

/** Share of pixels in `rect` close to `color` (text glyph coverage). */
function coverage(pixels: ReturnType<typeof decodePixels>, rect: AiFlyerStampRect, color: string) {
  const want = hex(color)
  let hits = 0
  let total = 0
  for (let y = Math.ceil(rect.y); y < rect.y + rect.height; y += 1) {
    for (let x = Math.ceil(rect.x); x < rect.x + rect.width; x += 1) {
      total += 1
      const got = pixels.at(x, y)
      if (got.every((v, i) => Math.abs(v - want[i]!) <= 40)) hits += 1
    }
  }
  return hits / total
}

function labelRect(row: AiFlyerFooterRowLayout): AiFlyerStampRect {
  return {
    x: row.label.x,
    y: row.label.y,
    width: row.label.width,
    height: row.label.lines.length * row.lineHeight
  }
}

function nmlsRect(row: AiFlyerFooterRowLayout): AiFlyerStampRect {
  const width = row.width * 0.2
  return { x: row.nmls.right - width, y: row.nmls.y, width, height: row.nmls.lines.length * row.lineHeight }
}

function guidelinesFromUploads(opts: { footer?: boolean } = {}) {
  return parseAiFlyerBrandGuidelines({
    brandName: 'Sistar Mortgage',
    complianceWording: FOOTER_NMLS,
    logo: {
      dataUrl: `data:image/png;base64,${LOGO_BASE64}`,
      fileName: 'sistar-logo.png',
      mime: 'image/png'
    },
    ...(opts.footer === false
      ? {}
      : {
          footer: {
            image: {
              dataUrl: `data:image/png;base64,${EHO_BASE64}`,
              fileName: 'equal-housing.png',
              mime: 'image/png'
            },
            label: FOOTER_LABEL,
            nmls: FOOTER_NMLS
          }
        })
  })
}

let fontFiles: string[] = []

beforeAll(async () => {
  fontFiles = await ensureAiFlyerFooterFontFiles()
})

function stampAssets(footer: { image?: string | null; label?: string; nmls?: string } = {}, logo = LOGO_BASE64) {
  const image = footer.image === undefined ? EHO_BASE64 : footer.image
  return prepareAiFlyerComplianceStampAssets({
    logo: { base64: logo, mime: 'image/png', fileName: 'l.png', dataUrl: '' },
    footer: {
      image: image ? { base64: image, mime: 'image/png', fileName: 'eho.png', dataUrl: '' } : null,
      label: footer.label ?? FOOTER_LABEL,
      nmls: footer.nmls ?? FOOTER_NMLS
    },
    fontFiles
  })!
}

describe('AI flyer regenerate with stamped logo + footer accuracy', () => {
  it('stamps the exact logo and a one-row footer: image left, label middle, NMLS right', () => {
    const { image, layout, row, blend } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets())
    const out = decodePixels(image.base64)

    expect(image.mime).toBe('image/png')
    expect(out.width).toBe(1088)
    expect(out.height).toBe(1360)

    expect(layout.logo.width / layout.logo.height).toBeCloseTo(400 / 120, 1)
    expectColor(out.at(...inside(layout.logo, 0.25, 0.5)), '#1F3A93')
    expectColor(out.at(...inside(layout.logo, 0.75, 0.5)), '#F28C28')

    expect(layout.footerBand.y + layout.footerBand.height).toBe(1360)
    expect(layout.footerBand.width).toBe(1088)

    // One row: image at the far left, label after it, NMLS ending at the right edge.
    const eho = onFlyer(layout, row, row.image!)
    expect(eho.x).toBe(layout.footer.x)
    expectColor(out.at(...inside(eho, 0.25, 0.5)), '#2E7D32')
    expectColor(out.at(...inside(eho, 0.75, 0.5)), '#8E24AA')
    expect(row.label.x).toBeGreaterThan(row.image!.width)
    expect(row.label.lines.length).toBeGreaterThan(0)
    expect(row.label.lines.length).toBeLessThanOrEqual(3)
    // Label is justified: every line but the last stretches to the full label width.
    expect(row.label.justify).toEqual(row.label.lines.map((_, i) => i < row.label.lines.length - 1))
    expect(row.nmls.lines).toEqual(FOOTER_NMLS.split('\n'))
    expect(row.nmls.right).toBe(row.width)

    // Readable size and dark text on the light flyer, rendered from the bundled font.
    expect(row.fontSize).toBeGreaterThanOrEqual(1088 * 0.0095)
    expect(blend.footerTextColor).toBe('#231F1F')
    expect(coverage(out, onFlyer(layout, row, labelRect(row)), '#231F1F')).toBeGreaterThan(0.02)
    expect(coverage(out, onFlyer(layout, row, nmlsRect(row)), '#231F1F')).toBeGreaterThan(0.02)

    // Stray AI watermark inside the footer band is covered with the flyer's own color.
    expectColor(out.at(600, layout.footerBand.y + 2), '#F5EEDC')
    expectColor(out.at(layout.logo.x - 3, layout.logo.y + layout.logo.height / 2), '#F5EEDC')

    expectColor(out.at(540, 700), '#123456')
    expectColor(out.at(900, 400), '#F5EEDC')
  })

  it('drops white upload backgrounds so the logo and footer image blend into the flyer', () => {
    const whiteLogo = svgPngBase64(
      400,
      120,
      '<rect width="400" height="120" fill="#FFFFFF"/><circle cx="60" cy="60" r="45" fill="#BE1E2D"/><rect x="130" y="40" width="240" height="40" fill="#231F1F"/>'
    )
    const whiteEho = svgPngBase64(
      200,
      200,
      '<rect width="200" height="200" fill="#FFFFFF"/><rect x="40" y="40" width="120" height="120" fill="#231F1F"/><rect x="80" y="80" width="40" height="40" fill="#FFFFFF"/>'
    )
    const { image, layout, row, blend } = stampAiFlyerComplianceAssets(
      fakeAiFlyer(),
      stampAssets({ image: whiteEho }, whiteLogo)
    )
    const out = decodePixels(image.base64)

    expect(blend.logo.knockOut).not.toBeNull()
    expect(blend.footerImage?.knockOut).not.toBeNull()
    expectColor(out.at(layout.logo.x + 2, layout.logo.y + 2), '#F5EEDC')
    const eho = onFlyer(layout, row, row.image!)
    expectColor(out.at(eho.x + 2, eho.y + 2), '#F5EEDC')
    expectColor(out.at(...inside(layout.logo, 0.15, 0.5)), '#BE1E2D')
    expectColor(out.at(...inside(eho, 0.3, 0.5)), '#231F1F')
    expectColor(out.at(...inside(eho, 0.5, 0.5)), '#FFFFFF')
  })

  it('uses white footer text and keeps image cards on a dark flyer', () => {
    const whiteLogo = svgPngBase64(
      400,
      120,
      '<rect width="400" height="120" fill="#FFFFFF"/><rect x="130" y="40" width="240" height="40" fill="#231F1F"/>'
    )
    const whiteEho = svgPngBase64(
      200,
      200,
      '<rect width="200" height="200" fill="#FFFFFF"/><rect x="40" y="40" width="120" height="120" fill="#231F1F"/>'
    )
    const { image, layout, row, blend } = stampAiFlyerComplianceAssets(
      fakeAiFlyer('#0B1F3A'),
      stampAssets({ image: whiteEho }, whiteLogo)
    )
    const out = decodePixels(image.base64)
    expect(blend.logo.knockOut).toBeNull()
    expectColor(out.at(layout.logo.x + 2, layout.logo.y + 2), '#FFFFFF')
    expect(blend.footerTextColor).toBe('#FFFFFF')
    expect(blend.footerImage?.fill).toEqual([255, 255, 255])
    expect(coverage(out, onFlyer(layout, row, labelRect(row)), '#FFFFFF')).toBeGreaterThan(0.02)
  })

  it('keeps 16px above and below the footer row and centers it left/right', () => {
    const { layout } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets())
    const band = layout.footerBand
    const footer = layout.footer
    expect(footer.y - band.y).toBe(16)
    expect(band.y + band.height - (footer.y + footer.height)).toBe(16)
    expect(Math.abs(footer.x - (band.width - (footer.x + footer.width)))).toBeLessThanOrEqual(1)
  })

  it('shrinks the font for a long label but never below the readable minimum', () => {
    const long = Array.from({ length: 12 }, () => FOOTER_LABEL).join(' ')
    const { row: short } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets())
    const { row } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets({ label: long.slice(0, 800) }))
    expect(row.fontSize).toBeLessThan(short.fontSize)
    expect(row.fontSize).toBeGreaterThanOrEqual(1088 * 0.0095 - 0.01)
  })

  it('lays out label-only and NMLS-only footers', () => {
    const labelOnly = stampAiFlyerComplianceAssets(
      fakeAiFlyer(),
      stampAssets({ image: null, nmls: '' })
    ).row
    expect(labelOnly.image).toBeNull()
    expect(labelOnly.label.x).toBe(0)
    expect(labelOnly.nmls.lines).toEqual([])

    const nmlsOnly = stampAiFlyerComplianceAssets(
      fakeAiFlyer(),
      stampAssets({ image: null, label: '' })
    ).row
    expect(nmlsOnly.label.lines).toEqual([])
    expect(nmlsOnly.nmls.lines).toHaveLength(3)
  })

  it.each([
    ['top-right', (l: AiFlyerStampRect) => l.x + l.width > 1088 * 0.9 && l.y < 1360 * 0.15],
    ['middle-center', (l: AiFlyerStampRect) => Math.abs(l.x + l.width / 2 - 544) <= 1 && l.y > 1360 * 0.3],
    ['bottom-center', (l: AiFlyerStampRect) => Math.abs(l.x + l.width / 2 - 544) <= 1 && l.y > 1360 * 0.7]
  ] as const)('stamps the exact logo at %s', (position, isPlaced) => {
    const { image, layout } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets(), {
      logoPosition: position
    })
    expect(layout.logoPosition).toBe(position)
    expect(isPlaced(layout.logo)).toBe(true)
    expect(layout.logoPlate.y + layout.logoPlate.height).toBeLessThan(layout.footerBand.y)
    const out = decodePixels(image.base64)
    expectColor(out.at(...inside(layout.logo, 0.25, 0.5)), '#1F3A93')
    expectColor(out.at(...inside(layout.logo, 0.75, 0.5)), '#F28C28')
  })

  it('flag on: logo position comes from the prompt and the old logo is hidden on revise', async () => {
    const guidelines = guidelinesFromUploads()
    const create = await resolveAiFlyerComplianceStampPlan({
      guidelines,
      allowComplianceAssets: true,
      prompt: 'Loan promo. Put the logo on the right.'
    })
    expect(create.logoPosition).toBe('top-right')
    expect(create.reservedZones!.logoArea.label).toBe('top-right corner')
    expect(create.reservedZones!.logoArea.leftPct).toBeGreaterThan(40)
    expect(create.reservedZones!.logoArea.rightPct).toBeGreaterThanOrEqual(99)

    const created = create.finalize(fakeAiFlyer())
    const revise = await resolveAiFlyerComplianceStampPlan({
      guidelines,
      allowComplianceAssets: true,
      prompt: 'Move the logo to the bottom',
      previousLogoPosition: create.logoPosition
    })
    expect(revise.logoPosition).toBe('bottom-center')

    const cleaned = revise.prepareCurrentFlyerReference({
      base64: created.base64,
      mime: 'image/png',
      fileName: 'current.png',
      dataUrl: `data:image/png;base64,${created.base64}`
    })
    const { layout: oldLayout } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets(), {
      logoPosition: 'top-right'
    })
    const pixels = decodePixels(cleaned.base64)
    expectColor(pixels.at(...inside(oldLayout.logo, 0.25, 0.5)), '#F5EEDC')
    expectColor(pixels.at(...inside(oldLayout.logo, 0.75, 0.5)), '#F5EEDC')
    expect(cleaned.dataUrl.startsWith('data:image/png;base64,')).toBe(true)
  })

  it('shrinks the logo so AI text just under it stays fully visible', () => {
    const { layout: clean } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets())
    const textTop = clean.logoPlate.y + clean.logoPlate.height - 20
    const subtitle = `<rect x="40" y="${textTop}" width="520" height="24" fill="#7A7A7A"/>`
    const { image, layout, artScale } = stampAiFlyerComplianceAssets(
      fakeAiFlyer('#F5EEDC', subtitle),
      stampAssets()
    )
    expect(artScale).toBe(1)
    expect(layout.logo.height).toBeLessThan(clean.logo.height)
    expect(layout.logoPlate.y + layout.logoPlate.height).toBeLessThan(textTop)
    const out = decodePixels(image.base64)
    expectColor(out.at(300, textTop + 2), '#7A7A7A')
    expectColor(out.at(...inside(layout.logo, 0.75, 0.5)), '#F28C28')
  })

  it('moves the artwork below the logo when the AI drew a headline inside the logo area', () => {
    const headline = '<rect x="40" y="60" width="600" height="90" fill="#B3262E"/>'
    const { image, layout, artScale } = stampAiFlyerComplianceAssets(
      fakeAiFlyer('#F5EEDC', headline),
      stampAssets()
    )
    expect(artScale).toBeLessThan(1)
    expect(artScale).toBeGreaterThanOrEqual(0.75)
    const band = layout.footerBand.y
    const movedTop = band - (band - 60) * artScale
    expect(layout.logoPlate.y + layout.logoPlate.height).toBeLessThan(movedTop)
    const out = decodePixels(image.base64)
    expectColor(out.at(300, movedTop + 10), '#B3262E')
    expectColor(out.at(...inside(layout.logo, 0.25, 0.5)), '#1F3A93')
  })

  it('stamps the same AI image identically every time (no drift)', () => {
    const assets = stampAssets()
    const first = stampAiFlyerComplianceAssets(fakeAiFlyer(), assets)
    const second = stampAiFlyerComplianceAssets(fakeAiFlyer(), assets)
    expect(second.layout).toEqual(first.layout)
    expect(second.row).toEqual(first.row)

    const a = decodePixels(first.image.base64)
    const b = decodePixels(second.image.base64)
    for (const rect of [first.layout.logo, first.layout.footer]) {
      for (let fy = 0.05; fy < 1; fy += 0.15) {
        for (let fx = 0.02; fx < 1; fx += 0.06) {
          expect(b.at(...inside(rect, fx, fy))).toEqual(a.at(...inside(rect, fx, fy)))
        }
      }
    }
  })

  it('flag on: keeps assets away from the AI, reserves zones, and stamps on finalize', async () => {
    const guidelines = guidelinesFromUploads()
    const plan = await resolveAiFlyerComplianceStampPlan({
      guidelines,
      allowComplianceAssets: true
    })

    expect(plan.brandAssetRefs).toHaveLength(0)
    expect(plan.reservedZones).not.toBeNull()
    expect(plan.reservedZones!.footerHeightPct).toBeGreaterThan(0)

    for (const prompt of [
      buildAiFlyerGeneratePrompt({
        flyerName: 'Spring rate sheet',
        userPrompt: 'Clean wholesale promo',
        brandGuidelines: guidelines,
        reservedZones: plan.reservedZones
      }),
      buildAiFlyerRevisePrompt({
        flyerName: 'Spring rate sheet',
        userPrompt: 'Tighten the headline',
        brandGuidelines: guidelines,
        reservedZones: plan.reservedZones
      })
    ]) {
      expect(prompt).toContain('LOGO AREA (top-left corner)')
      expect(prompt).toContain('BOTTOM FOOTER AREA')
      expect(prompt).toContain('Sistar Mortgage')
      expect(prompt).not.toContain('NMLS#: 68434')
      expect(prompt).not.toContain('not a commitment to lend')
      expect(prompt).not.toContain('Brand logo: use the attached')
      expect(prompt).not.toContain('Mandatory compliance wording')
    }

    const stamped = decodePixels(plan.finalize(fakeAiFlyer()).base64)
    const { layout, row } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets())
    expectColor(stamped.at(...inside(layout.logo, 0.75, 0.5)), '#F28C28')
    expectColor(stamped.at(...inside(onFlyer(layout, row, row.image!), 0.75, 0.5)), '#8E24AA')
  })

  it('flag on: blocks generate when the footer is empty', async () => {
    await expect(
      resolveAiFlyerComplianceStampPlan({
        guidelines: guidelinesFromUploads({ footer: false }),
        allowComplianceAssets: true
      })
    ).rejects.toMatchObject({ statusCode: 400, message: AI_FLYER_COMPLIANCE_ASSETS_MISSING_MESSAGE })
  })

  it('flag off: attaches only the logo reference and leaves the image untouched', async () => {
    const plan = await resolveAiFlyerComplianceStampPlan({
      guidelines: guidelinesFromUploads(),
      allowComplianceAssets: false
    })
    expect(plan.brandAssetRefs).toHaveLength(1)
    expect(plan.brandAssetRefs[0]?.base64).toBe(LOGO_BASE64)
    expect(plan.reservedZones).toBeNull()
    const generated = fakeAiFlyer()
    expect(plan.finalize(generated)).toBe(generated)
  })
})
