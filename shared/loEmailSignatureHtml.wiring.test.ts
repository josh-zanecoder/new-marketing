import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('LO email signature HTML admin tab', () => {
  it('keeps the Permissions toggle and only shows the tab when the flag is saved on', () => {
    const page = read('app/pages/admin/tenants/[dbName].vue')
    expect(page).toContain("tab === 'permissions'")
    expect(page).toContain('allowTenantLoEmailSignature')
    expect(page).toContain("v-if=\"tenant.allowTenantLoEmailSignature === true\"")
    expect(page).toContain('AdminTenantLoEmailSignaturePanel')
    expect(page).toContain("tab === 'loEmailSignature'")
  })

  it('admin can PATCH lo-email-signature-html', () => {
    const src = read(
      'server/api/v1/admin/tenants/db/[dbName]/lo-email-signature-html.patch.ts'
    )
    expect(src).toContain('$set: { loEmailSignatureHtml }')
    expect(src).toContain('normalizeLoEmailSignatureHtmlInput')
  })

  it('send uses the tenant HTML template when appending', () => {
    const send = read('server/services/send-campaign.service.ts')
    expect(send).toContain('loEmailSignatureHtml')
    expect(send).toContain('appendLoEmailSignature')
    const testSend = read('server/services/send-test-email.service.ts')
    expect(testSend).toContain('registryMeta.loEmailSignatureHtml')
  })
})
