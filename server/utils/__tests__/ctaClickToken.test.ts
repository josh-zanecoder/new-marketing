import { describe, expect, it } from 'vitest'
import { peekCtaClickTokenDb, signCtaClickToken, verifyCtaClickToken } from '../ctaClickToken'

describe('ctaClickToken', () => {
  const payload = { db: 'acme_db', c: '6b0c2a7e975ed0702a0d16a3', l: 'c3', e: 'a@example.com', u: 'lo@example.com' }

  it('round-trips and names the button and person', () => {
    const token = signCtaClickToken(payload, 'secret')
    expect(peekCtaClickTokenDb(token)).toBe('acme_db')
    expect(verifyCtaClickToken(token, 'secret')).toMatchObject(payload)
  })

  it('does not reveal the recipient email or campaign in the link', () => {
    const token = signCtaClickToken(payload, 'secret')
    const decoded = Buffer.from(token.split('.').slice(1).join('.').replace(/\./g, ''), 'base64url').toString('utf8')
    expect(token).not.toContain('a@example.com')
    expect(decoded).not.toContain('a@example.com')
    expect(decoded).not.toContain(payload.c)
  })

  it('rejects a wrong key, a tampered token and an expired token', () => {
    const token = signCtaClickToken(payload, 'secret', 0)
    expect(verifyCtaClickToken(token, 'other', 1)).toBeNull()
    const [db, iv, body] = token.split('.') as [string, string, string]
    const flipped = `${body.slice(0, -2)}${body.endsWith('AA') ? 'BB' : 'AA'}`
    expect(verifyCtaClickToken(`${db}.${iv}.${flipped}`, 'secret', 1)).toBeNull()
    expect(verifyCtaClickToken(token, 'secret', 366 * 24 * 60 * 60 * 1000)).toBeNull()
  })

  it('cannot be moved to another tenant', () => {
    const [, iv, body] = signCtaClickToken(payload, 'secret').split('.') as [string, string, string]
    const otherDb = Buffer.from('other_db', 'utf8').toString('base64url')
    expect(verifyCtaClickToken(`${otherDb}.${iv}.${body}`, 'secret')).toBeNull()
  })

  it('rejects garbage', () => {
    expect(verifyCtaClickToken('abc.def', 'secret')).toBeNull()
    expect(verifyCtaClickToken('', 'secret')).toBeNull()
    expect(peekCtaClickTokenDb('')).toBe('')
  })
})
