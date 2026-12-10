import { describe, expect, it } from 'vitest'
import {
  LO_EMAIL_SIGNATURE_PUBLIC_ASSET_PATHS,
  applyLoEmailSignatureHostedImageUrls
} from './emailLoSignatureAssets'

describe('applyLoEmailSignatureHostedImageUrls', () => {
  it('rewrites public paths and data URIs to HTTPS GCS URLs by alt', () => {
    const html = `
      <img src="${LO_EMAIL_SIGNATURE_PUBLIC_ASSET_PATHS.logo}" alt="Sistar Mortgage" />
      <img src="data:image/png;base64,AAA" alt="Facebook" />
      <img src="/email-signature/instagram.png" alt="Instagram" />
    `
    const next = applyLoEmailSignatureHostedImageUrls(html, {
      logo: 'https://storage.googleapis.com/b/custom-marketing/shared/lo-email-signature/sistar-logo-mark.png',
      facebook:
        'https://storage.googleapis.com/b/custom-marketing/shared/lo-email-signature/facebook.png',
      twitter:
        'https://storage.googleapis.com/b/custom-marketing/shared/lo-email-signature/twitter.png',
      linkedin:
        'https://storage.googleapis.com/b/custom-marketing/shared/lo-email-signature/linkedin.png',
      instagram:
        'https://storage.googleapis.com/b/custom-marketing/shared/lo-email-signature/instagram.png'
    })
    expect(next).toContain(
      'https://storage.googleapis.com/b/custom-marketing/shared/lo-email-signature/sistar-logo-mark.png'
    )
    expect(next).toContain(
      'https://storage.googleapis.com/b/custom-marketing/shared/lo-email-signature/facebook.png'
    )
    expect(next).toContain(
      'https://storage.googleapis.com/b/custom-marketing/shared/lo-email-signature/instagram.png'
    )
    expect(next).not.toContain('data:image')
    expect(next).not.toContain('/email-signature/')
  })
})
