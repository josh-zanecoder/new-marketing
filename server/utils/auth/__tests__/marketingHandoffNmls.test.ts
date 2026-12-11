import { describe, expect, it } from 'vitest'
import { loNmlsByEmailFromHandoffAes } from '../marketingHandoffJwt'
import {
  handoffLoDirectoryFieldsForEmail,
  nmlsFromHandoffLoDirectory,
  phoneFromHandoffLoDirectory
} from '@server/utils/emailMerge/tenantUserFromAuth'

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

describe('phoneFromHandoffLoDirectory', () => {
  it('returns launcher phone when email matches session user', () => {
    expect(
      phoneFromHandoffLoDirectory(
        {
          type: 'tenantApiKey',
          role: 'tenant',
          tenantName: 'Demo',
          dbName: 'demo',
          tenantUserEmail: 'hello+test@zanecoder.com',
          tenantUserPhone: '(192) 020-0202'
        },
        'hello+test@zanecoder.com'
      )
    ).toBe('(192) 020-0202')
  })

  it('returns AES directory phone for another LO', () => {
    expect(
      phoneFromHandoffLoDirectory(
        {
          type: 'tenantApiKey',
          role: 'tenant',
          tenantName: 'Demo',
          dbName: 'demo',
          tenantUserEmail: 'om@acme.com',
          handoffAes: [
            {
              email: 'amy@acme.com',
              name: 'Amy Li',
              phone: '(586) 894-7969',
              nmls: '999'
            }
          ]
        },
        'amy@acme.com'
      )
    ).toBe('(586) 894-7969')
  })

  it('bundles phone + nmls for signature gap-fill', () => {
    expect(
      handoffLoDirectoryFieldsForEmail(
        {
          type: 'tenantApiKey',
          role: 'tenant',
          tenantName: 'Demo',
          dbName: 'demo',
          tenantUserEmail: 'lo@acme.com',
          tenantUserPhone: '555-0100',
          tenantUserNmls: '1234'
        },
        'lo@acme.com'
      )
    ).toEqual({ phone: '555-0100', nmls: '1234' })
  })
})
