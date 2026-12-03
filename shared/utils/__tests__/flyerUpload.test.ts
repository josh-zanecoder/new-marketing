import { describe, expect, it } from 'vitest'
import {
  extensionForFlyerMime,
  isAllowedFlyerMime,
  isFlyerAeEditableMime,
  isFlyerAeImageMime,
  isFlyerImageMime,
  isFlyerPdfMime,
  normalizeFlyerMime,
  parseFlyerDataUrl
} from '../flyerUpload'

describe('flyerUpload', () => {
  it('normalizes and allows printable flyer MIME types', () => {
    expect(normalizeFlyerMime('image/JPG')).toBe('image/jpeg')
    expect(isAllowedFlyerMime('application/pdf')).toBe(true)
    expect(isAllowedFlyerMime('image/png')).toBe(true)
    expect(isAllowedFlyerMime('text/plain')).toBe(false)
    expect(isFlyerPdfMime('application/pdf')).toBe(true)
    expect(isFlyerImageMime('image/webp')).toBe(true)
  })

  it('supports AE info on PDFs and PNG / JPEG images only', () => {
    expect(isFlyerAeImageMime('image/png')).toBe(true)
    expect(isFlyerAeImageMime('image/JPG')).toBe(true)
    expect(isFlyerAeImageMime('image/webp')).toBe(false)
    expect(isFlyerAeImageMime('image/gif')).toBe(false)
    expect(isFlyerAeEditableMime('application/pdf')).toBe(true)
    expect(isFlyerAeEditableMime('image/jpeg')).toBe(true)
    expect(isFlyerAeEditableMime('image/gif')).toBe(false)
  })

  it('maps extensions and parses data URLs', () => {
    expect(extensionForFlyerMime('application/pdf')).toBe('pdf')
    expect(extensionForFlyerMime('image/png')).toBe('png')

    const parsed = parseFlyerDataUrl('data:application/pdf;base64,JVBERi0=')
    expect(parsed).toEqual({ mime: 'application/pdf', base64: 'JVBERi0=' })
    expect(parseFlyerDataUrl('data:text/plain;base64,YQ==')).toBeNull()
  })
})
