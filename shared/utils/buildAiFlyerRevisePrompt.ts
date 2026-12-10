import { AI_FLYER_STANDARD_FORMAT_PROMPT_LINE } from '../constants/aiFlyerFormat'
import type { AiFlyerBrandGuidelines } from './parseAiFlyerBrandGuidelines'
import { buildAiFlyerBrandPromptSection } from './buildAiFlyerBrandPromptSection'

export type BuildAiFlyerRevisePromptInput = {
  userPrompt: string
  flyerName: string
  brandGuidelines: AiFlyerBrandGuidelines
}

/** Prompt for revising an existing AI flyer image (current flyer attached as reference). */
export function buildAiFlyerRevisePrompt(input: BuildAiFlyerRevisePromptInput): string {
  const parts: string[] = [
    'Revise the attached marketing flyer image. Keep the overall product as a single printable flyer.',
    AI_FLYER_STANDARD_FORMAT_PROMPT_LINE,
    `Flyer title / name: ${input.flyerName.trim() || 'Marketing flyer'}`,
    'Use the attached current flyer as the base. Apply only the requested changes; preserve layout structure where the user does not ask to change it.',
    'Do not invent logos or claims that are not in the brand or compliance text.'
  ]

  const brand = buildAiFlyerBrandPromptSection(input.brandGuidelines)
  if (brand) parts.push(brand)

  parts.push('Revision request:')
  parts.push(input.userPrompt.trim())

  return parts.join('\n\n')
}
