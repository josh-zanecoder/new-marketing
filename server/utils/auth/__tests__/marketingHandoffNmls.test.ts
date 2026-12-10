import { describe, expect, it } from 'vitest'
import { loNmlsByEmailFromHandoffAes } from '../marketingHandoffJwt'
import { nmlsFromHandoffLoDirectory } from '@server/utils/emailMerge/tenantUserFromAuth'

describe('loNmlsByEmailFromHandoffAes', () => {
  it('maps Retail AES tuples to email → NMLS', () => {
    expect(
      loNmlsByEmailFromHandoffAes([
        ['amy@acme.com', 'Amy Li', '555', '111'],
        ['bob@acme.com', 'Bob', '', ''],
        ['zoe@acme.com', 'Zoe', '1', '222']
      ])
    ).toEqual({
      'amy@acme.com': '111',
      'zoe@acme.com': '222'
    })
  })
})

describe('nmlsFromHandoffLoDirectory', () => {
  it('returns launcher NMLS when email matches session user', () => {
    expect(
      nmlsFromHandoffLoDirectory(
        {
          type: 'tenantApiKey',
          role: 'tenant',
          tenantName: 'Demo',
          dbName: 'demo',
          tenantUserEmail: 'hello+sistarlo@zanecoder.com',
          tenantUserNmls: '12345678'
        },
        'hello+sistarlo@zanecoder.com'
      )
    ).toBe('12345678')
  })

  it('returns AES directory NMLS for another LO', () => {
    expect(
      nmlsFromHandoffLoDirectory(
        {
          type: 'tenantApiKey',
          role: 'tenant',
          tenantName: 'Demo',
          dbName: 'demo',
          tenantUserEmail: 'om@acme.com',
          handoffLoNmlsByEmail: { 'amy@acme.com': '999' }
        },
        'amy@acme.com'
      )
    ).toBe('999')
  })
})
