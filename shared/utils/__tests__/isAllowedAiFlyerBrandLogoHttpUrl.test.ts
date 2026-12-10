import { describe, expect, it } from 'vitest'
import { isAllowedAiFlyerBrandLogoHttpUrl } from '../isAllowedAiFlyerBrandLogoHttpUrl'

describe('isAllowedAiFlyerBrandLogoHttpUrl', () => {
  it('allows public https URLs', () => {
    expect(isAllowedAiFlyerBrandLogoHttpUrl('https://cdn.example.com/logo.png')).toBe(
      true
    )
  })

  it('rejects http, credentials, and private hosts', () => {
    expect(isAllowedAiFlyerBrandLogoHttpUrl('http://cdn.example.com/logo.png')).toBe(
      false
    )
    expect(
      isAllowedAiFlyerBrandLogoHttpUrl('https://user:pass@cdn.example.com/logo.png')
    ).toBe(false)
    expect(isAllowedAiFlyerBrandLogoHttpUrl('https://localhost/logo.png')).toBe(false)
    expect(isAllowedAiFlyerBrandLogoHttpUrl('https://127.0.0.1/logo.png')).toBe(false)
    expect(isAllowedAiFlyerBrandLogoHttpUrl('https://192.168.1.4/logo.png')).toBe(false)
  })
})
