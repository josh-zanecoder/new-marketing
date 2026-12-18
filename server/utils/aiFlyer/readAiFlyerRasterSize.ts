import type { AiFlyerStampSize } from '~~/shared/utils/aiFlyerComplianceStampLayout'

export type AiFlyerStampableMime = 'image/png' | 'image/jpeg' | 'image/gif'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function isPng(bytes: Buffer): boolean {
  return bytes.length >= 24 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)
}

function isJpeg(bytes: Buffer): boolean {
  return bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8
}

function isGif(bytes: Buffer): boolean {
  return bytes.length >= 10 && bytes.toString('ascii', 0, 4) === 'GIF8'
}

function jpegSize(bytes: Buffer): AiFlyerStampSize | null {
  let offset = 2
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = bytes[offset + 1]!
    if (marker === 0xff) {
      offset += 1
      continue
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    const segmentLength = bytes.readUInt16BE(offset + 2)
    const isStartOfFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isStartOfFrame) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) }
    }
    offset += 2 + segmentLength
  }
  return null
}

/** Pixel size + mime for images the compliance stamp can composite (PNG, JPEG, GIF). */
export function readAiFlyerRasterSize(
  bytes: Buffer
): (AiFlyerStampSize & { mime: AiFlyerStampableMime }) | null {
  if (isPng(bytes)) {
    return { mime: 'image/png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
  }
  if (isJpeg(bytes)) {
    const size = jpegSize(bytes)
    return size ? { mime: 'image/jpeg', ...size } : null
  }
  if (isGif(bytes)) {
    return { mime: 'image/gif', width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) }
  }
  return null
}
