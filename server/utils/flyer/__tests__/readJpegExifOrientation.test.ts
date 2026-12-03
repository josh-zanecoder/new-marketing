import { describe, expect, it } from 'vitest'
import { readJpegExifOrientation } from '../readJpegExifOrientation'
import { makeTestJpeg } from './flyerTestImages'

describe('readJpegExifOrientation', () => {
  it('reads the EXIF orientation tag', () => {
    expect(readJpegExifOrientation(makeTestJpeg(10, 10, 6))).toBe(6)
    expect(readJpegExifOrientation(makeTestJpeg(10, 10, 1))).toBe(1)
  })

  it('treats JPEGs without EXIF, and non-JPEG bytes, as upright', () => {
    expect(readJpegExifOrientation(makeTestJpeg(10, 10))).toBe(1)
    expect(readJpegExifOrientation(Buffer.from([1, 2, 3, 4, 5]))).toBe(1)
  })
})
