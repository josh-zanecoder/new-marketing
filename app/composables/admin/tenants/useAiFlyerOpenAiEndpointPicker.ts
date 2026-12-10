import type { Ref } from 'vue'
import {
  AI_FLYER_OPENAI_ENDPOINT_CUSTOM,
  AI_FLYER_OPENAI_ENDPOINT_CUSTOM_LABEL,
  AI_FLYER_OPENAI_ENDPOINT_PRESETS,
  AI_FLYER_OPENAI_ENDPOINT_STORAGE_ONLY_NOTE,
  aiFlyerOpenAiEndpointOptionLabel,
  findAiFlyerOpenAiEndpointPreset
} from '~~/shared/constants/aiFlyerOpenAiEndpointPresets'

/**
 * Region dropdown bound to the typed base URL: picking a region fills the field; typing
 * a URL selects the matching region, or "Custom URL…" when it matches none.
 */
export function useAiFlyerOpenAiEndpointPicker(baseUrl: Ref<string>) {
  const customChosen = ref(false)

  const options = [
    ...AI_FLYER_OPENAI_ENDPOINT_PRESETS.map((preset) => ({
      value: preset.id,
      label: aiFlyerOpenAiEndpointOptionLabel(preset)
    })),
    { value: AI_FLYER_OPENAI_ENDPOINT_CUSTOM, label: AI_FLYER_OPENAI_ENDPOINT_CUSTOM_LABEL }
  ]

  const matchedPreset = computed(() => findAiFlyerOpenAiEndpointPreset(baseUrl.value))

  const selected = computed<string>({
    get: () =>
      customChosen.value || !matchedPreset.value
        ? AI_FLYER_OPENAI_ENDPOINT_CUSTOM
        : matchedPreset.value.id,
    set: (id) => {
      const preset = AI_FLYER_OPENAI_ENDPOINT_PRESETS.find((p) => p.id === id)
      customChosen.value = !preset
      if (preset) baseUrl.value = preset.baseUrl
    }
  })

  /** Storage-only / sales-access caveat for the selected region (empty for custom / full regions). */
  const note = computed(() => {
    const preset = customChosen.value ? null : matchedPreset.value
    if (!preset) return ''
    if (preset.accessNote) return preset.accessNote
    return preset.regionalProcessing ? '' : AI_FLYER_OPENAI_ENDPOINT_STORAGE_ONLY_NOTE
  })

  watch(baseUrl, () => {
    if (customChosen.value && matchedPreset.value) customChosen.value = false
  })

  return { options, selected, note }
}
