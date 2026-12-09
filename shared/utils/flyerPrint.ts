import { attachNativePrintTriggers, PRINT_RETRY_MS } from './attachNativePrintTriggers'
import { buildFlyerImagePrintHtml } from './buildFlyerImagePrintHtml'
import { buildFlyerFileUrl, buildFlyerPrintFileUrl } from './flyerFileUrl'
import { isFlyerAeEditableMime, isFlyerAeImageMime, isFlyerPdfMime } from './flyerUpload'

/**
 * Same-origin URL of the copy that prints: the print endpoint for PNG / JPEG (served as a PDF)
 * and for PDFs with AE info (stamped); otherwise the upload.
 */
export function resolveFlyerPrintUrl(input: {
  url: string
  flyerId?: string
  contentType?: string
  withAeInfo?: boolean
  aeRevision?: number
}): string {
  const flyerId = String(input.flyerId ?? '').trim()
  const contentType = input.contentType || ''
  if (isFlyerAeImageMime(contentType) || (input.withAeInfo && isFlyerAeEditableMime(contentType))) {
    const stampedUrl = buildFlyerPrintFileUrl(flyerId, input.aeRevision)
    if (stampedUrl) return stampedUrl
  }
  return buildFlyerFileUrl(flyerId) || String(input.url ?? '').trim()
}

/** True when the printed copy is a PDF (PDF upload, or PNG / JPEG served as a PDF by the print endpoint). */
export function flyerPrintsAsPdf(input: {
  contentType?: string
  withAeInfo?: boolean
}): boolean {
  const contentType = input.contentType || ''
  return isFlyerPdfMime(contentType) || isFlyerAeImageMime(contentType)
}

/** PDF: open native browser viewer on the file URL, then print. */
function openPdfFlyerForPrint(printUrl: string): boolean {
  const win = window.open(printUrl, '_blank')
  if (!win) return false
  attachNativePrintTriggers(win)
  return true
}

/**
 * Image / non-PDF: print via a blank HTML page with `@page { margin: 0 }`
 * so Chrome does not stamp date + URL headers/footers (unlike raw image URLs).
 */
function openImageFlyerForPrint(printUrl: string, name?: string): boolean {
  const win = window.open('', '_blank')
  if (!win) return false

  const html = buildFlyerImagePrintHtml({ src: printUrl, name })
  try {
    win.document.open()
    win.document.write(html)
    win.document.close()
  } catch {
    try {
      win.close()
    } catch {
      // ignore
    }
    return false
  }

  const img = win.document.querySelector('img')
  let printed = false
  const triggerPrint = () => {
    if (printed) return
    try {
      if (win.closed) return
      win.focus()
      win.print()
      printed = true
    } catch {
      // ignore: image may still be decoding
    }
  }

  if (img) {
    if (img.complete) {
      window.setTimeout(triggerPrint, 50)
    } else {
      img.addEventListener('load', () => window.setTimeout(triggerPrint, 50), { once: true })
      img.addEventListener('error', () => window.setTimeout(triggerPrint, 50), { once: true })
    }
  }

  for (const delay of PRINT_RETRY_MS) {
    window.setTimeout(triggerPrint, delay)
  }

  try {
    win.addEventListener('afterprint', () => {
      try {
        win.close()
      } catch {
        // ignore
      }
    })
  } catch {
    // ignore
  }

  return true
}

/**
 * Open the flyer and auto-trigger print.
 * PDFs use the native file viewer; images use a marginless HTML print sheet
 * (no date/URL chrome that raw image tabs get in Chrome).
 */
export function openFlyerForPrint(input: {
  url: string
  flyerId?: string
  name?: string
  contentType?: string
  /** PDF / PNG / JPEG: print the server-stamped copy with the version's AE info. */
  withAeInfo?: boolean
  /** Saved version to stamp (with `withAeInfo`); omitted = the version in use. */
  aeRevision?: number
}): boolean {
  if (typeof window === 'undefined') return false

  const printUrl = resolveFlyerPrintUrl(input)
  if (!printUrl) return false

  if (flyerPrintsAsPdf(input)) {
    return openPdfFlyerForPrint(printUrl)
  }

  return openImageFlyerForPrint(printUrl, input.name)
}
