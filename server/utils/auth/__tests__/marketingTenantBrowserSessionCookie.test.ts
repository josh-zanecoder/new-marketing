import { describe, expect, it } from 'vitest'
import { hashTenantApiKey } from '../../../tenant/api-key'
import {
  marketingTenantSessionCookieFits,
  mergeStoredMarketingTenantSession,
  readMarketingTenantBrowserSessionId,
  signMarketingTenantBrowserSession,
  verifyMarketingTenantBrowserSession
} from '../marketingTenantBrowserSession'

const API_KEY = 'nmk_test_key'
const SESSION_ID = 'abcdefghijklmnopqrstuvwxyz012345'

function flyerDirectory(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    email: `loan.officer.${index}@sistarmortgage.com`,
    name: `Loan Officer Number ${index}`,
    phone: '(555) 010-1234',
    nmls: `12345${index}`
  }))
}

describe('compact Marketing session cookie', () => {
  it('keeps a full flyer directory out of the cookie and under the browser limit', () => {
    const clientKeyHash = hashTenantApiKey(API_KEY)
    const handoffAes = flyerDirectory(30)
    const handoffLoNmlsByEmail = Object.fromEntries(
      handoffAes.map((entry) => [entry.email, entry.nmls])
    )
    const embedded = signMarketingTenantBrowserSession({
      dbName: 'sistar_production_db',
      tenantId: 'e3796289-c21c-463e-bb68-a0722dd247c9',
      clientKeyHash,
      maxAgeSec: 60,
      handoffEmail: 'marketing.user@sistarmortgage.com',
      handoffFirstName: 'Marketing',
      handoffLastName: 'User',
      handoffRole: 'marketing',
      tenantWideContacts: true,
      permissions: [
        'marketing:read',
        'marketing:flyers:read',
        'marketing:flyers:add',
        'marketing:dashboard:read',
        'marketing:contacts:read'
      ],
      handoffAes,
      handoffLoNmlsByEmail
    })
    const compact = signMarketingTenantBrowserSession({
      dbName: 'sistar_production_db',
      tenantId: 'e3796289-c21c-463e-bb68-a0722dd247c9',
      clientKeyHash,
      maxAgeSec: 60,
      sessionId: SESSION_ID,
      handoffEmail: 'marketing.user@sistarmortgage.com',
      handoffFirstName: 'Marketing',
      handoffLastName: 'User',
      handoffRole: 'marketing',
      tenantWideContacts: true,
      permissions: [
        'marketing:read',
        'marketing:flyers:read',
        'marketing:flyers:add',
        'marketing:dashboard:read',
        'marketing:contacts:read'
      ],
      handoffAes,
      handoffLoNmlsByEmail
    })

    expect(marketingTenantSessionCookieFits(embedded)).toBe(false)
    expect(marketingTenantSessionCookieFits(compact)).toBe(true)
    expect(readMarketingTenantBrowserSessionId(compact)).toBe(SESSION_ID)

    const verified = verifyMarketingTenantBrowserSession(compact, clientKeyHash, 'sistar_production_db')
    expect(verified.sessionId).toBe(SESSION_ID)
    expect(verified.handoffAes).toBeUndefined()
    expect(verified.permissions).toBeUndefined()
    expect(verified.tenantUserEmail).toBe('marketing.user@sistarmortgage.com')

    const restored = mergeStoredMarketingTenantSession(verified, {
      handoffAes,
      handoffLoNmlsByEmail,
      permissionsPresent: true,
      permissions: ['marketing:read'],
      handoffCrmAppUrl: 'https://sistarmortgage.app'
    })
    expect(restored.handoffAes).toEqual(handoffAes)
    expect(restored.handoffLoNmlsByEmail).toEqual(handoffLoNmlsByEmail)
    expect(restored.permissions).toEqual(['marketing:read'])
    expect(restored.handoffCrmAppUrl).toBe('https://sistarmortgage.app')
  })

  it('still reads flyer contacts from sessions issued before the compact cookie', () => {
    const clientKeyHash = hashTenantApiKey(API_KEY)
    const session = signMarketingTenantBrowserSession({
      dbName: 'acme',
      tenantId: 'tenant-1',
      clientKeyHash,
      maxAgeSec: 60,
      handoffAes: [{ email: 'hans@mortdash.com', name: 'Hans Archer', phone: '', nmls: '' }]
    })
    expect(readMarketingTenantBrowserSessionId(session)).toBe('')
    expect(verifyMarketingTenantBrowserSession(session, clientKeyHash, 'acme').handoffAes).toEqual([
      { email: 'hans@mortdash.com', name: 'Hans Archer', phone: '', nmls: '' }
    ])
  })
})
