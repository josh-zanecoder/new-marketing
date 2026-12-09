import type { AiFlyerBrandGuidelines } from './parseAiFlyerBrandGuidelines'
import { isAiFlyerBrandGuidelinesConfigured } from './parseAiFlyerBrandGuidelines'

/**
 * Builds the brand/compliance block injected into AI flyer prompts.
 * Empty when the tenant has no guidelines configured.
 */
export function buildAiFlyerBrandPromptSection(
  guidelines: AiFlyerBrandGuidelines
): string {
  if (!isAiFlyerBrandGuidelinesConfigured(guidelines)) return ''

  const lines: string[] = ['Brand and compliance requirements (required):']

  if (guidelines.brandName) {
    lines.push(
      `- Brand name / company title: use “${guidelines.brandName}” clearly on the flyer; do not invent a different company name.`
    )
  }
  if (guidelines.logo) {
    lines.push(
      `- Brand logo: use the attached brand logo image (${guidelines.logo.fileName}); place it clearly on the flyer; do not invent a different logo.`
    )
  }
  if (guidelines.fonts.length) {
    lines.push(`- Fonts only: ${guidelines.fonts.join(', ')}`)
  }
  if (guidelines.colors.primary.length) {
    lines.push(`- Primary brand colors only: ${guidelines.colors.primary.join(', ')}`)
  }
  if (guidelines.colors.secondary.length) {
    lines.push(
      `- Secondary brand colors only: ${guidelines.colors.secondary.join(', ')}`
    )
  }
  if (guidelines.colorNotes) {
    lines.push(`- Color usage notes: ${guidelines.colorNotes}`)
  }
  if (guidelines.complianceWording) {
    lines.push('- Mandatory compliance wording (include on the flyer):')
    lines.push(guidelines.complianceWording)
  }
  if (guidelines.referenceFlyerIds.length) {
    lines.push(
      `- Match style of reference flyer ids: ${guidelines.referenceFlyerIds.join(', ')}`
    )
  }

  return lines.join('\n')
}
