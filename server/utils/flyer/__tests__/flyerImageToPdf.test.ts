import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import {
  FLYER_IMAGE_ROTATED_MESSAGE,
  FLYER_IMAGE_UNREADABLE_MESSAGE,
  flyerImageToPdf
} from '../flyerImageToPdf'
import { makeTestJpeg, makeTestPng } from './flyerTestImages'
import { FLYER_AE_IMAGE_PAGE_WIDTH_PT } from '~~/shared/constants/flyerAeImagePage'

async function firstPageSize(bytes: Uint8Array) {
  const pdf = await PDFDocument.load(bytes)
  expect(pdf.getPageCount()).toBe(1)
  return pdf.getPage(0).getSize()
}

describe('flyerImageToPdf', () => {
  it('wraps a PNG in a one-page PDF with the fixed page width', async () => {
    const size = await firstPageSize(await flyerImageToPdf(makeTestPng(40, 80), 'image/png'))
    expect(size.width).toBe(FLYER_AE_IMAGE_PAGE_WIDTH_PT)
    expect(size.height).toBe(FLYER_AE_IMAGE_PAGE_WIDTH_PT * 2)
  })

  it('wraps a JPEG and accepts image/jpg', async () => {
    const size = await firstPageSize(await flyerImageToPdf(makeTestJpeg(100, 50), 'image/jpg'))
    expect(size.width).toBe(FLYER_AE_IMAGE_PAGE_WIDTH_PT)
    expect(size.height).toBe(FLYER_AE_IMAGE_PAGE_WIDTH_PT / 2)
  })

  it('rejects photos rotated by EXIF (they would print sideways)', async () => {
    await expect(flyerImageToPdf(makeTestJpeg(100, 50, 6), 'image/jpeg')).rejects.toMatchObject({
      message: FLYER_IMAGE_ROTATED_MESSAGE
    })
  })

  it('rejects damaged and unsupported images', async () => {
    await expect(flyerImageToPdf(Buffer.from('nope'), 'image/png')).rejects.toMatchObject({
      message: FLYER_IMAGE_UNREADABLE_MESSAGE
    })
    await expect(flyerImageToPdf(makeTestPng(4, 4), 'image/webp')).rejects.toMatchObject({
      message: FLYER_IMAGE_UNREADABLE_MESSAGE
    })
  })
})
