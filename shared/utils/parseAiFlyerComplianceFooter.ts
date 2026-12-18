import {
  AI_FLYER_BRAND_FOOTER_NMLS_MAX_LENGTH,
  AI_FLYER_BRAND_FOOTER_TEXT_MAX_LENGTH
} from '../constants/aiFlyerBrandGuidelines'
import { splitAiFlyerFooterNmlsLines } from './aiFlyerComplianceFooterRow'
import { parseAiFlyerBrandLogo, type AiFlyerBrandLogo } from './parseAiFlyerBrandLogo'

/** Compliance footer row: image (left), label (middle), NMLS lines (right). */
export type AiFlyerComplianceFooter = {
  image: AiFlyerBrandLogo | null
  label: string
  nmls: string
}

export function emptyAiFlyerComplianceFooter(): AiFlyerComplianceFooter {
  return { image: null, label: '', nmls: '' }
}

export function parseAiFlyerComplianceFooter(raw: unknown): AiFlyerComplianceFooter {
  if (!raw || typeof raw !== 'object') return emptyAiFlyerComplianceFooter()
  const obj = raw as Record<string, unknown>
  const label =
    typeof obj.label === 'string'
      ? obj.label.replace(/\r\n/g, '\n').trim().slice(0, AI_FLYER_BRAND_FOOTER_TEXT_MAX_LENGTH)
      : ''
  const nmls =
    typeof obj.nmls === 'string'
      ? splitAiFlyerFooterNmlsLines(obj.nmls.slice(0, AI_FLYER_BRAND_FOOTER_NMLS_MAX_LENGTH)).join('\n')
      : ''
  return { image: parseAiFlyerBrandLogo(obj.image), label, nmls }
}
