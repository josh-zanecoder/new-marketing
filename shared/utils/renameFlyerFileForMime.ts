import { extensionForFlyerMime } from './flyerUpload'

/** `flyer.png` → `flyer.pdf` when the served copy has a different type than the upload. */
export function renameFlyerFileForMime(fileName: string, mime: string): string {
  const extension = extensionForFlyerMime(mime)
  const dot = fileName.lastIndexOf('.')
  const base = dot > 0 ? fileName.slice(0, dot) : fileName
  return `${base}.${extension}`
}
