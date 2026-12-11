import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EMAIL_BLOCK_OPTIONS } from './utils/emailTemplateBlocks'
import { TENANT_FEATURE_PERMISSIONS } from './tenantFeaturePermissions'

const root = resolve(__dirname, '..')

describe('Template Builder blank content blocks', () => {
  it('Template Builder always enables full structure editing (not gated by Edit text)', () => {
    const page = readFileSync(resolve(root, 'app/pages/tenant/template-builder/index.vue'), 'utf8')
    expect(page).toContain(':can-upload-image="true"')
    expect(page).toContain(':can-edit-text="true"')
    expect(page).toContain(':can-edit-structure="true"')
    expect(page).not.toContain(':can-edit-text="allowTenantEditText"')
  })

  it('EmailTemplateImageBuilder opens Add when canEditStructure and catalogs content + layout blocks', () => {
    const builder = readFileSync(
      resolve(root, 'app/components/tenant/EmailTemplateImageBuilder.vue'),
      'utf8'
    )
    expect(builder).toContain("props.canEditStructure ? 'add' : props.canUploadImage ? 'email' : 'layout'")
    expect(builder).toContain('v-if="canEditStructure"')
    expect(builder).toContain("sidePanel === 'add' && canEditStructure")
    expect(builder).toContain('EMAIL_BLOCK_OPTIONS')
    expect(builder).toContain('@click="addBlock(option.kind)"')
    expect(builder).toContain('showSectionsPanel')
    expect(builder).toContain('Click words in the email to edit them. Layout and styles stay locked.')
  })

  it('shared block catalog includes text, heading, button, divider, and column rows', () => {
    const kinds = EMAIL_BLOCK_OPTIONS.map((entry) => entry.kind)
    expect(kinds).toEqual(
      expect.arrayContaining([
        'title',
        'text',
        'button',
        'divider',
        'image',
        'sect100',
        'sect50'
      ])
    )
    expect(EMAIL_BLOCK_OPTIONS.some((entry) => entry.group === 'Content')).toBe(true)
    expect(EMAIL_BLOCK_OPTIONS.some((entry) => entry.group === 'Layout')).toBe(true)
  })

  it('admin copy states Edit text is copy-only and does not require Template Builder', () => {
    const templateBuilder = TENANT_FEATURE_PERMISSIONS.find(
      (permission) => permission.key === 'allowTenantTemplateBuilder'
    )
    expect(templateBuilder?.description).toMatch(/Add blocks/i)
    const editText = TENANT_FEATURE_PERMISSIONS.find(
      (permission) => permission.key === 'allowTenantEditText'
    )
    expect(editText?.description).toMatch(/copy only/i)
    expect(editText?.description).toMatch(/no Template Builder nav/i)
    expect(editText?.description).toMatch(/Does not require Template Builder/i)
  })

  it('Email editor and Add template open the canvas for Edit text without Template Builder', () => {
    const emailEditor = readFileSync(resolve(root, 'app/pages/tenant/email-editor/index.vue'), 'utf8')
    const addTemplate = readFileSync(resolve(root, 'app/pages/tenant/email-templates/add.vue'), 'utf8')
    expect(emailEditor).toContain('allowTenantTemplateBuilder.value || allowTenantEditText.value')
    expect(emailEditor).toContain(':can-edit-structure="allowTenantTemplateBuilder"')
    expect(addTemplate).toContain('allowTenantTemplateBuilder.value || allowTenantEditText.value')
    expect(addTemplate).toContain(':can-edit-structure="allowTenantTemplateBuilder"')
  })
})
