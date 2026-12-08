import { FLYER_SOURCE_AI, parseFlyerSource } from '../constants/flyerSource'
import { isFlyerImageMime } from './flyerUpload'

/** True when a library flyer can open “Revise with AI”. */
export function canReviseAiFlyer(flyer: {
  source?: string | null
  contentType?: string | null
}): boolean {
  if (parseFlyerSource(flyer.source) !== FLYER_SOURCE_AI) return false
  return isFlyerImageMime(String(flyer.contentType || ''))
}
