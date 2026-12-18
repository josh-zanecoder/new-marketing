import { fetchErrorMessage } from '~/utils/fetchErrorMessage'
import { readFlyerFileAsDataUrl } from '~/utils/readFlyerFileAsDataUrl'
import { removeAiFlyerImageBackground } from '~/utils/removeAiFlyerImageBackground'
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
  const footerImage = ref<AiFlyerBrandLogo | null>(null)
  const footerImageUrlDraft = ref('')
  const footerLabel = ref('')
  const footerNmls = ref('')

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
      footer: { image: footerImage.value, label: footerLabel.value, nmls: footerNmls.value }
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
    footerImage.value = g.footer.image
    footerImageUrlDraft.value = g.footer.image?.url?.trim() || ''
    footerLabel.value = g.footer.label
    footerNmls.value = g.footer.nmls
  }

  function clearLogo() {
    logo.value = null
    logoUrlDraft.value = ''
    options.error.value = ''
  }

  function clearFooterImage() {
    footerImage.value = null
    footerImageUrlDraft.value = ''
    options.error.value = ''
  }

  /** Upload re-encoded as PNG with its solid background removed; null when there is none. */
  async function transparentUpload(dataUrl: string, fileName: string) {
    const transparentDataUrl = await removeAiFlyerImageBackground(dataUrl)
    return transparentDataUrl
      ? parseAiFlyerBrandLogo({
          dataUrl: transparentDataUrl,
          fileName: fileName.replace(/\.[^.]+$/, '') + '.png',
          mime: 'image/png'
        })
      : null
  }

  /**
   * `transparent`: drop the logo's solid background (only with the
   * `allowTenantAiFlyerComplianceAssets` flag, where the logo is stamped).
   */
  async function pickLogoFile(file: File, pickOptions: { transparent?: boolean } = {}) {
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
      const transparent = pickOptions.transparent ? await transparentUpload(dataUrl, file.name) : null
      const parsed =
        transparent ?? parseAiFlyerBrandLogo({ dataUrl, fileName: file.name, mime: validated.mime })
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

  async function pickFooterImageFile(file: File) {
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
      const transparent = await transparentUpload(dataUrl, file.name)
      const parsed =
        transparent ?? parseAiFlyerBrandLogo({ dataUrl, fileName: file.name, mime: validated.mime })
      if (!parsed) {
        options.error.value = AI_FLYER_BRAND_FOOTER_INVALID_MESSAGE
        return
      }
      footerImage.value = parsed
      footerImageUrlDraft.value = ''
    } catch (e) {
      options.error.value = fetchErrorMessage(e, 'Could not read footer image')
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

  function applyFooterImageUrl() {
    options.error.value = ''
    const url = footerImageUrlDraft.value.trim()
    const parsed = isAllowedAiFlyerBrandLogoHttpUrl(url) ? parseAiFlyerBrandLogo({ url }) : null
    if (!parsed) {
      options.error.value = AI_FLYER_BRAND_FOOTER_URL_INVALID_MESSAGE
      return
    }
    footerImage.value = parsed
    footerImageUrlDraft.value = parsed.url || url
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
    footerImage,
    footerImageUrlDraft,
    footerLabel,
    footerNmls,
    draftGuidelines,
    isDirty,
    syncFromSaved,
    pickLogoFile,
    applyLogoUrl,
    clearLogo,
    pickFooterImageFile,
    applyFooterImageUrl,
    clearFooterImage,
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
