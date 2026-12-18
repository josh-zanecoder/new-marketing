import { fetchErrorMessage } from '~/utils/fetchErrorMessage'
import { readFlyerFileAsDataUrl } from '~/utils/readFlyerFileAsDataUrl'
import {
  AI_FLYER_BRAND_COLORS_PRIMARY_MAX,
  AI_FLYER_BRAND_COLORS_SECONDARY_MAX,
  AI_FLYER_BRAND_FONTS_MAX,
  AI_FLYER_BRAND_FOOTER_INVALID_MESSAGE,
  AI_FLYER_BRAND_FOOTER_TOO_LARGE_MESSAGE,
  AI_FLYER_BRAND_FOOTER_URL_INVALID_MESSAGE,
  AI_FLYER_BRAND_LOGO_INVALID_MESSAGE,
  AI_FLYER_BRAND_LOGO_TOO_LARGE_MESSAGE,
  AI_FLYER_BRAND_LOGO_URL_INVALID_MESSAGE
} from '~~/shared/constants/aiFlyerBrandGuidelines'
import {
  parseAiFlyerBrandGuidelines,
  type AiFlyerBrandGuidelines
} from '~~/shared/utils/parseAiFlyerBrandGuidelines'
import { parseAiFlyerBrandLogo, type AiFlyerBrandLogo } from '~~/shared/utils/parseAiFlyerBrandLogo'
import { isAllowedAiFlyerBrandLogoHttpUrl } from '~~/shared/utils/isAllowedAiFlyerBrandLogoHttpUrl'
import { validateAiFlyerBrandLogoFile } from '~~/shared/utils/validateAiFlyerBrandLogoFile'
import {
  addAiFlyerBrandListItem,
  compactAiFlyerBrandListItems,
  padAiFlyerBrandListForEdit,
  removeAiFlyerBrandListItem
} from '~~/shared/utils/aiFlyerBrandListFields'

/**
 * Editable AI flyer brand guidelines (name, logo, fonts, colors, notes, compliance).
 * Shared by the superadmin AI Flyers tab and the tenant brand override modal.
 */
