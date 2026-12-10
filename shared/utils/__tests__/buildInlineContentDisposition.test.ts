import { describe, expect, it } from 'vitest'
import { buildInlineContentDisposition } from '../buildInlineContentDisposition'

describe('buildInlineContentDisposition', () => {
  it('keeps plain names readable', () => {
    expect(buildInlineContentDisposition('spring.pdf')).toBe(
      `inline; filename="spring.pdf"; filename*=UTF-8''spring.pdf`
    )
  })

  it('gives non-ASCII names a safe fallback plus the UTF-8 name', () => {
    const value = buildInlineContentDisposition('Spring Promo — Rate “Sheet”.pdf')
    expect(value).toContain('filename="Spring Promo _ Rate _Sheet_.pdf"')
    expect(value).toContain("filename*=UTF-8''Spring%20Promo%20%E2%80%94")
    expect(/^[\x20-\x7e]*$/.test(value)).toBe(true)
  })

  it('strips quotes, line breaks and header-breaking characters', () => {
    const value = buildInlineContentDisposition('a"b\r\nc;d.png')
    expect(value).toContain('filename="a_b c_d.png"')
    expect(value).not.toMatch(/[\r\n]/)
  })

  it('falls back when the name is empty', () => {
    expect(buildInlineContentDisposition('  ')).toContain('filename="flyer"')
  })
})
