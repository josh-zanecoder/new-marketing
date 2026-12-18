import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { AI_FLYER_FOOTER_FONT_FILES } from '~~/shared/constants/aiFlyerFooterFontMetrics'
import { FLYER_AE_FONT_ASSET_DIR } from '~~/shared/constants/flyerAeFont'
import { loadFlyerAeFontFile } from '../flyer/loadFlyerAeFontFile'

const WOFF_SIGNATURE = 0x774f4646

/** WOFF 1.0 → plain TrueType/OpenType bytes (resvg cannot read WOFF). */
export function aiFlyerWoffToSfnt(woff: Uint8Array): Buffer {
  const src = Buffer.from(woff.buffer, woff.byteOffset, woff.byteLength)
  if (src.readUInt32BE(0) !== WOFF_SIGNATURE) throw new Error('Font is not WOFF 1.0')
  const flavor = src.readUInt32BE(4)
  const numTables = src.readUInt16BE(12)
  const tables: { tag: number; checksum: number; data: Buffer }[] = []
  for (let i = 0; i < numTables; i += 1) {
    const entry = 44 + i * 20
    const offset = src.readUInt32BE(entry + 4)
    const compLength = src.readUInt32BE(entry + 8)
    const origLength = src.readUInt32BE(entry + 12)
    const raw = src.subarray(offset, offset + compLength)
    tables.push({
      tag: src.readUInt32BE(entry),
      checksum: src.readUInt32BE(entry + 16),
      data: compLength < origLength ? inflateSync(raw) : raw
    })
  }

  const entrySelector = Math.floor(Math.log2(numTables))
  const searchRange = 2 ** entrySelector * 16
  const pad4 = (n: number) => (n + 3) & ~3
  let offset = 12 + numTables * 16
  const out = Buffer.alloc(offset + tables.reduce((sum, t) => sum + pad4(t.data.length), 0))
  out.writeUInt32BE(flavor, 0)
  out.writeUInt16BE(numTables, 4)
  out.writeUInt16BE(searchRange, 6)
  out.writeUInt16BE(entrySelector, 8)
  out.writeUInt16BE(numTables * 16 - searchRange, 10)
  tables.forEach((table, i) => {
    const record = 12 + i * 16
    out.writeUInt32BE(table.tag, record)
    out.writeUInt32BE(table.checksum, record + 4)
    out.writeUInt32BE(offset, record + 8)
    out.writeUInt32BE(table.data.length, record + 12)
    table.data.copy(out, offset)
    offset += pad4(table.data.length)
  })
  return out
}

async function readBundledWoff(file: string): Promise<Uint8Array> {
  try {
    return await loadFlyerAeFontFile(file)
  } catch {
    // Outside Nitro (unit tests) the server-asset storage is unavailable; read the source file.
    return new Uint8Array(await readFile(join(process.cwd(), 'server/assets', FLYER_AE_FONT_ASSET_DIR, file)))
  }
}

let fontFilesPromise: Promise<string[]> | null = null

/**
 * Local TTF paths for the footer font. The production image (alpine) has no
 * system fonts, so footer text must be rendered with these files only.
 */
export function ensureAiFlyerFooterFontFiles(): Promise<string[]> {
  fontFilesPromise ??= (async () => {
    const dir = join(tmpdir(), 'ai-flyer-footer-fonts')
    await mkdir(dir, { recursive: true })
    return Promise.all(
      Object.values(AI_FLYER_FOOTER_FONT_FILES).map(async (file) => {
        const path = join(dir, file.replace(/\.woff$/, '.ttf'))
        await writeFile(path, aiFlyerWoffToSfnt(await readBundledWoff(file)))
        return path
      })
    )
  })().catch((error) => {
    fontFilesPromise = null
    throw error
  })
  return fontFilesPromise
}
