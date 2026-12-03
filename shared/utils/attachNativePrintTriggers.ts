/** Delays (ms) at which `print()` is retried while the new tab finishes loading. */
export const PRINT_RETRY_MS = [500, 1200, 2200] as const

/**
 * Trigger `print()` once a PDF opened in `win` is ready (on load, plus retries while the
 * browser PDF viewer boots) and close the tab after printing.
 */
export function attachNativePrintTriggers(win: Window): void {
  let printed = false
  const triggerPrint = () => {
    if (printed) return
    try {
      if (win.closed) return
      win.focus()
      win.print()
      printed = true
    } catch {
      // PDF plugin may not be ready yet; retries handle that.
    }
  }

  const onLoad = () => {
    window.setTimeout(triggerPrint, 300)
  }

  try {
    win.addEventListener('load', onLoad)
  } catch {
    // ignore: some browsers restrict access briefly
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
}
