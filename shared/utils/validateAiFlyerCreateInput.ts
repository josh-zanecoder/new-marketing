import {
  AI_FLYER_CREATE_NO_KEY_MESSAGE,
  AI_FLYER_CREATE_PROMPT_MAX_LENGTH,
  AI_FLYER_CREATE_PROMPT_REQUIRED_MESSAGE
} from '../constants/aiFlyerCreateCopy'
import { FLYER_NAME_MAX_LENGTH } from '../constants/flyerCategory'
import { normalizeFlyerName } from './normalizeFlyerName'

export type AiFlyerCreateInput = {
  flyerName: string
  prompt: string
  apiKeyConfigured: boolean
}

export type AiFlyerCreateValidation =
  | { ok: true; name: string; prompt: string }
  | { ok: false; message: string }

/** Pure validation for Create with AI modal submit. */
export function validateAiFlyerCreateInput(
  input: AiFlyerCreateInput
): AiFlyerCreateValidation {
  if (!input.apiKeyConfigured) {
    return { ok: false, message: AI_FLYER_CREATE_NO_KEY_MESSAGE }
  }
  const prompt = input.prompt.trim().slice(0, AI_FLYER_CREATE_PROMPT_MAX_LENGTH)
  if (!prompt) {
    return { ok: false, message: AI_FLYER_CREATE_PROMPT_REQUIRED_MESSAGE }
  }
  const name = normalizeFlyerName(input.flyerName).slice(0, FLYER_NAME_MAX_LENGTH)
  if (!name) {
    return { ok: false, message: 'Enter a flyer name.' }
  }
  return { ok: true, name, prompt }
}
