const SEND_CAMPAIGN_PREFIX = '/api/v1/tenant/send-campaign'
const AI_FLYER_CREATE_PATH = '/api/v1/tenant/flyers/ai-create'
const AI_FLYER_REVISE_PATH_RE = /^\/api\/v1\/tenant\/flyers\/[^/]+\/ai-revise$/

const ADMIN_PROXY_ALLOWED_SEND_POST = new Set([
  `${SEND_CAMPAIGN_PREFIX}/pause`,
  `${SEND_CAMPAIGN_PREFIX}/stop`,
  `${SEND_CAMPAIGN_PREFIX}/resume`,
  `${SEND_CAMPAIGN_PREFIX}/restart`,
  `${SEND_CAMPAIGN_PREFIX}/stop-all`
])

function isAiFlyerPaidProviderPath(pathOnly: string): boolean {
  return pathOnly === AI_FLYER_CREATE_PATH || AI_FLYER_REVISE_PATH_RE.test(pathOnly)
}

/** Superadmin tenant proxy: read + send control only (no campaign authoring, send initiation, or AI generate). */
export function adminTenantProxyBlocksRequest(method: string, path: string): boolean {
  const m = method.toUpperCase()
  if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false

  const pathOnly = path.split('?')[0] ?? path

  if (pathOnly.startsWith('/api/v1/tenant/campaigns')) return true

  // Paid provider calls + tenant KMS key use — must not run via admin proxy.
  if (m === 'POST' && isAiFlyerPaidProviderPath(pathOnly)) return true

  if (!pathOnly.startsWith(SEND_CAMPAIGN_PREFIX)) return false

  if (m === 'POST' && ADMIN_PROXY_ALLOWED_SEND_POST.has(pathOnly)) return false
  if (m === 'DELETE' && pathOnly.startsWith(`${SEND_CAMPAIGN_PREFIX}/schedule/`)) return false

  return true
}
