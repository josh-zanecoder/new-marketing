import { describe, expect, it } from 'vitest'
import { deserializeEmailEditorHtml } from '../emailEditorHtml'
import { hardenEmailIconImageWidths } from '../emailEditorIconWidths'

describe('hardenEmailIconImageWidths', () => {
  it('bakes Beefree wrapper max-width onto width:100% icon imgs', () => {
    const html = `
      <div style="max-width: 65.417px;">
        <img src="https://example.com/icon.png" style="display: block; height: auto; border: 0; width: 100%;" width="65.417" alt="" height="auto">
      </div>
    `
    const next = hardenEmailIconImageWidths(html)
    expect(next).toMatch(/width:\s*65px/i)
    expect(next).toMatch(/max-width:\s*65px/i)
    expect(next).toMatch(/min-width:\s*65px/i)
    expect(next).toMatch(/\bwidth="65"/)
    expect(next).not.toMatch(/width:\s*100%/i)
  })

  it('leaves hero images (≥ 280px) fluid', () => {
    const html = `
      <div class="fullWidth" style="max-width: 785px;">
        <img src="https://example.com/banner.png" style="display: block; height: auto; border: 0; width: 100%;" width="785" alt="" height="auto">
      </div>
    `
    const next = hardenEmailIconImageWidths(html)
    expect(next).toContain('width: 100%')
    expect(next).toContain('width="785"')
    expect(next).not.toMatch(/min-width:\s*785px/i)
  })

  it('hardens small width-attr imgs even without a wrapper', () => {
    const html =
      '<img src="x.png" style="display:block;width:100%;max-width:100%;height:auto;border:0;" width="68.688" alt="" />'
    const next = hardenEmailIconImageWidths(html)
    expect(next).toMatch(/width:\s*69px/i)
    expect(next).toMatch(/max-width:\s*69px/i)
    expect(next).toMatch(/\bwidth="69"/)
  })

  it('runs through deserializeEmailEditorHtml for Grapes load', () => {
    const doc = `<!DOCTYPE html><html lang="en"><head><title></title></head><body>
      <div style="max-width: 65.417px;"><img src="icon.png" style="display: block; width: 100%;" width="65.417" alt=""></div>
      <div style="max-width: 785px;"><img src="hero.png" style="display: block; width: 100%;" width="785" alt=""></div>
    </body></html>`
    const loaded = deserializeEmailEditorHtml(doc)
    expect(loaded).toMatch(/width:\s*65px/i)
    expect(loaded).toMatch(/min-width:\s*65px/i)
    expect(loaded).toContain('width="785"')
    expect(loaded).toContain('width: 100%')
  })
})
