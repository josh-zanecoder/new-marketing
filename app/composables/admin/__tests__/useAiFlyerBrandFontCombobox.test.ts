import { computed, nextTick, ref } from 'vue'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('nextTick', nextTick)

const groups = [
  { label: 'System', fonts: ['Arial', 'Calibri'] },
  { label: 'Google', fonts: ['Lexend', 'Poppins'] }
]

let useAiFlyerBrandFontCombobox: typeof import('../useAiFlyerBrandFontCombobox').useAiFlyerBrandFontCombobox

beforeAll(async () => {
  ;({ useAiFlyerBrandFontCombobox } = await import('../useAiFlyerBrandFontCombobox'))
})

function setup(exclude: string[] = []) {
  const onChange = vi.fn()
  const combobox = useAiFlyerBrandFontCombobox({
    idPrefix: 'font-0',
    groups: () => groups,
    exclude: () => exclude,
    onChange
  })
  return { combobox, onChange }
}

function key(name: string) {
  return { key: name, preventDefault: vi.fn() } as unknown as KeyboardEvent
}

describe('useAiFlyerBrandFontCombobox', () => {
  it('shows every font on open and hides excluded ones', () => {
    const { combobox } = setup(['Calibri'])
    combobox.show()
    expect(combobox.open.value).toBe(true)
    expect(combobox.flatFonts.value).toEqual(['Arial', 'Lexend', 'Poppins'])
  })

  it('filters while typing and keeps free text', () => {
    const { combobox, onChange } = setup()
    combobox.onType('pop')
    expect(onChange).toHaveBeenCalledWith('pop')
    expect(combobox.flatFonts.value).toEqual(['Poppins'])
    expect(combobox.activeIndex.value).toBe(0)
  })

  it('selects with arrow keys + Enter and closes', () => {
    const { combobox, onChange } = setup()
    combobox.onKeydown(key('ArrowDown'))
    combobox.onKeydown(key('ArrowDown'))
    combobox.onKeydown(key('Enter'))
    expect(onChange).toHaveBeenLastCalledWith('Calibri')
    expect(combobox.open.value).toBe(false)
  })

  it('Enter with no match keeps the typed value and closes', () => {
    const { combobox, onChange } = setup()
    combobox.onType('My Custom Font')
    combobox.onKeydown(key('Enter'))
    expect(onChange).toHaveBeenLastCalledWith('My Custom Font')
    expect(combobox.open.value).toBe(false)
  })
})
