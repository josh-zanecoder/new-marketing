const JPEG_SOI = 0xffd8
const MARKER_START = 0xff
const MARKER_APP1 = 0xe1
const MARKER_SOS = 0xda
const EXIF_HEADER = 'Exif\0\0'
const EXIF_HEADER_LENGTH = 6
const TIFF_LITTLE_ENDIAN = 0x4949
const ORIENTATION_TAG = 0x0112
const IFD_ENTRY_BYTES = 12
const ORIENTATION_NORMAL = 1

/**
 * EXIF orientation of a JPEG (1 = upright). Browsers rotate such photos when displaying them,
 * PDF embedding does not, so callers use this to spot photos that would print sideways.
 * Returns 1 when there is no EXIF data or it cannot be read.
 */
export function readJpegExifOrientation(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.byteLength < 4 || view.getUint16(0) !== JPEG_SOI) return ORIENTATION_NORMAL

  let offset = 2
  while (offset + 4 <= bytes.byteLength && view.getUint8(offset) === MARKER_START) {
    const marker = view.getUint8(offset + 1)
    if (marker === MARKER_SOS) break
    const segmentLength = view.getUint16(offset + 2)
    if (marker === MARKER_APP1) {
      const orientation = readOrientationFromApp1(view, offset + 4, offset + 2 + segmentLength)
      if (orientation !== null) return orientation
    }
    offset += 2 + segmentLength
  }
  return ORIENTATION_NORMAL
}

function readOrientationFromApp1(view: DataView, start: number, end: number): number | null {
  const limit = Math.min(end, view.byteLength)
  if (start + EXIF_HEADER_LENGTH + 8 > limit) return null
  for (let i = 0; i < EXIF_HEADER_LENGTH; i += 1) {
    if (view.getUint8(start + i) !== EXIF_HEADER.charCodeAt(i)) return null
  }

  const tiff = start + EXIF_HEADER_LENGTH
  const little = view.getUint16(tiff) === TIFF_LITTLE_ENDIAN
  const ifd = tiff + view.getUint32(tiff + 4, little)
  if (ifd + 2 > limit) return null

  const entryCount = view.getUint16(ifd, little)
  for (let index = 0; index < entryCount; index += 1) {
    const entry = ifd + 2 + index * IFD_ENTRY_BYTES
    if (entry + IFD_ENTRY_BYTES > limit) return null
    if (view.getUint16(entry, little) === ORIENTATION_TAG) return view.getUint16(entry + 8, little)
  }
  return null
}
