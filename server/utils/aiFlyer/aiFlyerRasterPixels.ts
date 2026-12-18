import { deflateSync } from 'node:zlib'
import { Resvg } from '@resvg/resvg-js'

export type AiFlyerRgbaImage = {
  width: number
  height: number
  /** Straight (non-premultiplied) RGBA, row-major. */
  data: Uint8Array
}

/** Decode a PNG/JPEG/GIF to straight RGBA, resized to width×height. */
export function decodeAiFlyerRasterToRgba(input: {
  base64: string
  mime: string
  width: number
  height: number
}): AiFlyerRgbaImage {
  const { width, height } = input
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><image width="${width}" height="${height}" preserveAspectRatio="none" href="data:${input.mime};base64,${input.base64}"/></svg>`
  const rendered = new Resvg(svg, { fitTo: { mode: 'original' } }).render()
  const data = new Uint8Array(rendered.pixels)
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]!
    if (a > 0 && a < 255) {
      data[i] = Math.min(255, Math.round((data[i]! * 255) / a))
      data[i + 1] = Math.min(255, Math.round((data[i + 1]! * 255) / a))
      data[i + 2] = Math.min(255, Math.round((data[i + 2]! * 255) / a))
    }
  }
  return { width: rendered.width, height: rendered.height, data }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, payload: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(payload.length)
  const typed = Buffer.concat([Buffer.from(type, 'ascii'), payload])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(typed))
  return Buffer.concat([length, typed, crc])
}

/** Encode straight RGBA as a PNG (base64). */
export function encodeAiFlyerRgbaPngBase64(image: AiFlyerRgbaImage): string {
  const { width, height, data } = image
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    Buffer.from(data.buffer, data.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ]).toString('base64')
}
