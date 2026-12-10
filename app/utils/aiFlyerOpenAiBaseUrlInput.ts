import {
  normalizeAiFlyerOpenAiBaseUrl,
  parseAiFlyerOpenAiBaseUrl
} from '~~/shared/constants/aiFlyerOpenAiBaseUrl'

/** Value the admin field starts with: the saved URL, or the prefilled global default. */
export function savedAiFlyerOpenAiBaseUrl(saved: string | null | undefined): string {
  return parseAiFlyerOpenAiBaseUrl(saved)
}

/** Blank is allowed (saves as the default); otherwise it must be an https OpenAI URL. */
export function isAiFlyerOpenAiBaseUrlInputValid(input: string): boolean {
  return !input.trim() || normalizeAiFlyerOpenAiBaseUrl(input) !== null
}
