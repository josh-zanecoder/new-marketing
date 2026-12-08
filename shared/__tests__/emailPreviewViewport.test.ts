import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  EMAIL_PREVIEW_DESKTOP_MIN_WIDTH_MQ,
  defaultEmailPreviewWidthMode,
  shouldShowEmailPreviewWidthToggle
} from '../emailPreviewViewport'

describe('emailPreviewViewport', () => {
  it('uses Tailwind sm (640px) as the desktop preview breakpoint', () => {
    expect(EMAIL_PREVIEW_DESKTOP_MIN_WIDTH_MQ).toBe('(min-width: 640px)')
  })

  it('defaults to mobile frame on narrow viewports and desktop on wide', () => {
    expect(defaultEmailPreviewWidthMode(false)).toBe('mobile')
    expect(defaultEmailPreviewWidthMode(true)).toBe('desktop')
  })

  it('hides the desktop/mobile toggle on mobile viewports only', () => {
    expect(shouldShowEmailPreviewWidthToggle(false)).toBe(false)
    expect(shouldShowEmailPreviewWidthToggle(true)).toBe(true)
  })
})

describe('EmailTemplatePreviewModal mobile toggle wiring', () => {
  it('hides the width toggle on mobile and still keeps the control for desktop', () => {
    const source = readFileSync(
      resolve(__dirname, '../../app/components/tenant/EmailTemplatePreviewModal.vue'),
      'utf8'
    )
    expect(source).toContain('shouldShowEmailPreviewWidthToggle')
    expect(source).toContain('defaultEmailPreviewWidthMode')
    expect(source).toContain('EMAIL_PREVIEW_DESKTOP_MIN_WIDTH_MQ')
    expect(source).toContain('v-if="showWidthToggle"')
  })
})
