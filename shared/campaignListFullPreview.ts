import {
  applyLoEmailSignatureToCampaignPreviewHtml,
  type CampaignPreviewLoSender
} from './campaignEmailPreviewLoSignature'
import { mergeMustacheTemplate } from './utils/emailTemplateMerge'

/** Campaign list card action + modal copy. */
export const CAMPAIGN_LIST_FULL_PREVIEW_ACTION_TITLE = 'Full preview'
export const CAMPAIGN_LIST_FULL_PREVIEW_ARIA_LABEL = 'Full email preview'
export const CAMPAIGN_LIST_FULL_PREVIEW_EMPTY =
  'This campaign has no email content to preview.'
export const CAMPAIGN_LIST_FULL_PREVIEW_LOAD_ERROR =
  'Could not load campaign preview. Try again.'
export const CAMPAIGN_LIST_FULL_PREVIEW_FALLBACK_NAME = 'Campaign'
export const CAMPAIGN_LIST_FULL_PREVIEW_LOG_TAG = '[campaignListFullPreview]'

export type CampaignListFullPreviewSource = {
  name?: string | null
  subject?: string | null
  previewText?: string | null
  templateHtml?: string | null
}

export type CampaignListFullPreviewLoSignature = {
  /** Admin Marketing LO email signature permission. */
  enabled: boolean
  templateHtml?: string | null
  sender?: CampaignPreviewLoSender | null
}

export type CampaignListFullPreviewContent = {
  name: string
  subject: string
  html: string
  previewText: string
  hasHtml: boolean
}

/**
 * Build read-only list preview fields from campaign detail + merge context.
 * Optionally appends the LO signature when the admin permission is on.
 * Does not mutate the source campaign.
 */
export function buildCampaignListFullPreviewContent(
  source: CampaignListFullPreviewSource,
  mergeRoot: Record<string, unknown> = {},
  loSignature?: CampaignListFullPreviewLoSignature | null
): CampaignListFullPreviewContent {
  const rawHtml = String(source.templateHtml ?? '').trim()
  const rawSubject = String(source.subject ?? '').trim()
  const rawPreviewText = String(source.previewText ?? '').trim()
  const name =
    String(source.name ?? '').trim() || CAMPAIGN_LIST_FULL_PREVIEW_FALLBACK_NAME

  const mergedHtml = rawHtml ? mergeMustacheTemplate(rawHtml, mergeRoot) : ''
  const html = applyLoEmailSignatureToCampaignPreviewHtml({
    html: mergedHtml,
    enabled: loSignature?.enabled === true,
    templateHtml: loSignature?.templateHtml,
    mergeRoot,
    sender: loSignature?.sender
  })

  return {
    name,
    subject: rawSubject ? mergeMustacheTemplate(rawSubject, mergeRoot) : '',
    html,
    previewText: rawPreviewText ? mergeMustacheTemplate(rawPreviewText, mergeRoot) : '',
    hasHtml: Boolean(rawHtml)
  }
}
