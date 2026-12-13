import { describe, expect, it } from 'vitest'
import {
  applyLoEmailSignatureToCampaignPreviewHtml,
  loEmailSignatureProfileForCampaignPreview
} from '../campaignEmailPreviewLoSignature'
import { EMAIL_LO_SIGNATURE_MARKER } from '../emailLoSignature'

describe('loEmailSignatureProfileForCampaignPreview', () => {
  it('builds a profile from mergeRoot.user and sender override', () => {
    const profile = loEmailSignatureProfileForCampaignPreview({
      mergeRoot: {
        user: {
          firstName: 'Michael',
          lastName: 'Jordan',
          email: 'hello+sistarlo@zanecoder.com',
          phone: '5868947969',
          nmls: '12345678'
        }
      },
      sender: { name: 'Michael Jordan', email: 'hello+sistarlo@zanecoder.com' }
    })
    expect(profile).toEqual({
      name: 'Michael Jordan',
      title: 'Loan Officer',
      phone: '5868947969',
      email: 'hello+sistarlo@zanecoder.com',
      nmls: '12345678'
    })
  })
})

describe('applyLoEmailSignatureToCampaignPreviewHtml', () => {
  const body = '<table><tr><td><p>Hello</p></td></tr></table>'

  it('appends the LO signature when the admin permission is on', () => {
    const html = applyLoEmailSignatureToCampaignPreviewHtml({
      html: body,
      enabled: true,
      mergeRoot: {
        user: {
          firstName: 'Sara',
          lastName: 'Bertocchi',
          email: 's.bertocchi@sistarmortgage.com',
          phone: '(586) 894-7969'
        }
      },
      sender: { name: 'Sara Bertocchi', email: 's.bertocchi@sistarmortgage.com' }
    })
    expect(html).toContain(EMAIL_LO_SIGNATURE_MARKER)
    expect(html).toContain('p:')
    expect(html).toContain('s.bertocchi@sistarmortgage.com')
  })

  it('does not append when the admin permission is off', () => {
    const html = applyLoEmailSignatureToCampaignPreviewHtml({
      html: body,
      enabled: false,
      mergeRoot: {
        user: {
          firstName: 'Sara',
          email: 's.bertocchi@sistarmortgage.com',
          phone: '5868947969'
        }
      }
    })
    expect(html).toBe(body)
    expect(html).not.toContain(EMAIL_LO_SIGNATURE_MARKER)
  })

  it('does not append for empty html even when enabled', () => {
    expect(
      applyLoEmailSignatureToCampaignPreviewHtml({
        html: '   ',
        enabled: true,
        sender: { email: 'a@b.com', name: 'A' }
      })
    ).toBe('   ')
  })
})
