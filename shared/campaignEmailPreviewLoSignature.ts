import {
  appendLoEmailSignature,
  buildLoEmailSignatureProfile,
  htmlHasLoEmailSignature,
  type LoEmailSignatureProfile
} from './emailLoSignature'

export type CampaignPreviewLoSender = {
  name?: string | null
  email?: string | null
}

export type ApplyLoEmailSignatureToCampaignPreviewInput = {
  html: string
  /** Admin Marketing LO email signature permission (`allowTenantLoEmailSignature`). */
  enabled: boolean
  /** Tenant custom template HTML, or null/undefined for the default. */
  templateHtml?: string | null
  /** Merge root (uses `user.*` for LO phone / NMLS / name when present). */
  mergeRoot?: Record<string, unknown> | null
  /** Campaign From override (selected sender / default sender). */
  sender?: CampaignPreviewLoSender | null
}

function trimStr(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function userSnapshotFromMergeRoot(
  mergeRoot: Record<string, unknown> | null | undefined
): {
  firstName?: string
  lastName?: string
  email?: string
  phone?: string
  nmls?: string
} | undefined {
  const user = mergeRoot?.user
  if (!user || typeof user !== 'object' || Array.isArray(user)) return undefined
  const u = user as Record<string, unknown>
  const firstName = trimStr(u.firstName)
  const lastName = trimStr(u.lastName)
  const email = trimStr(u.email).toLowerCase()
  const phone = trimStr(u.phone)
  const nmls = trimStr(u.nmls)
  if (!firstName && !lastName && !email && !phone && !nmls) return undefined
  return {
    ...(firstName ? { firstName } : {}),
    ...(lastName ? { lastName } : {}),
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(nmls ? { nmls } : {})
  }
}

/** Build the LO signature profile used for campaign email previews. */
export function loEmailSignatureProfileForCampaignPreview(input: {
  mergeRoot?: Record<string, unknown> | null
  sender?: CampaignPreviewLoSender | null
}): LoEmailSignatureProfile | null {
  const lo = userSnapshotFromMergeRoot(input.mergeRoot)
  const senderName = trimStr(input.sender?.name)
  const senderEmail = trimStr(input.sender?.email).toLowerCase()
  return buildLoEmailSignatureProfile({
    sender: {
      ...(senderName ? { name: senderName } : {}),
      ...(senderEmail.includes('@') ? { email: senderEmail } : {})
    },
    lo
  })
}

/**
 * Append the LO email signature for campaign previews / full preview / send confirm.
 * When `enabled` is false (permission off), returns the HTML unchanged — never appends.
 */
export function applyLoEmailSignatureToCampaignPreviewHtml(
  input: ApplyLoEmailSignatureToCampaignPreviewInput
): string {
  const html = String(input.html ?? '')
  if (!html.trim()) return html
  if (input.enabled !== true) return html
  if (htmlHasLoEmailSignature(html)) return html

  const profile = loEmailSignatureProfileForCampaignPreview({
    mergeRoot: input.mergeRoot,
    sender: input.sender
  })
  if (!profile) return html

  const template =
    typeof input.templateHtml === 'string' && input.templateHtml.trim()
      ? input.templateHtml
      : null
  return appendLoEmailSignature(html, profile, template)
}
