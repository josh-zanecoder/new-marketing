import { AI_FLYER_STANDARD_FORMAT_PROMPT_LINE } from '../constants/aiFlyerFormat'
import type { AiFlyerComplianceReservedZones } from './aiFlyerComplianceStampLayout'
import type { AiFlyerBrandGuidelines } from './parseAiFlyerBrandGuidelines'
import {
  buildAiFlyerBrandPromptSection,
  buildAiFlyerReservedZonesPromptLines
} from './buildAiFlyerBrandPromptSection'
import {
  buildAiFlyerColorPalettePrompt,
  buildAiFlyerColorPaletteReminder
} from './buildAiFlyerColorPalettePrompt'

export type BuildAiFlyerRevisePromptInput = {
  userPrompt: string
  flyerName: string
  brandGuidelines: AiFlyerBrandGuidelines
  /** Set when the logo and footer are stamped after generation. */
  reservedZones?: AiFlyerComplianceReservedZones | null
}

/** Prompt for revising an existing AI flyer image (current flyer attached as reference). */
export function buildAiFlyerRevisePrompt(input: BuildAiFlyerRevisePromptInput): string {
  const parts: string[] = [
    'Revise the attached marketing flyer image. Keep the overall product as a single printable flyer.',
    AI_FLYER_STANDARD_FORMAT_PROMPT_LINE,
    `Flyer title / name: ${input.flyerName.trim() || 'Marketing flyer'}`,
    'Use the attached current flyer as the base. Apply only the requested changes; preserve layout structure where the user does not ask to change it.',
    input.reservedZones
      ? 'Do not invent logos, Equal Housing marks, NMLS numbers, state licenses, or disclaimer text. The official logo and compliance footer are re-applied after revision, so leave the logo card and footer band areas plain.'
      : 'Do not invent logos or claims that are not in the brand or compliance text.'
  ]

  const palette = buildAiFlyerColorPalettePrompt(input.brandGuidelines)
  if (palette) {
    parts.push(palette)
    parts.push(
      'If the current flyer uses colors outside the brand palette, recolor those elements to the brand palette while keeping the layout.'
    )
  }

  if (input.reservedZones) {
    parts.push(buildAiFlyerReservedZonesPromptLines(input.reservedZones).join('\n'))
  }

  const brand = buildAiFlyerBrandPromptSection(input.brandGuidelines, input.reservedZones)
  if (brand) parts.push(brand)

  parts.push('Revision request:')
  parts.push(input.userPrompt.trim())

  const reminder = buildAiFlyerColorPaletteReminder(input.brandGuidelines)
  if (reminder) parts.push(reminder)

  return parts.join('\n\n')
}
