import { computed, ref } from 'vue'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)

let useAiFlyerLibraryReferences: typeof import('../useAiFlyerLibraryReferences').useAiFlyerLibraryReferences

beforeAll(async () => {
  ;({ useAiFlyerLibraryReferences } = await import('../useAiFlyerLibraryReferences'))
})

const flyers = ref([
  { id: 'a', name: 'A', imageUrl: 'https://x/a.png', contentType: 'image/png' },
  { id: 'b', name: 'B', imageUrl: 'https://x/b.png', contentType: 'image/png' },
  { id: 'c', name: 'C', imageUrl: 'https://x/c.png', contentType: 'image/png' }
])

describe('useAiFlyerLibraryReferences', () => {
  it('commits the draft only on confirm', () => {
    const lib = useAiFlyerLibraryReferences({ flyers, slotsForLibrary: ref(5), excludeId: ref(null) })
    lib.openPicker()
    lib.toggleDraft('b')
    lib.toggleDraft('a')
    expect(lib.selectedIds.value).toEqual([])
    lib.confirmPicker()
    expect(lib.selectedIds.value).toEqual(['b', 'a'])
    expect(lib.pickerOpen.value).toBe(false)
  })

  it('cancel keeps the previous selection', () => {
    const lib = useAiFlyerLibraryReferences({ flyers, slotsForLibrary: ref(5), excludeId: ref(null) })
    lib.openPicker()
    lib.toggleDraft('a')
    lib.confirmPicker()
    lib.openPicker()
    lib.toggleDraft('a')
    lib.closePicker()
    expect(lib.selectedIds.value).toEqual(['a'])
  })

  it('stops at the remaining slots and supports remove / clear', () => {
    const lib = useAiFlyerLibraryReferences({ flyers, slotsForLibrary: ref(2), excludeId: ref('c') })
    expect(lib.available.value.map((o) => o.id)).toEqual(['a', 'b'])
    lib.openPicker()
    lib.toggleDraft('a')
    lib.toggleDraft('b')
    lib.toggleDraft('c')
    expect(lib.draftIds.value).toEqual(['a', 'b'])
    expect(lib.draftRemaining.value).toBe(0)
    lib.confirmPicker()
    lib.remove('a')
    expect(lib.selectedIds.value).toEqual(['b'])
    lib.clear()
    expect(lib.selectedIds.value).toEqual([])
  })
})
