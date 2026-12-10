import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')

describe('AI flyer library references wiring', () => {
  it('create and revise resolve uploads + library picks through one helper', () => {
    for (const route of [
      'server/api/v1/tenant/flyers/ai-create.post.ts',
      'server/api/v1/tenant/flyers/[id]/ai-revise.post.ts'
    ]) {
      const source = read(route)
      expect(source).toContain('resolveAiFlyerRequestReferences({')
      expect(source).not.toContain('parseAiFlyerReferenceDataUrl(')
    }
  })

  it('modal sends picked ids and the page renders the library picker', () => {
    expect(read('app/composables/useCreateAiFlyerModal.ts')).toContain(
      '[AI_FLYER_LIBRARY_REFERENCE_BODY_KEY]: library.selectedIds.value'
    )
    expect(read('app/components/tenant/CreateAiFlyerModal.vue')).toContain("emit('pickLibrary')")
    const page = read('app/pages/tenant/flyers/index.vue')
    expect(page).toContain('libraryFlyers: flyers')
    expect(page).toContain('<TenantAiFlyerLibraryReferencePicker')
  })
})
