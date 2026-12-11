import { describe, expect, it } from 'vitest'
import {
  EMAIL_LO_SIGNATURE_MARKER,
  LO_EMAIL_SIGNATURE_COMPANY,
  LO_EMAIL_SIGNATURE_CONFIDENTIALITY_HEADING,
  LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_WARNING,
  LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_REST,
  appendLoEmailSignature,
  buildLoEmailSignatureProfile,
  detectEmailTemplateContentWidthPx,
  formatLoEmailSignatureHtml,
  getDefaultLoEmailSignatureHtmlTemplate,
  htmlHasLoEmailSignature,
  isLoEmailSignatureLayoutResponsive,
  normalizeLoEmailSignatureHtml,
  normalizeLoEmailSignatureHtmlInput,
  renderLoEmailSignatureHtml,
  wrapLoEmailSignatureToTemplateWidth
} from './emailLoSignature'

describe('buildLoEmailSignatureProfile', () => {
  it('returns null when name and email are empty', () => {
    expect(buildLoEmailSignatureProfile({ sender: {}, lo: null })).toBeNull()
  })

  it('prefers sender name and merges LO phone/nmls', () => {
    expect(
      buildLoEmailSignatureProfile({
        sender: { name: 'Amy Li', email: 'amy@acme.com' },
        lo: { firstName: 'Amy', lastName: 'Li', phone: '555-0100', nmls: '123456' }
      })
    ).toEqual({
      name: 'Amy Li',
      title: 'Loan Officer',
      phone: '555-0100',
      email: 'amy@acme.com',
      nmls: '123456'
    })
  })
})

