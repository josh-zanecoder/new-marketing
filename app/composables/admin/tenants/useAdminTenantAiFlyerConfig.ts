import { fetchErrorMessage } from '~/utils/fetchErrorMessage'
import {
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
  AI_FLYER_BRAND_COLORS_PRIMARY_MAX,
  AI_FLYER_BRAND_COLORS_SECONDARY_MAX,
  AI_FLYER_BRAND_FONTS_MAX,
  AI_FLYER_BRAND_LOGO_URL_INVALID_MESSAGE
} from '~~/shared/constants/aiFlyerBrandGuidelines'
import {
  emptyAiFlyerBrandGuidelines,
  parseAiFlyerBrandGuidelines,
  type AiFlyerBrandGuidelines
} from '~~/shared/utils/parseAiFlyerBrandGuidelines'
import type { AiFlyerBrandLogo } from '~~/shared/utils/parseAiFlyerBrandLogo'
import { parseAiFlyerBrandLogo } from '~~/shared/utils/parseAiFlyerBrandLogo'
import { isAllowedAiFlyerBrandLogoHttpUrl } from '~~/shared/utils/isAllowedAiFlyerBrandLogoHttpUrl'
import { validateAiFlyerBrandLogoFile } from '~~/shared/utils/validateAiFlyerBrandLogoFile'
import {
  addAiFlyerBrandListItem,
  compactAiFlyerBrandListItems,
  padAiFlyerBrandListForEdit,
  removeAiFlyerBrandListItem
} from '~~/shared/utils/aiFlyerBrandListFields'
import { readFlyerFileAsDataUrl } from '~/utils/readFlyerFileAsDataUrl'

export type AdminTenantAiFlyerConfigValue = {
  aiFlyerProvider?: AiFlyerProvider | null
  aiFlyerModel?: string | null
  aiFlyerApiKeyConfigured?: boolean
  aiFlyerApiKeyPrefix?: string | null
  aiFlyerBrandGuidelines?: AiFlyerBrandGuidelines | null
}

