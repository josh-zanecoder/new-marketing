import { PDFDict, PDFDocument, PDFName, StandardFonts } from 'pdf-lib'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import {
  FlyerPdfStampError,
  getFlyerPdfPageCount,
  stampFlyerAeOnPdf
} from '../stampFlyerAeOnPdf'
import { loadTestFlyerAeFont } from './flyerAeTestFontLoader'
import {
  FLYER_AE_FIELD_EMAIL,
  FLYER_AE_FIELD_NAME,
  FLYER_AE_FIELD_PHONE
} from '~~/shared/constants/flyerAePlacement'
import { buildDefaultFlyerAePlacement } from '~~/shared/utils/buildDefaultFlyerAePlacement'

async function makePdf(pages = 1): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  for (let i = 0; i < pages; i += 1) pdf.addPage([600, 800])
  return pdf.save()
}

/** Text a PDF reader extracts from one page (custom fonts encode glyph ids, not ASCII). */
async function pageText(bytes: Uint8Array, pageIndex: number): Promise<string> {
  const doc = await getDocument({ data: bytes.slice(), useSystemFonts: false }).promise
  const page = await doc.getPage(pageIndex + 1)
  const content = await page.getTextContent()
  await doc.destroy()
  return content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
}

/** `/BaseFont` names of every font embedded in the document. */
async function baseFontsOf(bytes: Uint8Array): Promise<string[]> {
  const pdf = await PDFDocument.load(bytes)
  return pdf.context
    .enumerateIndirectObjects()
    .map(([, object]) => (object instanceof PDFDict ? object.get(PDFName.of('BaseFont')) : undefined))
    .filter((name): name is NonNullable<typeof name> => name !== undefined)
    .map(String)
}

/**
 * A PDF with an incremental Catalog update (same shape as ReportLab + C2PA files:
 * the Catalog is rewritten as `N 1 obj` in a second revision). Stamping these used
 * to produce a blank page when pdf-lib saved with object streams.
 */
async function makeIncrementallyUpdatedPdf(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([600, 800])
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  page.drawText('Original hello', { x: 50, y: 700, size: 14, font })
  const base = await pdf.save({ useObjectStreams: false })

  let catalogRef = ''
  let pagesRef = ''
  let maxObject = 0
  const loaded = await PDFDocument.load(base)
  loaded.context.enumerateIndirectObjects().forEach(([ref, object]) => {
    maxObject = Math.max(maxObject, ref.objectNumber)
    if (!(object instanceof PDFDict)) return
    if (String(object.get(PDFName.of('Type'))) !== '/Catalog') return
    catalogRef = `${ref.objectNumber} ${ref.generationNumber}`
    pagesRef = String(object.get(PDFName.of('Pages')))
  })
  const [catalogNumber, catalogGeneration] = catalogRef.split(' ').map(Number)
  const prevStartXref = Number(/startxref\s+(\d+)/.exec(new TextDecoder().decode(base))?.[1])
  const catalogOffset = base.length + 1
  const updatedCatalog =
    `\n${catalogNumber} ${catalogGeneration + 1} obj\n` +
    `<< /Type /Catalog /Pages ${pagesRef} >>\nendobj\n`
  const xrefOffset = catalogOffset + updatedCatalog.length
  const xref =
    `xref\n${catalogNumber} 1\n` +
    `${String(catalogOffset).padStart(10, '0')} 00000 n \n`
  const trailer =
    `trailer\n<< /Size ${maxObject + 1} /Root ${catalogNumber} ${catalogGeneration + 1} R ` +
    `/Prev ${prevStartXref} >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  const encoder = new TextEncoder()
  const head = encoder.encode(updatedCatalog + xref + trailer)
  const out = new Uint8Array(base.length + head.length)
  out.set(base)
  out.set(head, base.length)
  return out
}

const values = { name: 'Jane Doe', phone: '555-0100', email: 'jane@example.com' }
const stamp = (
  bytes: Uint8Array,
  placements: Parameters<typeof stampFlyerAeOnPdf>[1],
  stampValues: Parameters<typeof stampFlyerAeOnPdf>[2] = values
) => stampFlyerAeOnPdf(bytes, placements, stampValues, loadTestFlyerAeFont)

describe('stampFlyerAeOnPdf', () => {
  it('draws the AE values on the placed page and leaves the input untouched', async () => {
    const original = await makePdf(2)
    const before = Buffer.from(original).toString('hex')

    const stamped = await stamp(original, [
      buildDefaultFlyerAePlacement(FLYER_AE_FIELD_NAME, 1),
      buildDefaultFlyerAePlacement(FLYER_AE_FIELD_EMAIL, 1)
    ])

    expect(Buffer.from(original).toString('hex')).toBe(before)
    expect(await getFlyerPdfPageCount(stamped)).toBe(2)
    const page1 = await pageText(stamped, 1)
    expect(page1).toContain('Jane Doe')
    expect(page1).toContain('jane@example.com')
    expect((await pageText(stamped, 0)).trim()).toBe('')
  })

  it('skips empty values and placements on missing pages', async () => {
    const stamped = await stamp(
      await makePdf(1),
      [
        buildDefaultFlyerAePlacement(FLYER_AE_FIELD_PHONE, 0),
        buildDefaultFlyerAePlacement(FLYER_AE_FIELD_NAME, 5)
      ],
      { name: 'Jane', phone: '   ', email: '' }
    )
    expect((await pageText(stamped, 0)).trim()).toBe('')
    expect(await baseFontsOf(stamped)).toEqual([])
  })

  it('drops characters the bundled font cannot encode instead of failing', async () => {
    const stamped = await stamp(
      await makePdf(1),
      [buildDefaultFlyerAePlacement(FLYER_AE_FIELD_NAME, 0)],
      { ...values, name: 'Ann \u4e2d' }
    )
    expect(await pageText(stamped, 0)).toContain('Ann')
  })

  it('embeds the look-alike face for each TipTap font (subset, once per face)', async () => {
    const stamped = await stamp(await makePdf(1), [
      { ...buildDefaultFlyerAePlacement(FLYER_AE_FIELD_NAME, 0), font: 'Times New Roman', bold: true },
      { ...buildDefaultFlyerAePlacement(FLYER_AE_FIELD_PHONE, 0), font: 'Courier New' },
      { ...buildDefaultFlyerAePlacement(FLYER_AE_FIELD_EMAIL, 0), font: 'Courier' }
    ])
    const fonts = [...new Set(await baseFontsOf(stamped))].map((name) => name.replace(/-\d+$/, ''))
    expect(fonts.sort()).toEqual(['/CourierPrime-Regular', '/Tinos-Bold'])
  })

  it('keeps incrementally updated PDFs readable after stamping (no blank page)', async () => {
    const original = await makeIncrementallyUpdatedPdf()
    expect(await pageText(original, 0)).toContain('Original hello')

    const stamped = await stamp(original, [buildDefaultFlyerAePlacement(FLYER_AE_FIELD_NAME, 0)])

    expect(await getFlyerPdfPageCount(stamped)).toBe(1)
    const text = await pageText(stamped, 0)
    expect(text).toContain('Original hello')
    expect(text).toContain('Jane Doe')
  })

  it('throws a typed error for unreadable PDFs', async () => {
    await expect(getFlyerPdfPageCount(new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(
      FlyerPdfStampError
    )
  })
})
