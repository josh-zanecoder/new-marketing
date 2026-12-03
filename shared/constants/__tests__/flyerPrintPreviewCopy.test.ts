import { describe, expect, it } from 'vitest'
import { FLYER_PRINT_PREVIEW_DOWNLOAD, FLYER_PRINT_PREVIEW_PRINT } from '../flyerPrintPreviewCopy'

describe('flyerPrintPreviewCopy', () => {
  it('labels the print preview actions like Doc Request', () => {
    expect(FLYER_PRINT_PREVIEW_PRINT).toBe('Print')
    expect(FLYER_PRINT_PREVIEW_DOWNLOAD).toBe('Download')
  })
})
