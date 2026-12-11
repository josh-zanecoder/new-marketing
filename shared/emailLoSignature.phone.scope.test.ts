import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  appendLoEmailSignature,
  buildLoEmailSignatureProfile,
  renderLoEmailSignatureHtml
} from './emailLoSignature'
import {
  handoffLoDirectoryFieldsForEmail,
  mergeUserSnapshotsForEmail,
  phoneFromHandoffLoDirectory
} from '../server/utils/emailMerge/tenantUserFromAuth'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

/**
 * Scope: LO signature `p:` must show the selected LO phone (US-formatted),
 * or at least the `p:` label when phone is unknown.
 *
 * Staging failures usually mean:
 * 1) Retail still handoffed `User.phone` instead of `phoneNumber` → empty AES/JWT phone
 * 2) Marketing still hid hollow `p:` when phone was empty
 * 3) Campaign workers never saw AES phone (no auth) — need signatureLoSnapshot at send-start
 */
describe('SCOPE: LO signature phone (p: + number)', () => {
  const loEmail = 'hello+test@zanecoder.com'

  const authWithPhone = {
    type: 'tenantApiKey' as const,
    role: 'tenant' as const,
    tenantName: 'Demo',
    dbName: 'demo',
    tenantUserEmail: loEmail,
    tenantUserPhone: '5123123323',
    tenantUserNmls: '1234',
    handoffAes: [
      {
        email: 'hello+sistarlo@zanecoder.com',
        name: 'John Broker',
        phone: '5868947969',
        nmls: '12345678'
      }
    ]
  }

  it('self LO: launcher phone fills signature with US-formatted p: line', () => {
    const handoff = handoffLoDirectoryFieldsForEmail(authWithPhone, loEmail)
    expect(handoff?.phone).toBe('5123123323')

    const lo = mergeUserSnapshotsForEmail({ email: loEmail }, handoff)
    const profile = buildLoEmailSignatureProfile({
      sender: { name: 'June Mar Fajardo Test', email: loEmail },
      lo
    })
    expect(profile?.phone).toBe('5123123323')

    const html = renderLoEmailSignatureHtml(null, profile!)
    expect(html).toMatch(/>p:\s*</)
    expect(html).toContain('(512) 312-3323')
    expect(html).toMatch(/href="tel:5123123323"/)
    expect(html.indexOf('(512) 312-3323')).toBeLessThan(html.indexOf('>e:'))
  })

  it('selected other LO: AES directory phone fills signature', () => {
    const other = 'hello+sistarlo@zanecoder.com'
    expect(phoneFromHandoffLoDirectory(authWithPhone, other)).toBe('5868947969')

    const profile = buildLoEmailSignatureProfile({
      sender: { name: 'John Broker', email: other },
      lo: handoffLoDirectoryFieldsForEmail(authWithPhone, other)
    })
    const html = appendLoEmailSignature('<p>Hi</p>', profile!)
    expect(html).toContain('(586) 894-7969')
    expect(html).toMatch(/>p:\s*</)
  })

  it('always shows p: label when LO phone is unknown', () => {
    const profile = buildLoEmailSignatureProfile({
      sender: { name: 'June Mar Fajardo Test', email: loEmail },
      lo: { email: loEmail, nmls: '1234' }
    })
    expect(profile?.phone).toBeUndefined()
    const html = renderLoEmailSignatureHtml(null, profile!)
    expect(html).toMatch(/>p:\s*</)
    expect(html).not.toMatch(/href="tel:[^"]*\d/)
    expect(html).toMatch(/>e:\s*</)
  })

  it('test-email fills phone from handoff; campaign send freezes signatureLoSnapshot', () => {
    const testSend = read('server/services/send-test-email.service.ts')
    expect(testSend).toContain('handoffLoDirectoryFieldsForEmail')

    const send = read('server/services/send-campaign.service.ts')
    expect(send).toContain('signatureLoSnapshot')
    expect(send).toContain('resolveSelectedLoSignatureSnapshot')
    expect(send).toContain('campaign.signatureLoSnapshot')

    const model = read('server/models/tenant/Campaign.ts')
    expect(model).toContain('signatureLoSnapshot')
  })
})
