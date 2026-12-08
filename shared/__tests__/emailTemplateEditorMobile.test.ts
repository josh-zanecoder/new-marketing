import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  EMAIL_TEMPLATE_EDITOR_DESKTOP_MQ,
  defaultEmailTemplateEditorMobileSurface,
  shouldShowEmailTemplateEditorMobileSurfaceToggle
} from '../emailTemplateEditorMobile'

describe('emailTemplateEditorMobile', () => {
  it('uses Tailwind lg (1024px) as the side-by-side builder breakpoint', () => {
    expect(EMAIL_TEMPLATE_EDITOR_DESKTOP_MQ).toBe('(min-width: 1024px)')
  })

  it('defaults the mobile surface to tools so Reset / tabs are reachable first', () => {
    expect(defaultEmailTemplateEditorMobileSurface()).toBe('tools')
  })

  it('shows the Tools/Preview toggle only below the desktop breakpoint', () => {
    expect(shouldShowEmailTemplateEditorMobileSurfaceToggle(false)).toBe(true)
    expect(shouldShowEmailTemplateEditorMobileSurfaceToggle(true)).toBe(false)
  })
})

describe('Email Template Editor mobile layout wiring', () => {
  it('stacks header actions and avoids fixed overflow on the add page', () => {
    const source = readFileSync(
      resolve(__dirname, '../../app/pages/tenant/email-templates/add.vue'),
      'utf8'
    )
    expect(source).toContain('overflow-x-hidden')
    expect(source).toContain('flex-col sm:flex-row sm:items-start sm:justify-between')
    expect(source).toContain('min-w-0 flex-wrap items-center gap-2')
  })

  it('switches Tools/Preview on small screens and keeps the lg side rail', () => {
    const source = readFileSync(
      resolve(
        __dirname,
        '../../app/components/tenant/EmailTemplateImageBuilder.vue'
      ),
      'utf8'
    )
    expect(source).toContain('defaultEmailTemplateEditorMobileSurface')
    expect(source).toContain('mobileSurface')
    expect(source).toContain('lg:hidden')
    expect(source).toContain('lg:w-96')
    expect(source).toContain('lg:flex-row')
    expect(source).toContain('aria-label="Editor surface"')
  })
})