function guidelinesEqual(a: AiFlyerBrandGuidelines, b: AiFlyerBrandGuidelines): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function useAdminTenantAiFlyerConfig(
  dbName: Ref<string> | ComputedRef<string> | string,
  initial: Ref<AdminTenantAiFlyerConfigValue | null | undefined>
) {
  const provider = ref<AiFlyerProvider | ''>('')
  const model = ref<AiFlyerModelId | ''>('')
  const apiKey = ref('')
  const clearKey = ref(false)
  const brandName = ref('')
  const fonts = ref<string[]>([''])
  const primaryColors = ref<string[]>([''])
  const secondaryColors = ref<string[]>([''])
  const colorNotes = ref('')
  const complianceWording = ref('')
  const logo = ref<AiFlyerBrandLogo | null>(null)
  const logoUrlDraft = ref('')
  const saving = ref(false)
  const error = ref('')
  const savedMessage = ref('')

  const configured = computed(() => initial.value?.aiFlyerApiKeyConfigured === true)
  const configuredPrefix = computed(() => initial.value?.aiFlyerApiKeyPrefix ?? null)
  const providerOptions = AI_FLYER_PROVIDERS.map((value) => ({
    value,
    label: AI_FLYER_PROVIDER_LABELS[value]
  }))
  const modelOptions = computed(() =>
    provider.value ? aiFlyerModelOptionsForProvider(provider.value) : []
  )

  const savedGuidelines = computed(() =>
    parseAiFlyerBrandGuidelines(initial.value?.aiFlyerBrandGuidelines)
  )

  const draftGuidelines = computed(() =>
    parseAiFlyerBrandGuidelines({
      brandName: brandName.value,
      fonts: compactAiFlyerBrandListItems(fonts.value),
      colors: {
        primary: compactAiFlyerBrandListItems(primaryColors.value),
        secondary: compactAiFlyerBrandListItems(secondaryColors.value)
      },
      colorNotes: colorNotes.value,
      complianceWording: complianceWording.value,
      // References are uploaded in Create with AI (ChatGPT-style), not admin IDs.
      referenceFlyerIds: savedGuidelines.value.referenceFlyerIds,
      logo: logo.value
    })
  )

  function syncFromInitial() {
    const parsed = parseAiFlyerProvider(initial.value?.aiFlyerProvider)
    provider.value = parsed ?? ''
    model.value = parsed
      ? parseAiFlyerModel(parsed, initial.value?.aiFlyerModel)
      : ''
    apiKey.value = ''
    clearKey.value = false
    const g = parseAiFlyerBrandGuidelines(initial.value?.aiFlyerBrandGuidelines)
    brandName.value = g.brandName
    fonts.value = padAiFlyerBrandListForEdit(g.fonts)
    primaryColors.value = padAiFlyerBrandListForEdit(g.colors.primary)
    secondaryColors.value = padAiFlyerBrandListForEdit(g.colors.secondary)
    colorNotes.value = g.colorNotes
    complianceWording.value = g.complianceWording
    logo.value = g.logo
    logoUrlDraft.value = g.logo?.url?.trim() || ''
    error.value = ''
    savedMessage.value = ''
  }

  function clearLogo() {
    logo.value = null
    logoUrlDraft.value = ''
    error.value = ''
  }

  async function pickLogoFile(file: File) {
    error.value = ''
    const validated = validateAiFlyerBrandLogoFile({
      name: file.name,
      type: file.type,
      size: file.size
    })
    if (!validated.ok) {
      error.value = validated.message
      return
    }
    try {
      const dataUrl = await readFlyerFileAsDataUrl(file)
      const parsed = parseAiFlyerBrandLogo({
        dataUrl,
        fileName: file.name,
        mime: validated.mime
      })
      if (!parsed) {
        error.value = validated.message
        return
      }
      logo.value = parsed
      logoUrlDraft.value = ''
    } catch (e) {
      error.value = fetchErrorMessage(e, 'Could not read brand logo')
    }
  }

  function applyLogoUrl() {
    error.value = ''
    const url = logoUrlDraft.value.trim()
    if (!isAllowedAiFlyerBrandLogoHttpUrl(url)) {
      error.value = AI_FLYER_BRAND_LOGO_URL_INVALID_MESSAGE
      return
    }
    const parsed = parseAiFlyerBrandLogo({ url })
    if (!parsed) {
      error.value = AI_FLYER_BRAND_LOGO_URL_INVALID_MESSAGE
      return
    }
    logo.value = parsed
    logoUrlDraft.value = parsed.url || url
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
    if (clearKey.value) return true
    if (apiKey.value.trim()) return true
    if (!guidelinesEqual(draftGuidelines.value, savedGuidelines.value)) return true
    return false
  })

  function addFont() {
    fonts.value = addAiFlyerBrandListItem(fonts.value, AI_FLYER_BRAND_FONTS_MAX)
  }

  function removeFont(index: number) {
    fonts.value = removeAiFlyerBrandListItem(fonts.value, index)
  }

  function addPrimaryColor() {
    primaryColors.value = addAiFlyerBrandListItem(
      primaryColors.value,
      AI_FLYER_BRAND_COLORS_PRIMARY_MAX
    )
  }

  function removePrimaryColor(index: number) {
    primaryColors.value = removeAiFlyerBrandListItem(primaryColors.value, index)
  }

  function addSecondaryColor() {
    secondaryColors.value = addAiFlyerBrandListItem(
      secondaryColors.value,
      AI_FLYER_BRAND_COLORS_SECONDARY_MAX
    )
  }

  function removeSecondaryColor(index: number) {
    secondaryColors.value = removeAiFlyerBrandListItem(secondaryColors.value, index)
  }

  async function save(onSaved?: (tenant: Record<string, unknown>) => void) {
    if (!isDirty.value || saving.value) return
    const name = typeof dbName === 'string' ? dbName : dbName.value
    if (!name) return

    saving.value = true
    error.value = ''
    savedMessage.value = ''
    try {
      const body: {
        aiFlyerProvider: AiFlyerProvider | null
        aiFlyerModel: AiFlyerModelId | null
        aiFlyerApiKey?: string | null
        clearAiFlyerApiKey?: boolean
        aiFlyerBrandGuidelines: AiFlyerBrandGuidelines
      } = {
        aiFlyerProvider: provider.value ? provider.value : null,
        aiFlyerModel: provider.value && model.value ? model.value : null,
        aiFlyerBrandGuidelines: draftGuidelines.value
      }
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
    provider,
    model,
    apiKey,
    clearKey,
    brandName,
    fonts,
    primaryColors,
    secondaryColors,
    colorNotes,
    complianceWording,
    logo,
    logoUrlDraft,
    saving,
    error,
    savedMessage,
    configured,
    configuredPrefix,
    providerOptions,
    modelOptions,
    isDirty,
    addFont,
    removeFont,
    addPrimaryColor,
    removePrimaryColor,
    addSecondaryColor,
    removeSecondaryColor,
    pickLogoFile,
    applyLogoUrl,
    clearLogo,
    save,
    syncFromInitial,
    emptyAiFlyerBrandGuidelines,
    fontsMax: AI_FLYER_BRAND_FONTS_MAX,
    primaryColorsMax: AI_FLYER_BRAND_COLORS_PRIMARY_MAX,
    secondaryColorsMax: AI_FLYER_BRAND_COLORS_SECONDARY_MAX
  }
}
