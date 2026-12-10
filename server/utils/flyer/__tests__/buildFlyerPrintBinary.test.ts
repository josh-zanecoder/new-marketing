import { PDFDocument } from 'pdf-lib'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { buildFlyerPrintBinary } from '../buildFlyerPrintBinary'
import { loadTestFlyerAeFont } from './flyerAeTestFontLoader'
import { makeTestPng } from './flyerTestImages'
import { FLYER_AE_FIELD_NAME } from '~~/shared/constants/flyerAePlacement'
import { buildDefaultFlyerAePlacement } from '~~/shared/utils/buildDefaultFlyerAePlacement'

const values = { name: 'Jane Doe', phone: '', email: '' }
const placements = [buildDefaultFlyerAePlacement(FLYER_AE_FIELD_NAME, 0)]
const loadFont = loadTestFlyerAeFont
const PDF = 'application/pdf'

async function pdfBuffer(): Promise<Buffer> {
  const pdf = await PDFDocument.create()
  pdf.addPage([600, 800])
  return Buffer.from(await pdf.save())
}

/** Text a PDF reader extracts from the first page. */
async function firstPageText(bytes: Uint8Array): Promise<string> {
  const doc = await getDocument({ data: bytes.slice(), useSystemFonts: false }).promise
  const content = await (await doc.getPage(1)).getTextContent()
  await doc.destroy()
  return content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
}

describe('buildFlyerPrintBinary', () => {
  it('returns the original bytes when there are no placements', async () => {
    const buffer = await pdfBuffer()
    const out = await buildFlyerPrintBinary({
      buffer,
      contentType: PDF,
      placements: [],
      values,
      loadFont
    })
    expect(out.bytes).toBe(buffer)
    expect(out.contentType).toBe(PDF)
  })

  it('serves PNG / JPEG without placements as a one-page PDF (in-page print viewer)', async () => {
    const out = await buildFlyerPrintBinary({
      buffer: makeTestPng(10, 10),
      contentType: 'image/png',
      placements: [],
      values,
      loadFont
    })
    expect(out.contentType).toBe(PDF)
    expect((await PDFDocument.load(out.bytes)).getPageCount()).toBe(1)
  })

  it('prints an unreadable image without placements as-is', async () => {
    const buffer = Buffer.from([1, 2, 3])
    const out = await buildFlyerPrintBinary({
      buffer,
      contentType: 'image/png',
      placements: [],
      values,
      loadFont
    })
    expect(out.bytes).toBe(buffer)
    expect(out.contentType).toBe('image/png')
  })

  it('returns image types the editor does not support untouched', async () => {
    const buffer = Buffer.from([1, 2, 3])
    const out = await buildFlyerPrintBinary({
      buffer,
      contentType: 'image/webp',
      placements,
      values,
      loadFont
    })
    expect(out.bytes).toBe(buffer)
    expect(out.contentType).toBe('image/webp')
  })

  it('stamps PDFs that have placements', async () => {
    const buffer = await pdfBuffer()
    const out = await buildFlyerPrintBinary({
      buffer,
      contentType: PDF,
      placements,
      values,
      loadFont
    })
    expect(out.bytes).not.toBe(buffer)
    expect(out.bytes.byteLength).toBeGreaterThan(buffer.byteLength)
    expect(out.contentType).toBe(PDF)
  })

  it('turns PNG images with placements into a stamped one-page PDF', async () => {
    const out = await buildFlyerPrintBinary({
      buffer: makeTestPng(60, 90),
      contentType: 'image/png',
      placements,
      values,
      loadFont
    })
    expect(out.contentType).toBe(PDF)
    const pdf = await PDFDocument.load(out.bytes)
    expect(pdf.getPageCount()).toBe(1)
    expect(await firstPageText(out.bytes)).toContain('Jane Doe')
  })

  it('maps unreadable PDFs to a 422 error', async () => {
    await expect(
      buildFlyerPrintBinary({
        buffer: Buffer.from('not a pdf'),
        contentType: PDF,
        placements,
        values,
        loadFont
      })
    ).rejects.toMatchObject({ statusCode: 422 })
  })

  it('maps unreadable images to a 422 error', async () => {
    await expect(
      buildFlyerPrintBinary({
        buffer: Buffer.from('not a png'),
        contentType: 'image/png',
        placements,
        values,
        loadFont
      })
    ).rejects.toMatchObject({ statusCode: 422 })
  })
})
