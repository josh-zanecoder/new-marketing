/**
 * LO signature images live under `public/email-signature/` for admin preview.
 * Gmail blocks `data:` URIs, so send/test-send rewrites these to HTTPS GCS URLs.
 */

export const LO_EMAIL_SIGNATURE_PUBLIC_ASSET_DIR = '/email-signature'

export const LO_EMAIL_SIGNATURE_ASSET_FILES = {
  logo: 'sistar-logo-mark.png',
  facebook: 'facebook.png',
  twitter: 'twitter.png',
  linkedin: 'linkedin.png',
  instagram: 'instagram.png'
} as const

export type LoEmailSignatureAssetKey = keyof typeof LO_EMAIL_SIGNATURE_ASSET_FILES

/** Same-origin paths — work in admin preview; rewritten to HTTPS before send. */
export const LO_EMAIL_SIGNATURE_PUBLIC_ASSET_PATHS = {
  logo: `${LO_EMAIL_SIGNATURE_PUBLIC_ASSET_DIR}/${LO_EMAIL_SIGNATURE_ASSET_FILES.logo}`,
  facebook: `${LO_EMAIL_SIGNATURE_PUBLIC_ASSET_DIR}/${LO_EMAIL_SIGNATURE_ASSET_FILES.facebook}`,
  twitter: `${LO_EMAIL_SIGNATURE_PUBLIC_ASSET_DIR}/${LO_EMAIL_SIGNATURE_ASSET_FILES.twitter}`,
  linkedin: `${LO_EMAIL_SIGNATURE_PUBLIC_ASSET_DIR}/${LO_EMAIL_SIGNATURE_ASSET_FILES.linkedin}`,
  instagram: `${LO_EMAIL_SIGNATURE_PUBLIC_ASSET_DIR}/${LO_EMAIL_SIGNATURE_ASSET_FILES.instagram}`
} as const

/** Fixed GCS prefix so signature icons are shared and idempotent across tenants. */
export const LO_EMAIL_SIGNATURE_GCS_OBJECT_PREFIX =
  'custom-marketing/shared/lo-email-signature'

export type LoEmailSignatureHostedUrls = Record<LoEmailSignatureAssetKey, string>

/** Social icon alts used in the default template / sync. */
export const LO_EMAIL_SIGNATURE_SOCIAL_ICON_ALTS = [
  'Facebook',
  'Twitter',
  'LinkedIn',
  'Instagram'
] as const

export type LoEmailSignatureSocialAlt = (typeof LO_EMAIL_SIGNATURE_SOCIAL_ICON_ALTS)[number]

const SOCIAL_ALT_TO_KEY: Record<LoEmailSignatureSocialAlt, LoEmailSignatureAssetKey> = {
  Facebook: 'facebook',
  Twitter: 'twitter',
  LinkedIn: 'linkedin',
  Instagram: 'instagram'
}

/**
 * Replace logo + social `<img src>` with hosted HTTPS URLs (Gmail-safe).
 * Matches by alt text and by known public/data/GCS path patterns.
 */
export function applyLoEmailSignatureHostedImageUrls(
  html: string,
  urls: LoEmailSignatureHostedUrls,
  logoAlt: string = 'Sistar Mortgage'
): string {
  let out = String(html ?? '')
  if (!out) return out

  const byAlt: Record<string, string> = {
    [logoAlt]: urls.logo,
    Facebook: urls.facebook,
    Twitter: urls.twitter,
    LinkedIn: urls.linkedin,
    Instagram: urls.instagram
  }

  out = out.replace(/<img\b[^>]*>/gi, (tag) => {
    const altMatch = /\balt\s*=\s*["']([^"']+)["']/i.exec(tag)
    const alt = altMatch?.[1]
    const nextSrc = alt ? byAlt[alt] : undefined
    if (!nextSrc || !/\bsrc\s*=\s*["'][^"']*["']/i.test(tag)) return tag
    return tag.replace(/\bsrc\s*=\s*["'][^"']*["']/i, `src="${nextSrc}"`)
  })

  // Catch leftover public paths or data URIs when alt markup differs.
  for (const [key, fileName] of Object.entries(LO_EMAIL_SIGNATURE_ASSET_FILES) as Array<
    [LoEmailSignatureAssetKey, string]
  >) {
    const hosted = urls[key]
    const publicPath = LO_EMAIL_SIGNATURE_PUBLIC_ASSET_PATHS[key]
    out = out.split(`src="${publicPath}"`).join(`src="${hosted}"`)
    out = out.split(`src='${publicPath}'`).join(`src='${hosted}'`)
    // Any prior GCS object for this file name
    out = out.replace(
      new RegExp(
        `src=(["'])https://storage\\.googleapis\\.com/[^"']*/${fileName.replace('.', '\\.')}\\1`,
        'gi'
      ),
      `src=$1${hosted}$1`
    )
  }

  return out
}

export function loEmailSignaturePublicSrcForSocialAlt(
  alt: string
): string | undefined {
  const key = SOCIAL_ALT_TO_KEY[alt as LoEmailSignatureSocialAlt]
  return key ? LO_EMAIL_SIGNATURE_PUBLIC_ASSET_PATHS[key] : undefined
}
