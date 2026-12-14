import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  appendLoEmailSignature,
  buildLoEmailSignatureProfile,
  htmlHasLoEmailSignature
} from './emailLoSignature'
import {
  handoffLoDirectoryFieldsForEmail,
  mergeUserSnapshotsForEmail,
  tenantUserFieldsFromAuth
} from '../server/utils/emailMerge/tenantUserFromAuth'
import { resolveSelectedLoSignatureSnapshot } from '../server/utils/campaign/resolveLoSignatureSnapshot'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

/**
 * Test-email + campaign-send LO signature phone — no real recipients / no outbound send.
 * Simulates Retail handoff phone landing in Marketing session (`tenantUserPhone`), then
 * the same merge + append path used by send-test-email and send-campaign.
 */
describe('test email / campaign send: LO signature phone displays correctly', () => {
  const loEmail = 'neovern.e+414@zanecoder.com'
  const loPhoneRaw = '(775) 675-6756'
  const loPhoneDigits = '7756756756'
  const loName = 'Neovern LO test'

  /** Auth after Retail launch-url includes phone (post phoneNumber handoff fix). */
  const retailHandoffAuth = {
    type: 'tenantApiKey' as const,
    role: 'tenant' as const,
    tenantName: 'Sistar Mortgage',
    dbName: 'sistar_production_db',
    tenantUserEmail: loEmail,
    tenantUserFirstName: 'Neovern',
    tenantUserLastName: 'LO test',
    tenantUserPhone: loPhoneRaw,
    tenantUserRole: 'broker'
  }

  function assertSignatureShowsPhone(html: string) {
    expect(htmlHasLoEmailSignature(html)).toBe(true)
    expect(html).toMatch(/>p:\s*</)
    expect(html).toContain('(775) 675-6756')
    expect(html).toMatch(new RegExp(`href="tel:${loPhoneDigits}"`))
    expect(html).toContain(loEmail)
    // Must not be the hollow p: row (label only, no number link).
    expect(html).toMatch(/href="tel:[^"]*\d/)
  }

  it('wiring: test-email and campaign send both append signature (no recipient list required for this check)', () => {
    const testSend = read('server/services/send-test-email.service.ts')
    expect(testSend).toContain('appendLoEmailSignature')
    expect(testSend).toContain('handoffLoDirectoryFieldsForEmail')
    expect(testSend).toContain('buildLoEmailSignatureProfile')

    const campaignSend = read('server/services/send-campaign.service.ts')
    expect(campaignSend).toContain('appendLoEmailSignature')
    expect(campaignSend).toContain('resolveSelectedLoSignatureSnapshot')
    expect(campaignSend).toContain('signatureLoSnapshot')
  })

  it('TEST EMAIL path: handoff phone → signature HTML shows p: with formatted number', () => {
    // Mirrors send-test-email.service: authSnap + handoffLoDirectoryFieldsForEmail + append
    const authSnap = tenantUserFieldsFromAuth(retailHandoffAuth)
    expect(authSnap?.phone).toBe(loPhoneRaw)

    const sender = { name: loName, email: loEmail }
    const loForSignature = mergeUserSnapshotsForEmail(
      authSnap,
      handoffLoDirectoryFieldsForEmail(retailHandoffAuth, sender.email)
    )
    expect(loForSignature?.phone).toBe(loPhoneRaw)

    const signatureProfile = buildLoEmailSignatureProfile({
      sender,
      lo: loForSignature
    })
    expect(signatureProfile?.phone).toBe(loPhoneRaw)

    const campaignBody = '<p>Hi borrower — this is a test email body only.</p>'
    const htmlRendered = appendLoEmailSignature(campaignBody, signatureProfile!)
    assertSignatureShowsPhone(htmlRendered)
    // Still includes original body — we never "sent" to a recipient list.
    expect(htmlRendered).toContain('test email body only')
  })

  it('CAMPAIGN SEND path: selected From = launcher; snapshot phone → signature shows number (0 recipients)', async () => {
    // Mirrors resolveSelectedLoSignatureSnapshot at send-start (no audience rows needed).
    const Contact = {
      aggregate: vi.fn().mockResolvedValue([]),
      findOne: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue(null)
        })
      })
    }

    const operatorUser = tenantUserFieldsFromAuth(retailHandoffAuth)
    const snapshot = await resolveSelectedLoSignatureSnapshot({
      Contact: Contact as never,
      senderEmail: loEmail,
      operatorUser,
      auth: retailHandoffAuth
    })

    expect(snapshot?.phone).toBe(loPhoneRaw)
    expect(snapshot?.email).toBe(loEmail)

    const signatureProfile = buildLoEmailSignatureProfile({
      sender: { name: loName, email: loEmail },
      lo: snapshot
    })
    const html = appendLoEmailSignature(
      '<div>Campaign content — dry run, no recipients.</div>',
      signatureProfile!
    )
    assertSignatureShowsPhone(html)
  })

  it('regression: empty handoff phone still leaves hollow p: (pre-Retail fix)', () => {
    const authNoPhone = {
      ...retailHandoffAuth,
      tenantUserPhone: undefined as unknown as string
    }
    delete (authNoPhone as { tenantUserPhone?: string }).tenantUserPhone

    const lo = mergeUserSnapshotsForEmail(
      tenantUserFieldsFromAuth(authNoPhone),
      handoffLoDirectoryFieldsForEmail(authNoPhone, loEmail)
    )
    const profile = buildLoEmailSignatureProfile({
      sender: { name: loName, email: loEmail },
      lo
    })
    const html = appendLoEmailSignature('<p>x</p>', profile!)
    expect(html).toMatch(/>p:\s*</)
    expect(html).not.toContain('(775) 675-6756')
    expect(html).not.toMatch(/href="tel:[^"]*\d/)
  })
})
