import { Resvg } from '@resvg/resvg-js'
import { describe, expect, it } from 'vitest'
import { AI_FLYER_COMPLIANCE_ASSETS_MISSING_MESSAGE } from '~~/shared/constants/aiFlyerComplianceAssetsCopy'
import type { AiFlyerStampRect } from '~~/shared/utils/aiFlyerComplianceStampLayout'
import { buildAiFlyerGeneratePrompt } from '~~/shared/utils/buildAiFlyerGeneratePrompt'
import { buildAiFlyerRevisePrompt } from '~~/shared/utils/buildAiFlyerRevisePrompt'
import { parseAiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'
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
/** Footer: three blocks standing in for Equal Housing / NMLS / disclaimer (1000×80). */
const FOOTER_BASE64 = svgPngBase64(
  1000,
  80,
  '<rect width="200" height="80" fill="#111111"/><rect x="200" width="400" height="80" fill="#2E7D32"/><rect x="600" width="400" height="80" fill="#8E24AA"/>'
)

/** Fake AI output at the OpenAI size, with a made-up logo and a stray watermark. */
function fakeAiFlyer(): AiFlyerGeneratedImage {
  const base64 = svgPngBase64(
    1088,
    1360,
    [
      '<rect width="1088" height="1360" fill="#F5EEDC"/>',
      '<rect x="30" y="30" width="420" height="140" fill="#FF0000"/>',
      '<rect x="400" y="1300" width="280" height="50" fill="#00FFFF"/>',
      '<rect x="300" y="600" width="480" height="200" fill="#123456"/>'
    ].join('')
  )
  return { mime: 'image/png', base64, provider: 'openai', model: 'gpt-image-1' }
}

function decodePixels(base64: string) {
  const size = readAiFlyerRasterSize(Buffer.from(base64, 'base64'))!
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}"><image width="${size.width}" height="${size.height}" href="data:image/png;base64,${base64}"/></svg>`
  const rendered = new Resvg(svg).render()
  return {
    width: rendered.width,
    height: rendered.height,
    at(x: number, y: number): Rgb {
      const i = (Math.round(y) * rendered.width + Math.round(x)) * 4
      return [rendered.pixels[i]!, rendered.pixels[i + 1]!, rendered.pixels[i + 2]!]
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

const COMPLIANCE_WORDING = [
  'Corporate NMLS#: 68434',
  'AZ License#: BK-0945946',
  'CA License#: 603F241'
].join('\n')

function guidelinesFromUploads(opts: { footer?: boolean } = {}) {
  return parseAiFlyerBrandGuidelines({
    brandName: 'Sistar Mortgage',
    complianceWording: COMPLIANCE_WORDING,
    logo: {
      dataUrl: `data:image/png;base64,${LOGO_BASE64}`,
      fileName: 'sistar-logo.png',
      mime: 'image/png'
    },
    ...(opts.footer === false
      ? {}
      : {
          footer: {
            dataUrl: `data:image/png;base64,${FOOTER_BASE64}`,
            fileName: 'sistar-compliance-footer.png',
            mime: 'image/png'
          }
        })
  })
}

function stampAssets() {
  return prepareAiFlyerComplianceStampAssets({
    logo: { base64: LOGO_BASE64, mime: 'image/png', fileName: 'l.png', dataUrl: '' },
    footer: { base64: FOOTER_BASE64, mime: 'image/png', fileName: 'f.png', dataUrl: '' }
  })!
}

describe('AI flyer regenerate with stamped logo + footer accuracy', () => {
  it('stamps the exact uploaded logo and footer pixels over AI output', () => {
    const { image, layout } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets())
    const out = decodePixels(image.base64)

    expect(image.mime).toBe('image/png')
    expect(out.width).toBe(1088)
    expect(out.height).toBe(1360)

    // Logo keeps its 400:120 aspect and both halves land exactly.
    expect(layout.logo.width / layout.logo.height).toBeCloseTo(400 / 120, 1)
    expectColor(out.at(...inside(layout.logo, 0.25, 0.5)), '#1F3A93')
    expectColor(out.at(...inside(layout.logo, 0.75, 0.5)), '#F28C28')

    // Footer spans the bottom band with every block (Equal Housing / NMLS / disclaimer stand-ins).
    expect(layout.footerBand.y + layout.footerBand.height).toBe(1360)
    expect(layout.footerBand.width).toBe(1088)
    expectColor(out.at(...inside(layout.footer, 0.1, 0.5)), '#111111')
    expectColor(out.at(...inside(layout.footer, 0.4, 0.5)), '#2E7D32')
    expectColor(out.at(...inside(layout.footer, 0.8, 0.5)), '#8E24AA')

    // Stray AI watermark inside the footer band is covered with the flyer's own color.
    expectColor(out.at(410, layout.footerBand.y + 2), '#F5EEDC')
    // Logo card is the flyer color too (no white box).
    expectColor(out.at(layout.logo.x - 3, layout.logo.y + layout.logo.height / 2), '#F5EEDC')

    // AI artwork outside the reserved zones stays untouched.
    expectColor(out.at(540, 700), '#123456')
    expectColor(out.at(900, 400), '#F5EEDC')
  })

  it('drops white upload backgrounds so logo and footer blend into the flyer', () => {
    const whiteLogo = svgPngBase64(
      400,
      120,
      '<rect width="400" height="120" fill="#FFFFFF"/><circle cx="60" cy="60" r="45" fill="#BE1E2D"/><rect x="130" y="40" width="240" height="40" fill="#231F1F"/>'
    )
    const whiteFooter = svgPngBase64(
      1000,
      80,
      '<rect width="1000" height="80" fill="#FFFFFF"/><rect x="10" y="10" width="60" height="60" fill="#231F1F"/><rect x="30" y="30" width="20" height="20" fill="#FFFFFF"/><rect x="100" y="30" width="800" height="20" fill="#231F1F"/>'
    )
    const assets = prepareAiFlyerComplianceStampAssets({
      logo: { base64: whiteLogo, mime: 'image/png', fileName: 'l.png', dataUrl: '' },
      footer: { base64: whiteFooter, mime: 'image/png', fileName: 'f.png', dataUrl: '' }
    })!
    const { image, layout, blend } = stampAiFlyerComplianceAssets(fakeAiFlyer(), assets)
    const out = decodePixels(image.base64)

    expect(blend.logo.knockOut).not.toBeNull()
    expect(blend.footer.knockOut).not.toBeNull()
    // Former white corners now show the flyer cream.
    expectColor(out.at(layout.logo.x + 2, layout.logo.y + 2), '#F5EEDC')
    expectColor(out.at(layout.footer.x + layout.footer.width - 3, layout.footer.y + 3), '#F5EEDC')
    // Artwork is untouched, including the white inside the enclosed mark.
    expectColor(out.at(...inside(layout.logo, 0.15, 0.5)), '#BE1E2D')
    expectColor(out.at(...inside(layout.logo, 0.6, 0.5)), '#231F1F')
    expectColor(out.at(...inside(layout.footer, 0.04, 0.5)), '#FFFFFF')
    expectColor(out.at(...inside(layout.footer, 0.5, 0.5)), '#231F1F')
  })

  it('keeps a white card when the flyer is too dark for a white-background logo', () => {
    const darkFlyer = svgPngBase64(1088, 1360, '<rect width="1088" height="1360" fill="#0B1F3A"/>')
    const whiteLogo = svgPngBase64(
      400,
      120,
      '<rect width="400" height="120" fill="#FFFFFF"/><rect x="130" y="40" width="240" height="40" fill="#231F1F"/>'
    )
    const assets = prepareAiFlyerComplianceStampAssets({
      logo: { base64: whiteLogo, mime: 'image/png', fileName: 'l.png', dataUrl: '' },
      footer: { base64: FOOTER_BASE64, mime: 'image/png', fileName: 'f.png', dataUrl: '' }
    })!
    const { image, layout, blend } = stampAiFlyerComplianceAssets(
      { mime: 'image/png', base64: darkFlyer, provider: 'openai', model: 'gpt-image-1' },
      assets
    )
    expect(blend.logo.knockOut).toBeNull()
    expectColor(decodePixels(image.base64).at(layout.logo.x + 2, layout.logo.y + 2), '#FFFFFF')
  })

  it('centers the footer left/right and keeps only a small gap above it', () => {
    const { layout } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets())
    const band = layout.footerBand
    const footer = layout.footer
    const top = footer.y - band.y
    const bottom = band.y + band.height - (footer.y + footer.height)
    const left = footer.x
    const right = band.width - (footer.x + footer.width)
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1)
    expect(top).toBe(16)
    expect(bottom).toBe(16)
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

  it('re-stamps identically on revise (no drift or stacking)', () => {
    const assets = stampAssets()
    const first = stampAiFlyerComplianceAssets(fakeAiFlyer(), assets)
    const second = stampAiFlyerComplianceAssets(first.image, assets)
    expect(second.layout).toEqual(first.layout)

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
      expect(prompt).not.toContain('Brand logo: use the attached')
      expect(prompt).not.toContain('Mandatory compliance wording')
    }

    const stamped = decodePixels(plan.finalize(fakeAiFlyer()).base64)
    const { layout } = stampAiFlyerComplianceAssets(fakeAiFlyer(), stampAssets())
    expectColor(stamped.at(...inside(layout.logo, 0.75, 0.5)), '#F28C28')
    expectColor(stamped.at(...inside(layout.footer, 0.4, 0.5)), '#2E7D32')
  })

  it('flag on: blocks generate when the footer is missing', async () => {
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
