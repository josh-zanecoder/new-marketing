import { marketingTenantHandoffCookieBase } from '~~/shared/marketingTenantHandoffCookies'
import { readMarketingTenantBrowserSessionId } from '../../../utils/auth/marketingTenantBrowserSession'
import { deleteMarketingTenantSessionPayload } from '../../../utils/auth/marketingTenantSessionStore'

export default defineEventHandler(async (event) => {
  const sessionCookie = getCookie(event, 'marketing_tenant_session')?.trim() || ''
  const sessionId = sessionCookie
    ? readMarketingTenantBrowserSessionId(sessionCookie)
    : ''
  if (sessionId) {
    try {
      await deleteMarketingTenantSessionPayload(sessionId)
    } catch {
      /* cookie is still cleared below */
    }
  }

  const opts = marketingTenantHandoffCookieBase()
  for (const name of [
    'marketing_tenant_session',
    'marketing_tenant_api_key',
    'marketing_tenant_bridge'
  ] as const) {
    deleteCookie(event, name, opts)
  }
  return { ok: true as const }
})
