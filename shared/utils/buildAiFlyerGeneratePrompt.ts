import { AI_FLYER_STANDARD_FORMAT_PROMPT_LINE } from '../constants/aiFlyerFormat'
import type { AiFlyerBrandGuidelines } from './parseAiFlyerBrandGuidelines'
import { buildAiFlyerBrandPromptSection } from './buildAiFlyerBrandPromptSection'

export type BuildAiFlyerGeneratePromptInput = {
  userPrompt: string
  flyerName: string
  brandGuidelines: AiFlyerBrandGuidelines
  referenceFileNames?: string[]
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
    'Do not invent logos or claims that are not in the brand or compliance text.'
  ]

  const brand = buildAiFlyerBrandPromptSection(input.brandGuidelines)
  if (brand) parts.push(brand)

  const refs = (input.referenceFileNames ?? []).map((n) => n.trim()).filter(Boolean)
  if (refs.length) {
    parts.push(
      `Match the style and layout of the attached reference flyer(s): ${refs.join(', ')}.`
    )
  }

  parts.push('User request:')
  parts.push(input.userPrompt.trim())

  return parts.join('\n\n')
}
