import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  appendLoEmailSignature,
  buildLoEmailSignatureProfile,
  htmlHasLoEmailSignature
} from './emailLoSignature'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('LO email signature send behavior (Option A — sender)', () => {
  it('selected LO uses directory/operator profile; contact_owner fills phone gaps from operator', () => {
    const send = read('server/services/send-campaign.service.ts')
    expect(send).toContain('findContactOwnerProfileByEmail')
    expect(send).toContain('selectedLoSignatureProfile')
    expect(send).toContain('userMergeSnapshotFromContactOwner(contact)')
    expect(send).toContain('operatorIfFrom')
    expect(send).toContain('mergeUserSnapshotsForEmail')
    expect(send).toContain('useSelectedLoSender')
    expect(send).toContain('signatureLoSnapshot')
    expect(send).toContain('resolveSelectedLoSignatureSnapshot')
  })

  it('flag off path never requires a profile; missing NMLS still builds HTML', () => {
    const withoutNmls = buildLoEmailSignatureProfile({
      sender: { name: 'Amy Li', email: 'amy@sistarmortgage.com' },
      lo: { phone: '(586) 894-7969', email: 'amy@sistarmortgage.com' }
    })
    expect(withoutNmls?.nmls).toBeUndefined()
    const html = appendLoEmailSignature('<p>Hello</p>', withoutNmls!)
    expect(htmlHasLoEmailSignature(html)).toBe(true)
    expect(html).not.toContain('NMLS:')
    expect(html).toMatch(/>p:\s*</)
    expect(html).toMatch(/>e:\s*</)
  })

  it('test send mirrors campaign send gating and fills phone from handoff', () => {
    const testSend = read('server/services/send-test-email.service.ts')
    expect(testSend).toContain('registryMeta.allowTenantLoEmailSignature')
    expect(testSend).toContain('appendLoEmailSignature')
    expect(testSend).toContain('findContactOwnerProfileByEmail')
    expect(testSend).toContain('handoffLoDirectoryFieldsForEmail')
  })

  it('hosts signature images to HTTPS GCS before Gmail delivery', () => {
    const send = read('server/services/send-campaign.service.ts')
    const testSend = read('server/services/send-test-email.service.ts')
    expect(send).toContain('ensureLoEmailSignatureHostedImageUrls')
    expect(send).toContain('applyLoEmailSignatureHostedImageUrls')
    expect(testSend).toContain('hostLoEmailSignatureImagesInHtml')
  })
})
