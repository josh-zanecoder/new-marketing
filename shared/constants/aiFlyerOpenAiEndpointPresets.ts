import { AI_FLYER_OPENAI_DEFAULT_BASE_URL } from './aiFlyerOpenAiBaseUrl'

/**
 * OpenAI API endpoints (global + data-residency regions) offered in the superadmin picker.
 * Source: https://developers.openai.com/api/docs/guides/data-residency — the project's region
 * is fixed at creation, and its key only works on that region's host.
 */

export type AiFlyerOpenAiEndpointPreset = {
  id: string
  label: string
  baseUrl: string
  /** False = regional storage only; inference may run outside the region. */
  regionalProcessing: boolean
  /** Extra OpenAI access step, shown under the picker. */
  accessNote?: string
}

export const AI_FLYER_OPENAI_ENDPOINT_CUSTOM = 'custom' as const

export const AI_FLYER_OPENAI_ENDPOINT_CUSTOM_LABEL = 'Custom URL…' as const

export const AI_FLYER_OPENAI_ENDPOINT_STORAGE_ONLY_NOTE =
  'Regional storage only — OpenAI may run generation outside this region.' as const

export const AI_FLYER_OPENAI_ENDPOINT_PICKER_LABEL = 'Endpoint region' as const

export const AI_FLYER_OPENAI_ENDPOINT_PRESETS: ReadonlyArray<AiFlyerOpenAiEndpointPreset> = [
  { id: 'global', label: 'Global', baseUrl: AI_FLYER_OPENAI_DEFAULT_BASE_URL, regionalProcessing: true },
  { id: 'us', label: 'United States', baseUrl: 'https://us.api.openai.com/v1', regionalProcessing: true },
  { id: 'eu', label: 'Europe (EEA + Switzerland)', baseUrl: 'https://eu.api.openai.com/v1', regionalProcessing: true },
  { id: 'au', label: 'Australia', baseUrl: 'https://au.api.openai.com/v1', regionalProcessing: true },
  { id: 'jp', label: 'Japan', baseUrl: 'https://jp.api.openai.com/v1', regionalProcessing: true },
  { id: 'in', label: 'India', baseUrl: 'https://in.api.openai.com/v1', regionalProcessing: true },
  {
    id: 'ae',
    label: 'United Arab Emirates',
    baseUrl: 'https://ae.api.openai.com/v1',
    regionalProcessing: true,
    accessNote: 'Contact OpenAI sales to access this region.'
  },
  { id: 'ca', label: 'Canada', baseUrl: 'https://ca.api.openai.com/v1', regionalProcessing: false },
  { id: 'sg', label: 'Singapore', baseUrl: 'https://sg.api.openai.com/v1', regionalProcessing: false },
  { id: 'kr', label: 'South Korea', baseUrl: 'https://kr.api.openai.com/v1', regionalProcessing: false },
  { id: 'gb', label: 'United Kingdom', baseUrl: 'https://gb.api.openai.com/v1', regionalProcessing: false }
]

/** "United States — us.api.openai.com". */
export function aiFlyerOpenAiEndpointOptionLabel(preset: AiFlyerOpenAiEndpointPreset): string {
  return `${preset.label} — ${new URL(preset.baseUrl).host}`
}

/** Preset whose base URL matches (trailing slash / case-insensitive host), else null. */
export function findAiFlyerOpenAiEndpointPreset(baseUrl: string): AiFlyerOpenAiEndpointPreset | null {
  const value = baseUrl.trim().replace(/\/+$/, '').toLowerCase()
  return AI_FLYER_OPENAI_ENDPOINT_PRESETS.find((p) => p.baseUrl.toLowerCase() === value) ?? null
}
