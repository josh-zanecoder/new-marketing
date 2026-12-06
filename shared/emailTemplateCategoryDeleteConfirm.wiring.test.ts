import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const page = readFileSync(
  resolve(root, 'app/pages/tenant/email-templates/categories.vue'),
  'utf8'
)
const composable = readFileSync(
  resolve(root, 'app/composables/useEmailTemplateCategoriesPage.ts'),
  'utf8'
)

describe('Template categories: delete uses in-app confirmation, not the browser dialog', () => {
  it('does not call window.confirm', () => {
    expect(composable).not.toContain('window.confirm')
    expect(page).not.toContain('window.confirm')
  })

  it('opens ClientConfirmationModal as a danger confirm', () => {
    expect(page).toContain('<ClientConfirmationModal')
    expect(page).toContain('title="Delete this category?"')
    expect(page).toContain('confirm-text="Delete category"')
    expect(page).toContain('variant="danger"')
    expect(page).toContain(':confirm-loading="deleteConfirmLoading"')
  })

  it('Delete asks first; confirm / cancel drive the actual delete', () => {
    expect(page).toContain('@click="askRemoveCategory(row)"')
    expect(page).toContain('@confirm="confirmRemoveCategory"')
    expect(page).toContain('@cancel="cancelRemoveCategory"')
    expect(composable).toContain('categoryToDelete')
    expect(composable).toContain('deleteEmailTemplateCategory(row.id)')
  })

  it('the message names the category and warns about uncategorized templates/flyers', () => {
    expect(composable).toMatch(/Delete category .+Templates and flyers using it will become uncategorized/)
  })
})
