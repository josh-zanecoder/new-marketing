import type { AiFlyerComplianceReservedZones } from './aiFlyerComplianceStampLayout'
import type { AiFlyerBrandGuidelines } from './parseAiFlyerBrandGuidelines'
import { isAiFlyerBrandGuidelinesConfigured } from './parseAiFlyerBrandGuidelines'

/** Prompt lines for flyers whose logo and footer are stamped after generation. */
export function buildAiFlyerReservedZonesPromptLines(
  zones: AiFlyerComplianceReservedZones
): string[] {
  const area = zones.logoArea
  const clearOfLogo =
    area.topPct === 0
      ? ` Start the headline and every other element in this column below ${area.bottomPct}% of the height.`
      : area.bottomPct === 100
        ? ` End every element in this column above ${area.topPct}% of the height.`
        : ''
  return [
    'Reserved areas (required — the official logo and compliance footer are placed there automatically after generation):',
    `- LOGO AREA (${area.label}): leave the rectangle from ${area.leftPct}% to ${area.rightPct}% of the width and ${area.topPct}% to ${area.bottomPct}% of the height completely empty. Keep it a plain, light, solid background that continues the flyer's design (no photo, pattern, or busy gradient there). Nothing may enter, touch, or sit behind this rectangle — not the headline, not oversized, cropped, or partly hidden words, not the brand name, not shapes or icons.${clearOfLogo} Any logo placement in the request is already handled by this area; design the rest of the layout around it.`,
    `- BOTTOM FOOTER AREA: leave the bottom ${zones.footerHeightPct}% of the height across the full width free of text, logos, icons, and important imagery. Keep it a plain, light, solid background that continues the flyer's design (no photo, pattern, or busy gradient there). Run the main design right down to the top of this area with no extra empty margin, spacer, or divider above it.`,
    '- Do not draw any company logo, logo mark, wordmark, tagline lockup, Equal Housing logo, NMLS number, state license, disclaimer, or watermark anywhere on the flyer.'
  ]
}

/**
 * Builds the brand/compliance block injected into AI flyer prompts.
 * Empty when the tenant has no guidelines configured.
 */
export function buildAiFlyerBrandPromptSection(
  guidelines: AiFlyerBrandGuidelines,
  reservedZones?: AiFlyerComplianceReservedZones | null
): string {
  if (!isAiFlyerBrandGuidelinesConfigured(guidelines)) return ''

  const stamped = Boolean(reservedZones)
  const lines: string[] = ['Brand and compliance requirements (required):']

  if (guidelines.brandName) {
    lines.push(
      stamped
        ? `- Brand name: the company is “${guidelines.brandName}”. You may mention it in body copy, but do not render it as a logo or header wordmark; do not invent a different company name.`
        : `- Brand name / company title: use “${guidelines.brandName}” clearly on the flyer; do not invent a different company name.`
    )
  }
  if (guidelines.logo && !stamped) {
    lines.push(
      `- Brand logo: use the attached brand logo image (${guidelines.logo.fileName}); place it clearly on the flyer; do not invent a different logo.`
    )
  }
  if (guidelines.fonts.length) {
    lines.push(`- Fonts only: ${guidelines.fonts.join(', ')}`)
  }
  if (guidelines.complianceWording && !stamped) {
    lines.push('- Mandatory compliance wording (include on the flyer):')
    lines.push(guidelines.complianceWording)
  }
  if (guidelines.referenceFlyerIds.length) {
    lines.push(
      `- Match style of reference flyer ids: ${guidelines.referenceFlyerIds.join(', ')}`
    )
  }

  return lines.length > 1 ? lines.join('\n') : ''
}
