import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  EMAIL_PREVIEW_DESIGN_WIDTH,
  EMAIL_PREVIEW_MOBILE_FRAME_MAX_WIDTH,
  applyEmailPreviewMobileFit,
  buildEmailPreviewSrcdoc,
  emailPreviewFitScale
} from '../emailPreviewSrcdoc'

describe('emailPreviewFitScale', () => {
  it('scales a 600px email down to the phone frame width', () => {
    expect(emailPreviewFitScale(390)).toBeCloseTo(390 / 600)
    expect(emailPreviewFitScale(320)).toBeCloseTo(320 / 600)
  })

  it('does not upscale when the frame is wider than the design', () => {
    expect(emailPreviewFitScale(800)).toBe(1)
    expect(emailPreviewFitScale(EMAIL_PREVIEW_DESIGN_WIDTH)).toBe(1)
  })

  it('returns 1 for invalid widths', () => {
    expect(emailPreviewFitScale(0)).toBe(1)
    expect(emailPreviewFitScale(-10)).toBe(1)
  })
})

describe('buildEmailPreviewSrcdoc', () => {
  it('keeps desktop preview unscaled', () => {
    const src = buildEmailPreviewSrcdoc('<p>Hi</p>', { mode: 'desktop', frameWidthPx: 680 })
    expect(src).toContain('data-preview-scale="1"')
    expect(src).not.toContain('transform:scale')
    expect(src).toContain('<p>Hi</p>')
  })

  it('scales mobile preview so a 600px design fits the measured phone width', () => {
    const frame = 360
    const src = buildEmailPreviewSrcdoc('<table width="600"><tr><td>Hi</td></tr></table>', {
      mode: 'mobile',
      frameWidthPx: frame
    })
    const scale = frame / EMAIL_PREVIEW_DESIGN_WIDTH
    expect(src).toContain(`data-preview-scale="${scale}"`)
    expect(src).toContain(`transform:scale(${scale})`)
    expect(src).toContain('id="preview-wrap"')
    expect(src).toContain(`width:${EMAIL_PREVIEW_DESIGN_WIDTH}px`)
  })

  it('defaults mobile fit to the 390px phone frame when width is unknown', () => {
    const src = buildEmailPreviewSrcdoc('<p>x</p>', { mode: 'mobile' })
    const scale = EMAIL_PREVIEW_MOBILE_FRAME_MAX_WIDTH / EMAIL_PREVIEW_DESIGN_WIDTH
    expect(src).toContain(`data-preview-scale="${scale}"`)
  })
})

describe('applyEmailPreviewMobileFit', () => {
  it('sets the sizer height to the scaled content height', () => {
    const wrap = { scrollHeight: 800, offsetHeight: 800 }
    const sizer = { style: { height: '', overflow: '' } }
    const doc = {
      body: {
        getAttribute: (name: string) => (name === 'data-preview-scale' ? '0.5' : null)
      },
      getElementById: (id: string) => {
        if (id === 'preview-wrap') return wrap
        if (id === 'preview-sizer') return sizer
        return null
      }
    } as unknown as Document

    applyEmailPreviewMobileFit(doc)
    expect(sizer.style.height).toBe('400px')
    expect(sizer.style.overflow).toBe('hidden')
  })

  it('no-ops when scale is 1 or document is missing', () => {
    expect(() => applyEmailPreviewMobileFit(null)).not.toThrow()
    const doc = {
      body: { getAttribute: () => '1' },
      getElementById: () => null
    } as unknown as Document
    expect(() => applyEmailPreviewMobileFit(doc)).not.toThrow()
  })
})

describe('EmailTemplatePreviewModal mobile fit wiring', () => {
  it('measures the host and applies mobile scale-to-fit', () => {
    const source = readFileSync(
      resolve(__dirname, '../../app/components/tenant/EmailTemplatePreviewModal.vue'),
      'utf8'
    )
    expect(source).toContain('buildEmailPreviewSrcdoc')
    expect(source).toContain('applyEmailPreviewMobileFit')
    expect(source).toContain('max-w-[390px] min-w-0')
    expect(source).toContain('overflow-x-hidden')
    expect(source).toContain('measurePreviewHost')
  })
})
