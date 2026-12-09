import { describe, expect, it } from 'vitest'
import { FLYER_PRINT_PREVIEW_DOWNLOAD, FLYER_PRINT_PREVIEW_TITLE } from '../flyerPrintPreviewCopy'

describe('flyerPrintPreviewCopy', () => {
  it('labels the print preview actions like Doc Request', () => {
    expect(FLYER_PRINT_PREVIEW_TITLE).toBe('Print preview')
    expect(FLYER_PRINT_PREVIEW_DOWNLOAD).toBe('Download')
  })
})
