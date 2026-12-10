import { fetchErrorMessage } from '~/utils/fetchErrorMessage'
import { useAiFlyerBrandGuidelinesForm } from '~/composables/useAiFlyerBrandGuidelinesForm'
import {
  AI_FLYER_PROVIDER_OPENAI,
  AI_FLYER_PROVIDER_LABELS,
  AI_FLYER_PROVIDERS,
  parseAiFlyerProvider,
  type AiFlyerProvider
} from '~~/shared/constants/aiFlyerProvider'
import {
  aiFlyerModelOptionsForProvider,
  defaultAiFlyerModelForProvider,
  parseAiFlyerModel,
  type AiFlyerModelId
} from '~~/shared/constants/aiFlyerGenerateModels'
import {
  isAiFlyerOpenAiBaseUrlInputValid,
  savedAiFlyerOpenAiBaseUrl
} from '~/utils/aiFlyerOpenAiBaseUrlInput'
import {
  emptyAiFlyerBrandGuidelines,
  type AiFlyerBrandGuidelines
} from '~~/shared/utils/parseAiFlyerBrandGuidelines'

export type AdminTenantAiFlyerConfigValue = {
  aiFlyerProvider?: AiFlyerProvider | null
  aiFlyerModel?: string | null
  aiFlyerOpenAiBaseUrl?: string | null
  aiFlyerApiKeyConfigured?: boolean
  aiFlyerApiKeyPrefix?: string | null
  aiFlyerBrandGuidelines?: AiFlyerBrandGuidelines | null
}

/** Superadmin AI Flyers tab: provider, model, OpenAI base URL, KMS API key + the shared brand guidelines form. */
export function useAdminTenantAiFlyerConfig(
  dbName: Ref<string> | ComputedRef<string> | string,
  initial: Ref<AdminTenantAiFlyerConfigValue | null | undefined>
) {
  const provider = ref<AiFlyerProvider | ''>('')
  const model = ref<AiFlyerModelId | ''>('')
  const openAiBaseUrl = ref('')
  const apiKey = ref('')
  const clearKey = ref(false)
  const saving = ref(false)
  const error = ref('')
  const savedMessage = ref('')

  const brand = useAiFlyerBrandGuidelinesForm({
    saved: () => initial.value?.aiFlyerBrandGuidelines,
    error
  })

  const configured = computed(() => initial.value?.aiFlyerApiKeyConfigured === true)
  const configuredPrefix = computed(() => initial.value?.aiFlyerApiKeyPrefix ?? null)
  const providerOptions = AI_FLYER_PROVIDERS.map((value) => ({
    value,
    label: AI_FLYER_PROVIDER_LABELS[value]
  }))
  const isOpenAi = computed(() => provider.value === AI_FLYER_PROVIDER_OPENAI)
  const openAiBaseUrlValid = computed(
    () => !isOpenAi.value || isAiFlyerOpenAiBaseUrlInputValid(openAiBaseUrl.value)
  )
  const modelOptions = computed(() =>
    provider.value ? aiFlyerModelOptionsForProvider(provider.value) : []
  )

  function syncFromInitial() {
    const parsed = parseAiFlyerProvider(initial.value?.aiFlyerProvider)
    provider.value = parsed ?? ''
    model.value = parsed ? parseAiFlyerModel(parsed, initial.value?.aiFlyerModel) : ''
    openAiBaseUrl.value = savedAiFlyerOpenAiBaseUrl(initial.value?.aiFlyerOpenAiBaseUrl)
    apiKey.value = ''
    clearKey.value = false
    brand.syncFromSaved()
    error.value = ''
    savedMessage.value = ''
  }

  watch(initial, syncFromInitial, { immediate: true, deep: true })

  watch(provider, (next, prev) => {
    if (!next) {
      model.value = ''
      return
    }
    if (next === prev) return
    const stillValid = modelOptions.value.some((o) => o.value === model.value)
    if (!stillValid) {
      model.value = defaultAiFlyerModelForProvider(next)
    }
  })

  const isDirty = computed(() => {
    const savedProvider = parseAiFlyerProvider(initial.value?.aiFlyerProvider) ?? ''
    if (provider.value !== savedProvider) return true
    const savedModel = savedProvider
      ? parseAiFlyerModel(savedProvider, initial.value?.aiFlyerModel)
      : ''
    if (model.value !== savedModel) return true
    if (
      isOpenAi.value &&
      openAiBaseUrl.value.trim() !== savedAiFlyerOpenAiBaseUrl(initial.value?.aiFlyerOpenAiBaseUrl)
    ) {
      return true
    }
    if (clearKey.value) return true
    if (apiKey.value.trim()) return true
    return brand.isDirty.value
  })

  async function save(onSaved?: (tenant: Record<string, unknown>) => void) {
    if (!isDirty.value || saving.value || !openAiBaseUrlValid.value) return
    const name = typeof dbName === 'string' ? dbName : dbName.value
    if (!name) return

    saving.value = true
    error.value = ''
    savedMessage.value = ''
    try {
      const body: {
        aiFlyerProvider: AiFlyerProvider | null
        aiFlyerModel: AiFlyerModelId | null
        aiFlyerOpenAiBaseUrl?: string
        aiFlyerApiKey?: string | null
        clearAiFlyerApiKey?: boolean
        aiFlyerBrandGuidelines: AiFlyerBrandGuidelines
      } = {
        aiFlyerProvider: provider.value ? provider.value : null,
        aiFlyerModel: provider.value && model.value ? model.value : null,
        aiFlyerBrandGuidelines: brand.draftGuidelines.value
      }
      if (isOpenAi.value) body.aiFlyerOpenAiBaseUrl = openAiBaseUrl.value.trim()
      if (clearKey.value) {
        body.clearAiFlyerApiKey = true
        body.aiFlyerApiKey = null
      } else if (apiKey.value.trim()) {
        body.aiFlyerApiKey = apiKey.value.trim()
      }

      const res = await $fetch<{ ok: boolean; tenant: Record<string, unknown> }>(
        `/api/v1/admin/tenants/db/${encodeURIComponent(name)}/ai-flyer-config`,
        { method: 'PATCH', body }
      )
      onSaved?.(res.tenant)
      apiKey.value = ''
      clearKey.value = false
      savedMessage.value = 'AI flyer settings saved'
    } catch (e) {
      error.value = fetchErrorMessage(e, 'Could not save AI flyer settings')
    } finally {
      saving.value = false
    }
  }

  return {
    ...brand,
    brand,
    provider,
    model,
    openAiBaseUrl,
    isOpenAi,
    openAiBaseUrlValid,
    apiKey,
    clearKey,
    saving,
    error,
    savedMessage,
    configured,
    configuredPrefix,
    providerOptions,
    modelOptions,
    isDirty,
    save,
    syncFromInitial,
    emptyAiFlyerBrandGuidelines
  }
}
