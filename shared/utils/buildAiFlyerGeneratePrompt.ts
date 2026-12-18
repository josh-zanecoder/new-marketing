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

export type BuildAiFlyerGeneratePromptInput = {
  userPrompt: string
  flyerName: string
  brandGuidelines: AiFlyerBrandGuidelines
  referenceFileNames?: string[]
  /** Set when the logo and footer are stamped after generation. */
  reservedZones?: AiFlyerComplianceReservedZones | null
}

/** Full text prompt for provider image generation (brand + user request). */
export function buildAiFlyerGeneratePrompt(
  input: BuildAiFlyerGeneratePromptInput
): string {
  const parts: string[] = [
    'Create a professional mortgage marketing flyer as a single printable image.',
    AI_FLYER_STANDARD_FORMAT_PROMPT_LINE,
    `Flyer title / name: ${input.flyerName.trim() || 'Marketing flyer'}`,
    'Layout should be clean, high-contrast, and ready to print.',
    input.reservedZones
      ? 'Do not invent logos, Equal Housing marks, NMLS numbers, state licenses, or disclaimer text. The official logo and compliance footer are added after generation.'
      : 'Do not invent logos or claims that are not in the brand or compliance text.'
  ]

  const palette = buildAiFlyerColorPalettePrompt(input.brandGuidelines)
  if (palette) parts.push(palette)

  if (input.reservedZones) {
    parts.push(buildAiFlyerReservedZonesPromptLines(input.reservedZones).join('\n'))
  }

  const brand = buildAiFlyerBrandPromptSection(input.brandGuidelines, input.reservedZones)
  if (brand) parts.push(brand)

  const refs = (input.referenceFileNames ?? []).map((n) => n.trim()).filter(Boolean)
  if (refs.length) {
    parts.push(
      palette
        ? `Match the layout and composition of the attached reference flyer(s): ${refs.join(', ')}. Use the brand color palette above instead of the reference colors.`
        : `Match the style and layout of the attached reference flyer(s): ${refs.join(', ')}.`
    )
  }

  parts.push('User request:')
  parts.push(input.userPrompt.trim())

  const reminder = buildAiFlyerColorPaletteReminder(input.brandGuidelines)
  if (reminder) parts.push(reminder)

  return parts.join('\n\n')
}
