import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { hashTenantApiKey } from '../../../tenant/api-key'
import { parseMarketingHandoffToken } from '../marketingHandoffJwt'
import {
  signMarketingTenantBrowserSession,
  verifyMarketingTenantBrowserSession
} from '../marketingTenantBrowserSession'

const API_KEY = 'nmk_test_key'

function b64url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

/** What mortdash-crm signs (`signMarketingHandoffToken`), with the default iss / aud. */
function crmHandoffToken(extra: Record<string, unknown>): string {
  const now = Math.floor(Date.now() / 1000)
  const h = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const p = b64url(
    JSON.stringify({
      iss: 'marketing-tenant',
      aud: 'new-marketing',
      sub: 'tenant-1',
      iat: now,
      exp: now + 600,
      k: API_KEY,
      ...extra
    })
  )
  const sig = b64url(createHmac('sha256', API_KEY).update(`${h}.${p}`).digest())
  return `${h}.${p}.${sig}`
}

describe('handoff `aes` claim', () => {
  it('is parsed from the CRM handoff JWT', () => {
    const parsed = parseMarketingHandoffToken(
      crmHandoffToken({ aes: [['hans@mortdash.com', 'Hans Archer', '(639) 936-0320']] })
    )
    expect(parsed.aes).toEqual([
      { email: 'hans@mortdash.com', name: 'Hans Archer', phone: '(639) 936-0320', nmls: '' }
    ])
  })

  it('is absent when the CRM sends none (older CRM builds)', () => {
    expect(parseMarketingHandoffToken(crmHandoffToken({})).aes).toBeUndefined()
  })

  it('survives the browser session cookie', () => {
    const clientKeyHash = hashTenantApiKey(API_KEY)
    const session = signMarketingTenantBrowserSession({
      dbName: 'acme',
      tenantId: 'tenant-1',
      clientKeyHash,
      maxAgeSec: 60,
      handoffAes: [{ email: 'hans@mortdash.com', name: 'Hans Archer', phone: '', nmls: '' }]
    })
    expect(verifyMarketingTenantBrowserSession(session, clientKeyHash, 'acme').handoffAes).toEqual([
      { email: 'hans@mortdash.com', name: 'Hans Archer', phone: '', nmls: '' }
    ])
  })

  it('leaves sessions without AEs unchanged', () => {
    const clientKeyHash = hashTenantApiKey(API_KEY)
    const session = signMarketingTenantBrowserSession({
      dbName: 'acme',
      tenantId: null,
      clientKeyHash,
      maxAgeSec: 60
    })
    expect(verifyMarketingTenantBrowserSession(session, clientKeyHash, 'acme').handoffAes).toBeUndefined()
  })
})

describe('handoff `nmls` claim', () => {
  it('is parsed from the CRM handoff JWT and capped', () => {
    expect(parseMarketingHandoffToken(crmHandoffToken({ nmls: ' 123456 ' })).nmls).toBe('123456')
    expect(parseMarketingHandoffToken(crmHandoffToken({ nmls: '9'.repeat(40) })).nmls).toHaveLength(20)
    expect(parseMarketingHandoffToken(crmHandoffToken({})).nmls).toBeUndefined()
  })

  it('survives the browser session cookie as tenantUserNmls', () => {
    const clientKeyHash = hashTenantApiKey(API_KEY)
    const session = signMarketingTenantBrowserSession({
      dbName: 'acme',
      tenantId: 'tenant-1',
      clientKeyHash,
      maxAgeSec: 60,
      handoffNmls: '123456'
    })
    expect(verifyMarketingTenantBrowserSession(session, clientKeyHash, 'acme').tenantUserNmls).toBe('123456')
  })
})