export function useAiFlyerBrandGuidelinesForm(options: {
  /** Last saved guidelines; the form resyncs whenever this changes. */
  saved: () => AiFlyerBrandGuidelines | null | undefined
  /** Shared error ref so logo validation shows in the host's error banner. */
  error: Ref<string>
}) {
  const brandName = ref('')
  const fonts = ref<string[]>([''])
  const primaryColors = ref<string[]>([''])
  const secondaryColors = ref<string[]>([''])
  const colorNotes = ref('')
  const complianceWording = ref('')
  const logo = ref<AiFlyerBrandLogo | null>(null)
  const logoUrlDraft = ref('')
  const footer = ref<AiFlyerBrandLogo | null>(null)
  const footerUrlDraft = ref('')

  const savedGuidelines = computed(() => parseAiFlyerBrandGuidelines(options.saved()))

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
      // References are uploaded in Create with AI, not edited here.
      referenceFlyerIds: savedGuidelines.value.referenceFlyerIds,
      logo: logo.value,
      footer: footer.value
    })
  )

  const isDirty = computed(
    () => JSON.stringify(draftGuidelines.value) !== JSON.stringify(savedGuidelines.value)
  )

  function syncFromSaved() {
    const g = savedGuidelines.value
    brandName.value = g.brandName
    fonts.value = padAiFlyerBrandListForEdit(g.fonts)
    primaryColors.value = padAiFlyerBrandListForEdit(g.colors.primary)
    secondaryColors.value = padAiFlyerBrandListForEdit(g.colors.secondary)
    colorNotes.value = g.colorNotes
    complianceWording.value = g.complianceWording
    logo.value = g.logo
    logoUrlDraft.value = g.logo?.url?.trim() || ''
    footer.value = g.footer
    footerUrlDraft.value = g.footer?.url?.trim() || ''
  }

  function clearLogo() {
    logo.value = null
    logoUrlDraft.value = ''
    options.error.value = ''
  }

  function clearFooter() {
    footer.value = null
    footerUrlDraft.value = ''
    options.error.value = ''
  }

  async function pickLogoFile(file: File) {
    options.error.value = ''
    const validated = validateAiFlyerBrandLogoFile({
      name: file.name,
      type: file.type,
      size: file.size
    })
    if (!validated.ok) {
      options.error.value = validated.message
      return
    }
    try {
      const dataUrl = await readFlyerFileAsDataUrl(file)
      const parsed = parseAiFlyerBrandLogo({ dataUrl, fileName: file.name, mime: validated.mime })
      if (!parsed) {
        options.error.value = AI_FLYER_BRAND_LOGO_INVALID_MESSAGE
        return
      }
      logo.value = parsed
      logoUrlDraft.value = ''
    } catch (e) {
      options.error.value = fetchErrorMessage(e, 'Could not read brand logo')
    }
  }

  async function pickFooterFile(file: File) {
    options.error.value = ''
    const validated = validateAiFlyerBrandLogoFile({
      name: file.name,
      type: file.type,
      size: file.size
    })
    if (!validated.ok) {
      options.error.value =
        validated.message === AI_FLYER_BRAND_LOGO_INVALID_MESSAGE
          ? AI_FLYER_BRAND_FOOTER_INVALID_MESSAGE
          : validated.message === AI_FLYER_BRAND_LOGO_TOO_LARGE_MESSAGE
            ? AI_FLYER_BRAND_FOOTER_TOO_LARGE_MESSAGE
            : validated.message
      return
    }
    try {
      const dataUrl = await readFlyerFileAsDataUrl(file)
      const parsed = parseAiFlyerBrandLogo({ dataUrl, fileName: file.name, mime: validated.mime })
      if (!parsed) {
        options.error.value = AI_FLYER_BRAND_FOOTER_INVALID_MESSAGE
        return
      }
      footer.value = parsed
      footerUrlDraft.value = ''
    } catch (e) {
      options.error.value = fetchErrorMessage(e, 'Could not read compliance footer')
    }
  }

  function applyLogoUrl() {
    options.error.value = ''
    const url = logoUrlDraft.value.trim()
    const parsed = isAllowedAiFlyerBrandLogoHttpUrl(url) ? parseAiFlyerBrandLogo({ url }) : null
    if (!parsed) {
      options.error.value = AI_FLYER_BRAND_LOGO_URL_INVALID_MESSAGE
      return
    }
    logo.value = parsed
    logoUrlDraft.value = parsed.url || url
  }

  function applyFooterUrl() {
    options.error.value = ''
    const url = footerUrlDraft.value.trim()
    const parsed = isAllowedAiFlyerBrandLogoHttpUrl(url) ? parseAiFlyerBrandLogo({ url }) : null
    if (!parsed) {
      options.error.value = AI_FLYER_BRAND_FOOTER_URL_INVALID_MESSAGE
      return
    }
    footer.value = parsed
    footerUrlDraft.value = parsed.url || url
  }

  watch(savedGuidelines, syncFromSaved, { immediate: true, deep: true })

  return {
    brandName,
    fonts,
    primaryColors,
    secondaryColors,
    colorNotes,
    complianceWording,
    logo,
    logoUrlDraft,
    footer,
    footerUrlDraft,
    draftGuidelines,
    isDirty,
    syncFromSaved,
    pickLogoFile,
    applyLogoUrl,
    clearLogo,
    pickFooterFile,
    applyFooterUrl,
    clearFooter,
    addFont: () => {
      fonts.value = addAiFlyerBrandListItem(fonts.value, AI_FLYER_BRAND_FONTS_MAX)
    },
    removeFont: (index: number) => {
      fonts.value = removeAiFlyerBrandListItem(fonts.value, index)
    },
    addPrimaryColor: () => {
      primaryColors.value = addAiFlyerBrandListItem(
        primaryColors.value,
        AI_FLYER_BRAND_COLORS_PRIMARY_MAX
      )
    },
    removePrimaryColor: (index: number) => {
      primaryColors.value = removeAiFlyerBrandListItem(primaryColors.value, index)
    },
    addSecondaryColor: () => {
      secondaryColors.value = addAiFlyerBrandListItem(
        secondaryColors.value,
        AI_FLYER_BRAND_COLORS_SECONDARY_MAX
      )
    },
    removeSecondaryColor: (index: number) => {
      secondaryColors.value = removeAiFlyerBrandListItem(secondaryColors.value, index)
    },
    fontsMax: AI_FLYER_BRAND_FONTS_MAX,
    primaryColorsMax: AI_FLYER_BRAND_COLORS_PRIMARY_MAX,
    secondaryColorsMax: AI_FLYER_BRAND_COLORS_SECONDARY_MAX
  }
}

export type AiFlyerBrandGuidelinesForm = ReturnType<typeof useAiFlyerBrandGuidelinesForm>