describe('renderLoEmailSignatureHtml', () => {
  const profile = {
    name: 'A <script>x</script>',
    email: 'lo@acme.com',
    phone: '(586) 894-7969',
    nmls: '999'
  }

  it('fills tokens from a custom HTML template', () => {
    const html = renderLoEmailSignatureHtml(
      `<div>Hi {{lo.name}} / {{lo.email}} / #{{lo.nmls}}</div>`,
      profile
    )
    expect(html).toContain(EMAIL_LO_SIGNATURE_MARKER)
    expect(html).toContain('A &lt;script&gt;x&lt;/script&gt;')
    expect(html).toContain('lo@acme.com')
    expect(html).toContain('#999')
    expect(html).not.toContain('<script>x</script>')
  })

  it('uses the built-in default when template is empty', () => {
    const html = renderLoEmailSignatureHtml(null, profile)
    expect(html).toContain(LO_EMAIL_SIGNATURE_COMPANY)
    expect(html).toContain('Apply Here')
    expect(html).toContain(LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_WARNING)
    expect(html).toContain(LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_REST)
    expect(html).toContain('border-radius:8px')
    expect(html).toContain(LO_EMAIL_SIGNATURE_CONFIDENTIALITY_HEADING)
    expect(getDefaultLoEmailSignatureHtmlTemplate()).toContain('{{lo.name}}')
  })

  it('renders NMLS under Loan Officer with space before company', () => {
    const html = renderLoEmailSignatureHtml(null, profile)
    expect(html).toMatch(/Loan Officer[\s\S]*NMLS:\s*#999[\s\S]*Sistar Mortgage/i)
    expect(html).toMatch(/NMLS:\s*#999[\s\S]*margin-top:18px[\s\S]*Sistar Mortgage/i)
  })

  it('keeps logo flush to border-right divider and company glued above p:', () => {
    const html = renderLoEmailSignatureHtml(null, profile)
    expect(html).toMatch(/border-right:\s*2px\s+solid\s*#9b1c1c/i)
    expect(html).toMatch(/min-width:74px/i)
    expect(html).toMatch(/min-width:72px/i)
    expect(html).not.toMatch(/bgcolor="#9b1c1c"/i)
    expect(html).not.toMatch(/border-left:\s*2px/i)
    expect(html).not.toMatch(/max-"/i) // regression: width: regex must not eat max-width
    expect(html).toMatch(/Sistar Mortgage[\s\S]*>p:\s*</i)
    expect(html).toMatch(/width="100%"/i)
    // Content cell must NOT be width:100% or Gmail crushes the logo column.
    expect(html).not.toMatch(
      /width="72"[\s\S]*?<\/td>\s*<td[^>]*style="[^"]*width:\s*100%/i
    )
  })

  it('keeps company / phone / email rows tightly spaced', () => {
    const html = renderLoEmailSignatureHtml(null, profile)
    expect(html).toMatch(/margin-top:18px;line-height:1\.2;font-weight:700[^"]*">\s*Sistar Mortgage/i)
    expect(html).toMatch(/margin-top:1px;line-height:1\.2;color:#9b1c1c[\s\S]*>p:\s*</i)
    expect(html).toMatch(/margin-top:6px[\s\S]*alt="Facebook"/i)
  })

  it('keeps WARNING in brand red (advisory title grey)', () => {
    const html = renderLoEmailSignatureHtml(null, profile)
    expect(html).toMatch(
      /color:#9b1c1c[^>]*>\s*W A R N I N G!/i
    )
    expect(html).toMatch(
      /color:#6b7280[^>]*>[\s\S]*W I R E\s+F R A U D/i
    )
  })

  it('injects NMLS when a custom template omitted the token', () => {
    const html = renderLoEmailSignatureHtml(
      `<div style="margin-top:2px;color:#333333;">{{lo.title}}</div><div style="margin-top:6px;font-weight:700;color:#9b1c1c;">Sistar Mortgage</div>`,
      profile
    )
    expect(html).toContain('NMLS: #999')
    expect(html.indexOf('Loan Officer')).toBeLessThan(html.indexOf('NMLS: #999'))
    expect(html.indexOf('NMLS: #999')).toBeLessThan(html.indexOf('Sistar Mortgage'))
  })

  it('uses real social icon images (not letter placeholders)', () => {
    const html = getDefaultLoEmailSignatureHtmlTemplate()
    expect(html).toContain('/email-signature/facebook.png')
    expect(html).toContain('/email-signature/sistar-logo-mark.png')
    expect(html).toContain('alt="Facebook"')
    expect(html).toContain('alt="Twitter"')
    expect(html).toContain('alt="LinkedIn"')
    expect(html).toContain('alt="Instagram"')
    expect(html).toContain('instagram.com/sistar_mortgage_company')
    expect(html).toContain('/email-signature/instagram.png')
    expect(html).not.toContain('data:image/png;base64,')
    expect(html).not.toMatch(/>F<\/a>/)
    expect(html).not.toMatch(/>T<\/a>/)
  })

  it('keeps Instagram in custom templates and rewrites to the brand URL + hosted icon', () => {
    const stale = [
      '<td><a href="https://www.instagram.com/old-handle" title="Instagram">',
      '<img src="data:image/png;base64,AAA" alt="Instagram" width="22" height="22" />',
      '</a></td>'
    ].join('')
    const html = renderLoEmailSignatureHtml(stale, profile)
    expect(html).toContain('instagram.com/sistar_mortgage_company')
    expect(html).toContain('alt="Instagram"')
    expect(html).not.toContain('data:image/png;base64,AAA')
  })

  it('renders the phone row when the LO phone is present', () => {
    const html = renderLoEmailSignatureHtml(null, profile)
    expect(html).toContain('(586) 894-7969')
    expect(html).toMatch(/href="tel:5868947969"/)
    expect(html).toMatch(/>p:\s*</)
  })

  it('formats raw digit phones as US (xxx) xxx-xxxx in the signature', () => {
    const html = renderLoEmailSignatureHtml(null, {
      name: 'John Broker',
      email: 'hello+sistarlo@zanecoder.com',
      phone: '5123123323',
      nmls: '12345678'
    })
    expect(html).toContain('(512) 312-3323')
    expect(html).not.toMatch(/>5123123323</)
    expect(html).toMatch(/href="tel:5123123323"/)
  })

  it('keeps the p: label when phone is missing', () => {
    const html = renderLoEmailSignatureHtml(null, { name: 'Amy', email: 'a@b.com', phone: '' })
    expect(html).toMatch(/>p:\s*</)
    expect(html).not.toMatch(/href="tel:[^"]*\d/)
    expect(html).toContain('Sistar Mortgage')
    expect(html).toMatch(/>e:\s*</)
    expect(html.indexOf('>p:')).toBeLessThan(html.indexOf('>e:'))
  })

  it('top-aligns the company logo instead of vertically centering it', () => {
    const centered =
      '<td style="vertical-align:middle;padding-right:14px;width:88px;"><img src="x" alt="Logo" width="72" height="72" /></td>'
    const html = renderLoEmailSignatureHtml(centered, profile)
    expect(html).toContain('vertical-align:top')
    expect(html).not.toMatch(/vertical-align\s*:\s*middle[^"]*padding-right\s*:\s*14px/i)
  })

  it('keeps CTA/legal fluid so append can match the campaign template width', () => {
    const html = getDefaultLoEmailSignatureHtmlTemplate()
    expect(html).toMatch(
      /<table[^>]*width="100%"[^>]*style="[^"]*width:\s*100%[^"]*"[^>]*>[\s\S]*Apply Here[\s\S]*CONFIDENTIALITY NOTICE:/i
    )
    expect(html).not.toMatch(/max-width:\s*560px/i)
    // Signature must not impose its own fixed campaign column.
    expect(html).not.toMatch(/width="600"/i)
  })

  it('justifies wire-fraud and confidentiality body copy', () => {
    const html = getDefaultLoEmailSignatureHtmlTemplate()
    expect(html).toMatch(
      /text-align:justify[^>]*>[\s\S]*Sistar Mortgage will never ask you to pay by wiring money/i
    )
    expect(html).toMatch(/text-align:justify[^>]*>[\s\S]*This email transmission/i)
  })

  it('pretty-prints the default template for the HTML editor', () => {
    const html = getDefaultLoEmailSignatureHtmlTemplate()
    expect(html).toContain('\n')
    expect(html.trimStart().startsWith('<div')).toBe(true)
    const minified = html.replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim()
    expect(normalizeLoEmailSignatureHtml(html)).toBe(normalizeLoEmailSignatureHtml(minified))
    expect(formatLoEmailSignatureHtml(minified)).toContain('\n  <')
  })
})

describe('normalizeLoEmailSignatureHtmlInput', () => {
  it('stores null for blank and trims HTML', () => {
    expect(normalizeLoEmailSignatureHtmlInput('')).toBeNull()
    expect(normalizeLoEmailSignatureHtmlInput('  ')).toBeNull()
    expect(normalizeLoEmailSignatureHtmlInput('  <div>x</div>  ')).toBe('<div>x</div>')
  })
})

describe('detectEmailTemplateContentWidthPx', () => {
  it('reads the campaign content column (e.g. 600px email-container)', () => {
    const html = `
      <table class="email-container" width="600" style="width:600px;max-width:600px;margin:0 auto;background:#fff;">
        <tr><td>Body</td></tr>
      </table>`
    expect(detectEmailTemplateContentWidthPx(html)).toBe(600)
  })

  it('returns null for full-bleed email-container (100%) and ignores nested hero widths', () => {
    const html = `
      <table class="email-wrapper" width="100%" style="width:100%;">
        <tr><td>
          <table class="email-container" width="100%" style="width:100%;max-width:100%;">
            <tr><td>
              <img src="x" width="600" style="width:600px;max-width:600px;" />
              <table role="presentation" width="600" style="width:600px;"><tr><td>inner</td></tr></table>
            </td></tr>
          </table>
        </td></tr>
      </table>`
    expect(detectEmailTemplateContentWidthPx(html)).toBeNull()
  })

  it('still finds a centered 600 column without email-container (starter shape)', () => {
    const html = `
      <table width="100%" style="width:100%;"><tr><td align="center">
        <table role="presentation" width="600" style="width:600px;max-width:100%">
          <tr><td>Body</td></tr>
        </table>
      </td></tr></table>`
    expect(detectEmailTemplateContentWidthPx(html)).toBe(600)
  })

  it('returns null when no content width is present', () => {
    expect(detectEmailTemplateContentWidthPx('<p>Hi</p>')).toBeNull()
  })
})

describe('wrapLoEmailSignatureToTemplateWidth', () => {
  it('matches the detected campaign column and stays fluid below that width', () => {
    const wrapped = wrapLoEmailSignatureToTemplateWidth('<div>sig</div>', 600)
    expect(wrapped).toContain('align="center"')
    expect(wrapped).toContain('width="600"')
    expect(wrapped).toContain('max-width:600px')
    expect(wrapped).toMatch(/width:\s*100%;\s*max-width:\s*600px/i)
    expect(wrapped).toContain('width="100%"')
    expect(wrapped).not.toMatch(/margin:\s*0\s+auto/i)
    expect(wrapped).toContain('<div>sig</div>')
  })

  it('stays fluid when template width is unknown (no fake 600)', () => {
    const wrapped = wrapLoEmailSignatureToTemplateWidth('<div>sig</div>', null)
    expect(wrapped).toContain('width="100%"')
    expect(wrapped).toContain('max-width:100%')
    expect(wrapped).not.toContain('max-width:600px')
    expect(wrapped).not.toContain('width="600"')
    expect(wrapped).toContain('<div>sig</div>')
  })
})

describe('appendLoEmailSignature', () => {
  it('inserts above the unsubscribe footer and does not double-append', () => {
    const before =
      '<html><body><p>Hi</p><div data-marketing-unsubscribe-footer="1">unsub</div></body></html>'
    const once = appendLoEmailSignature(
      before,
      { name: 'Amy Li', email: 'amy@acme.com' },
      '<p>{{lo.name}}</p>'
    )
    expect(htmlHasLoEmailSignature(once)).toBe(true)
    expect(once.indexOf(EMAIL_LO_SIGNATURE_MARKER)).toBeLessThan(
      once.indexOf('data-marketing-unsubscribe-footer')
    )
    const twice = appendLoEmailSignature(once, { name: 'Amy', email: 'a@b.com' }, '<p>x</p>')
    expect(twice).toBe(once)
  })

  it('sizes the signature to the campaign template column, not the reverse', () => {
    const campaign = `
      <html><body>
        <table class="email-container" width="600" style="width:600px;max-width:600px;margin:0 auto;">
          <tr><td><p>Campaign body</p></td></tr>
        </table>
        <div data-marketing-unsubscribe-footer="1">unsub</div>
      </body></html>`
    const html = appendLoEmailSignature(campaign, {
      name: 'Amy Li',
      email: 'amy@acme.com'
    })
    const sigAt = html.indexOf('data-marketing-lo-signature')
    const sigChunk = html.slice(Math.max(0, sigAt - 480), sigAt + 120)
    expect(sigChunk).toMatch(/align="center"/i)
    expect(sigChunk).toMatch(/width="600"/i)
    expect(sigChunk).toMatch(/max-width:\s*600px/i)
    expect(sigChunk).toMatch(/width:\s*100%;\s*max-width:\s*600px/i)
    // Campaign container stays 600 — signature does not rewrite it.
    expect(html).toContain('class="email-container" width="600"')
    // Sibling after the container (never a row inside header/nav tables).
    const containerClose = html.indexOf('</table>', html.indexOf('email-container'))
    const unsubAt = html.indexOf('data-marketing-unsubscribe-footer')
    expect(sigAt).toBeGreaterThan(containerClose)
    expect(unsubAt).toBeGreaterThan(sigAt)
  })

  it('prefers email-container width over nested narrower presentation tables', () => {
    const html = `
      <table class="email-container" width="640" style="width:640px;margin:0 auto;">
        <tr><td>
          <table role="presentation" width="520" style="width:520px;"><tr><td>x</td></tr></table>
        </td></tr>
      </table>`
    expect(detectEmailTemplateContentWidthPx(html)).toBe(640)
  })

  it('does not inject a row into a multi-column email-container header', () => {
    const campaign = `
      <html><body>
        <table class="email-container" width="600" style="width:600px;margin:0 auto;">
          <tr>
            <td>havenly.</td>
            <td>Home</td><td>Properties</td><td>About us</td><td>Mortgage</td><td>Contact</td>
          </tr>
        </table>
        <div data-marketing-unsubscribe-footer="1">unsub</div>
      </body></html>`
    const html = appendLoEmailSignature(campaign, {
      name: 'John Broker',
      email: 'hello@example.com'
    })
    // Header row stays a single <tr> with the nav cells — signature is a sibling after </table>.
    expect(html).toMatch(
      /<td>havenly\.<\/td>\s*<td>Home<\/td>[\s\S]*<\/tr>\s*<\/table>[\s\S]*data-marketing-lo-signature/i
    )
    expect(html).not.toMatch(
      /<td>Contact<\/td>\s*<\/tr>\s*<tr>[\s\S]*data-marketing-lo-signature/i
    )
  })
})

describe('LO signature full responsiveness', () => {
  const profile = {
    name: 'John Broker',
    title: 'Loan Officer',
    email: 'hello+sistarlo@zanecoder.com',
    phone: '',
    nmls: '12345678'
  }

  const templateWidths = [320, 400, 480, 520, 600, 640, 680, 720] as const

  function campaignAtWidth(widthPx: number, extras = ''): string {
    return `
      <html><body>
        <table class="email-container" width="${widthPx}" style="width:${widthPx}px;max-width:${widthPx}px;margin:0 auto;">
          <tr><td>
            <p>Campaign body</p>
            ${extras}
          </td></tr>
        </table>
        <div data-marketing-unsubscribe-footer="1">unsub</div>
      </body></html>`
  }

  it('default render passes the responsive layout guard', () => {
    const html = renderLoEmailSignatureHtml(null, profile)
    expect(isLoEmailSignatureLayoutResponsive(html)).toBe(true)
  })

  it.each(templateWidths)(
    'matches template column width %i (centered + fluid below that px)',
    (widthPx) => {
      expect(detectEmailTemplateContentWidthPx(campaignAtWidth(widthPx))).toBe(widthPx)

      const html = appendLoEmailSignature(campaignAtWidth(widthPx), profile)
      const sigAt = html.indexOf(EMAIL_LO_SIGNATURE_MARKER)
      const sigChunk = html.slice(Math.max(0, sigAt - 480), sigAt + 400)
      // Same island as campaign card: detect N → max-width:Npx + width:100% + align=center.
      expect(sigChunk).toMatch(/align="center"/i)
      expect(sigChunk).toContain(`width="${widthPx}"`)
      expect(sigChunk).toContain(`max-width:${widthPx}px`)
      expect(sigChunk).toMatch(new RegExp(`width:\\s*100%;\\s*max-width:\\s*${widthPx}px`, 'i'))
      expect(sigChunk).toMatch(/width="100%"/i)
      expect(sigChunk).not.toMatch(/margin:\s*0\s+auto/i)
      expect(isLoEmailSignatureLayoutResponsive(html)).toBe(true)

      // Logo locked — never crushed beside text.
      expect(html).toMatch(/width="74"/i)
      expect(html).toMatch(/min-width:74px/i)
      expect(html).toMatch(/alt="Sistar Mortgage"/i)
      expect(html).toMatch(/min-width:72px/i)
      expect(html).not.toMatch(
        /width="72"[\s\S]*?<\/td>\s*<td[^>]*style="[^"]*width:\s*100%/i
      )

      // Contact + CTA + legal present and footer fills wrapper.
      expect(html).toContain('John Broker')
      expect(html).toContain('Sistar Mortgage')
      expect(html).toContain('Apply Here')
      expect(html).toContain('CONFIDENTIALITY NOTICE:')
      expect(html).toMatch(
        /<table[^>]*width="100%"[^>]*>[\s\S]*Apply Here[\s\S]*CONFIDENTIALITY NOTICE:/i
      )

      // Sibling of campaign table — does not break template markup.
      const containerClose = html.indexOf('</table>', html.indexOf('email-container'))
      expect(sigAt).toBeGreaterThan(containerClose)
    }
  )

  it('stays fluid when the campaign has no detectable column width', () => {
    const campaign = `
      <html><body>
        <div>Hello</div>
        <div data-marketing-unsubscribe-footer="1">unsub</div>
      </body></html>`
    const html = appendLoEmailSignature(campaign, profile)
    expect(detectEmailTemplateContentWidthPx(campaign)).toBeNull()
    expect(html).toContain('max-width:100%')
    expect(isLoEmailSignatureLayoutResponsive(html)).toBe(true)
    expect(html).toMatch(/alt="Sistar Mortgage"/i)
    expect(html).toMatch(/min-width:74px/i)
  })

  it('stays full-bleed for fluid email-container (does not lock to nested 600px)', () => {
    const campaign = `
      <html><body>
        <table class="email-container" width="100%" style="width:100%;max-width:100%;">
          <tr><td>
            <div style="background:#0b3d2e;color:#fff;">full width footer</div>
            <img src="x" width="600" style="width:600px;max-width:600px;" />
          </td></tr>
        </table>
        <div data-marketing-unsubscribe-footer="1">unsub</div>
      </body></html>`
    expect(detectEmailTemplateContentWidthPx(campaign)).toBeNull()
    const html = appendLoEmailSignature(campaign, profile)
    const containerClose = html.indexOf('</table>', html.indexOf('email-container'))
    const sigAt = html.indexOf(EMAIL_LO_SIGNATURE_MARKER)
    const wrapChunk = html.slice(containerClose, sigAt + 80)
    expect(wrapChunk).toMatch(/max-width:100%/i)
    expect(wrapChunk).not.toContain('max-width:600px')
    expect(wrapChunk).not.toContain('width="600"')
    expect(html).toMatch(/table-layout:\s*fixed/i)
    expect(isLoEmailSignatureLayoutResponsive(html)).toBe(true)
  })

  it('survives a legacy content-cell width:100% that used to hide the logo', () => {
    const legacy = `
      <div ${EMAIL_LO_SIGNATURE_MARKER}="1">
        <table>
          <tr>
            <td style="width:88px;vertical-align:middle;"><img src="x" alt="Sistar Mortgage" width="72" height="72" style="max-width:100%;" /></td>
            <td style="width:100%;padding-left:14px;border-left:2px solid #9b1c1c;">{{lo.name}}</td>
          </tr>
        </table>
        <table width="100%" style="width:100%;"><tr><td>Apply Here</td></tr>
        <tr><td>CONFIDENTIALITY NOTICE:</td></tr></table>
      </div>`
    const html = renderLoEmailSignatureHtml(legacy, profile)
    expect(isLoEmailSignatureLayoutResponsive(html)).toBe(true)
    expect(html).toMatch(/min-width:74px/i)
    expect(html).toMatch(/min-width:72px/i)
    expect(html).not.toMatch(
      /width="72"[\s\S]*?<\/td>\s*<td[^>]*style="[^"]*width:\s*100%/i
    )
  })

  it('does not collapse Havenly-style header columns when appending', () => {
    const campaign = campaignAtWidth(
      600,
      `<table width="100%"><tr>
        <td>havenly.</td>
        <td>Home</td><td>Properties</td><td>About us</td><td>Mortgage</td><td>Contact</td>
      </tr></table>`
    )
    const html = appendLoEmailSignature(campaign, profile)
    expect(html).toMatch(/<td>Home<\/td>\s*<td>Properties<\/td>\s*<td>About us<\/td>/i)
    expect(isLoEmailSignatureLayoutResponsive(html)).toBe(true)
  })
})

