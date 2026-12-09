import { computed, nextTick, ref, watch } from 'vue'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import {
  AI_FLYER_OPENAI_ENDPOINT_CUSTOM,
  AI_FLYER_OPENAI_ENDPOINT_STORAGE_ONLY_NOTE
} from '../../../../../shared/constants/aiFlyerOpenAiEndpointPresets'

vi.stubGlobal('ref', ref)
vi.stubGlobal('computed', computed)
vi.stubGlobal('watch', watch)

let usePicker: typeof import('../useAiFlyerOpenAiEndpointPicker').useAiFlyerOpenAiEndpointPicker

beforeAll(async () => {
  ;({ useAiFlyerOpenAiEndpointPicker: usePicker } = await import('../useAiFlyerOpenAiEndpointPicker'))
})

describe('useAiFlyerOpenAiEndpointPicker', () => {
  it('picking a region fills the typed URL', () => {
    const url = ref('https://api.openai.com/v1')
    const picker = usePicker(url)
    expect(picker.selected.value).toBe('global')

    picker.selected.value = 'us'
    expect(url.value).toBe('https://us.api.openai.com/v1')
    expect(picker.note.value).toBe('')
  })

  it('typing selects the matching region, else Custom', () => {
    const url = ref('https://api.openai.com/v1')
    const picker = usePicker(url)
    url.value = 'https://gb.api.openai.com/v1'
    expect(picker.selected.value).toBe('gb')
    expect(picker.note.value).toBe(AI_FLYER_OPENAI_ENDPOINT_STORAGE_ONLY_NOTE)

    url.value = 'https://example.openai.com/v1'
    expect(picker.selected.value).toBe(AI_FLYER_OPENAI_ENDPOINT_CUSTOM)
  })

  it('Custom keeps the current URL editable until it matches a region again', async () => {
    const url = ref('https://us.api.openai.com/v1')
    const picker = usePicker(url)
    picker.selected.value = AI_FLYER_OPENAI_ENDPOINT_CUSTOM
    expect(url.value).toBe('https://us.api.openai.com/v1')
    expect(picker.selected.value).toBe(AI_FLYER_OPENAI_ENDPOINT_CUSTOM)

    url.value = 'https://eu.api.openai.com/v1'
    await nextTick()
    expect(picker.selected.value).toBe('eu')
  })
})
