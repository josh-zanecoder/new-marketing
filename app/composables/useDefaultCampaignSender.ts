import {
  DEFAULT_CAMPAIGN_SENDER_EMAIL,
  DEFAULT_CAMPAIGN_SENDER_NAME
} from '~~/shared/defaultCampaignSender'
import {
  CONTACT_OWNER_SENDER_LABEL,
  formatLoSenderDisplayName
} from '~~/shared/contactOwnerSender'
import { formatPersonDisplayName } from '~~/shared/formatPersonDisplayName'
import {
  MARKETING_AUDIENCE_ACCESS_SELF_ONLY,
  MARKETING_AUDIENCE_ACCESS_TENANT_WIDE,
  resolveMarketingAudienceAccess,
  type MarketingAudienceAccess
} from '~~/shared/marketingAudienceAccess'
import {
  parseAiFlyerProvider,
  type AiFlyerProvider
} from '~~/shared/constants/aiFlyerProvider'

export type TenantMeSessionUser = {
  email?: string
  firstName?: string
  lastName?: string
  name?: string
  role?: string
}

export type TenantMeCampaignSender = {
  defaultCampaignSenderName?: string
  defaultCampaignSenderEmail?: string
  allowTenantEditSender?: boolean
  allowTenantLoEmailSignature?: boolean
  allowTenantAdvancedRecipientFiltering?: boolean
  allowTenantCtaClickTracking?: boolean
  allowTenantLendingQbStatus?: boolean
  allowTenantLoRecipientLists?: boolean
  allowTenantTemplateApproval?: boolean
  allowTenantImages?: boolean
  allowTenantAddContactType?: boolean
  allowTenantMarketingFlyers?: boolean
  allowTenantShareFlyers?: boolean
  allowTenantAiFlyers?: boolean
  allowTenantRequireAiFlyerApproval?: boolean
  allowTenantRetailFlyerContact?: boolean
  allowTenantAiFlyerBrandOverride?: boolean
  aiFlyerProvider?: AiFlyerProvider | null
  aiFlyerApiKeyConfigured?: boolean
  allowTenantStatusCampaignRules?: boolean
  allowTenantTracking?: boolean
  allowTenantCustomMarketing?: boolean
  allowTenantAnalytics?: boolean
  allowTenantTemplateCategories?: boolean
  allowTenantRecipientList?: boolean
  allowTenantEmailTemplates?: boolean
  allowTenantCampaigns?: boolean
  allowTenantContacts?: boolean
  allowTenantInsertImage?: boolean
  allowTenantReplaceImage?: boolean
  allowTenantGrapesBuilder?: boolean
  grapesBuilderUrl?: string | null
  allowTenantBeefreeBuilder?: boolean
  allowTenantTemplateBuilder?: boolean
  allowTenantEditText?: boolean
  allowTenantEditTextGrapes?: boolean
  allowTenantResizeImage?: boolean
  audienceAccess?: MarketingAudienceAccess
  canSelectAnyLoanOfficer?: boolean
  sessionUser?: TenantMeSessionUser
}

/** `/api/v1/tenant/me` returns `{ me: { ... } }`. */
export function unwrapTenantMePayload(payload: unknown): TenantMeCampaignSender | null {
  if (!payload || typeof payload !== 'object') return null
  const obj = payload as Record<string, unknown>
  const nested = obj.me
  if (nested && typeof nested === 'object') {
    return nested as TenantMeCampaignSender
  }
  return obj as TenantMeCampaignSender
}

export function useDefaultCampaignSender() {
  const marketingApi = useTenantMarketingApi()
  const defaultSenderName = ref(DEFAULT_CAMPAIGN_SENDER_NAME)
  const defaultSenderEmail = ref(DEFAULT_CAMPAIGN_SENDER_EMAIL)
  /** Superadmin gate; false preserves read-only sender UI. */
  const allowTenantEditSender = ref(false)
  /** Superadmin gate; false skips LO email signature append at send. */
  const allowTenantLoEmailSignature = ref(false)
  /** Superadmin gate; false keeps classic campaign recipient-list selection. */
  const allowTenantAdvancedRecipientFiltering = ref(false)
  /** Superadmin gate; false keeps a single campaign click total. */
  const allowTenantCtaClickTracking = ref(false)
  /** Superadmin gate; false hides LendingQB loan-status UI and keeps keyword status rules. */
  const allowTenantLendingQbStatus = ref(false)
  /** Superadmin gate; false preserves classic recipient-list UI. */
  const allowTenantLoRecipientLists = ref(false)
  /** Superadmin gate; false disables email template approval workflow. */
  const allowTenantTemplateApproval = ref(false)
  /** Superadmin gate; false hides the Images library. */
  const allowTenantImages = ref(false)
  /** Superadmin gate; false hides "Add new type" in the Add contact form. */
  const allowTenantAddContactType = ref(false)
  /** Superadmin gate; false hides Marketing Flyers. */
  const allowTenantMarketingFlyers = ref(false)
  /** Superadmin gate; false hides Share flyer to contacts. */
  const allowTenantShareFlyers = ref(false)
  /** Superadmin gate; false hides Create with AI on Marketing Flyers. */
  const allowTenantAiFlyers = ref(false)
  /** Superadmin gate; false disables AI flyer approval workflow. */
  const allowTenantRequireAiFlyerApproval = ref(false)
  /** Superadmin setting; true = retail lender (LO flyer contact info + NMLS). */
  const allowTenantRetailFlyerContact = ref(false)
  /** Superadmin gate; false hides the Create with AI brand settings icon. */
  const allowTenantAiFlyerBrandOverride = ref(false)
  /** Selected AI flyer provider from registry (no secret). */
  const aiFlyerProvider = ref<AiFlyerProvider | null>(null)
  /** True when a KMS-encrypted provider key is configured. */
  const aiFlyerApiKeyConfigured = ref(false)
  /** Superadmin gate; false hides Status Automation (status-based campaign rules). */
  const allowTenantStatusCampaignRules = ref(false)
  /** Superadmin gate; explicit false hides Tracking. Default ON. */
  const allowTenantTracking = ref(true)
  /** Superadmin gate; explicit false hides Custom Marketing. Default ON. */
  const allowTenantCustomMarketing = ref(true)
  /** Superadmin gate; explicit false hides Marketing Analytics. Default ON. */
  const allowTenantAnalytics = ref(true)
  /** Superadmin gate; explicit false hides Template categories. Default ON. */
  const allowTenantTemplateCategories = ref(true)
  /** Superadmin gate; explicit false hides Recipient list pages. Default ON. */
  const allowTenantRecipientList = ref(true)
  /** Superadmin gate; explicit false hides Email templates library / add-edit. Default ON. */
  const allowTenantEmailTemplates = ref(true)
  /** Superadmin gate; explicit false hides Campaigns pages. Default ON. */
  const allowTenantCampaigns = ref(true)
  /** Superadmin gate; explicit false hides Contacts page. Default ON. */
  const allowTenantContacts = ref(true)
  /** Superadmin gate; false hides email template Insert image. */
  const allowTenantInsertImage = ref(false)
  /** Superadmin gate; false hides Replace on images already in a template. */
  const allowTenantReplaceImage = ref(false)
  /** Superadmin gate; false hides the GrapesJS email editor. */
  const allowTenantGrapesBuilder = ref(false)
  /** Optional Grapes iframe origin; empty → in-app `/grapes-builder/`. */
  const grapesBuilderUrl = ref('')
  /** Superadmin gate; false hides the Beefree email builder. */
  const allowTenantBeefreeBuilder = ref(false)
  /** Superadmin gate; false hides the template image builder. */
  const allowTenantTemplateBuilder = ref(false)
  /** Superadmin gate; false keeps template words read-only. */
  const allowTenantEditText = ref(false)
  /** When Edit text is on, template Edit opens GrapesJS (not sidebar Email builder). */
  const allowTenantEditTextGrapes = ref(false)
  /** Superadmin gate; false hides photo resize handles. */
  const allowTenantResizeImage = ref(false)
  const sessionUser = ref<TenantMeSessionUser | null>(null)
  const audienceAccess = ref<MarketingAudienceAccess>('owner_scope')
  const loaded = ref(false)

  /** LO first+last from session; used when edit-sender toggle is OFF. */
  const senderDisplayName = computed(() => {
    const session = sessionUser.value
    const fromSession = formatPersonDisplayName({
      firstName: session?.firstName,
      lastName: session?.lastName,
      name: session?.name
    })
    if (fromSession) return fromSession
    const fromParts = formatLoSenderDisplayName(
      session?.firstName,
      session?.lastName,
      session?.email
    )
    if (fromParts) return fromParts
    return CONTACT_OWNER_SENDER_LABEL
  })

  /** OM/Marketing may pick any LO; LO/LOA are locked to self. */
  const canSelectAnyLoanOfficer = computed(
    () => audienceAccess.value === MARKETING_AUDIENCE_ACCESS_TENANT_WIDE
  )
  const isSelfOnlyAudience = computed(
    () => audienceAccess.value === MARKETING_AUDIENCE_ACCESS_SELF_ONLY
  )

  /**
   * Initial sender for new campaigns (when edit-sender toggle is ON).
   * LO/LOA → self. OM/Marketing → admin default (may be empty). Toggle OFF → session label.
   */
  const initialSenderName = computed(() => {
    if (!allowTenantEditSender.value) return senderDisplayName.value
    if (isSelfOnlyAudience.value) return senderDisplayName.value
    return defaultSenderName.value.trim()
  })

  const initialSenderEmail = computed(() => {
    if (!allowTenantEditSender.value) return defaultSenderEmail.value.trim()
    if (isSelfOnlyAudience.value) return String(sessionUser.value?.email || '').trim()
    return defaultSenderEmail.value.trim()
  })

  async function loadDefaultCampaignSender() {
    try {
      const res = await marketingApi.fetchTenantMe()
      const me = unwrapTenantMePayload(res)
      const allow = me?.allowTenantEditSender === true
      allowTenantEditSender.value = allow
      allowTenantLoEmailSignature.value = me?.allowTenantLoEmailSignature === true
      allowTenantAdvancedRecipientFiltering.value =
        me?.allowTenantAdvancedRecipientFiltering === true
      allowTenantCtaClickTracking.value = me?.allowTenantCtaClickTracking === true
      allowTenantLendingQbStatus.value = me?.allowTenantLendingQbStatus === true
      allowTenantLoRecipientLists.value = me?.allowTenantLoRecipientLists === true
      allowTenantTemplateApproval.value = me?.allowTenantTemplateApproval === true
      allowTenantImages.value = me?.allowTenantImages === true
      allowTenantAddContactType.value = me?.allowTenantAddContactType === true
      allowTenantMarketingFlyers.value = me?.allowTenantMarketingFlyers === true
      allowTenantShareFlyers.value = me?.allowTenantShareFlyers === true
      allowTenantAiFlyers.value = me?.allowTenantAiFlyers === true
      allowTenantRequireAiFlyerApproval.value =
        me?.allowTenantRequireAiFlyerApproval === true
      allowTenantRetailFlyerContact.value = me?.allowTenantRetailFlyerContact === true
      allowTenantAiFlyerBrandOverride.value = me?.allowTenantAiFlyerBrandOverride === true
      aiFlyerProvider.value = parseAiFlyerProvider(me?.aiFlyerProvider)
      aiFlyerApiKeyConfigured.value = me?.aiFlyerApiKeyConfigured === true
      allowTenantStatusCampaignRules.value = me?.allowTenantStatusCampaignRules === true
      // Default ON when me omits the field (older payloads / existing tenants).
      allowTenantTracking.value = me?.allowTenantTracking !== false
      allowTenantCustomMarketing.value = me?.allowTenantCustomMarketing !== false
      allowTenantAnalytics.value = me?.allowTenantAnalytics !== false
      allowTenantTemplateCategories.value = me?.allowTenantTemplateCategories !== false
      allowTenantRecipientList.value = me?.allowTenantRecipientList !== false
      allowTenantEmailTemplates.value = me?.allowTenantEmailTemplates !== false
      allowTenantCampaigns.value = me?.allowTenantCampaigns !== false
      allowTenantContacts.value = me?.allowTenantContacts !== false
      allowTenantInsertImage.value = me?.allowTenantInsertImage === true
      allowTenantReplaceImage.value = me?.allowTenantReplaceImage === true
      allowTenantGrapesBuilder.value = me?.allowTenantGrapesBuilder === true
      grapesBuilderUrl.value =
        typeof me?.grapesBuilderUrl === 'string' ? me.grapesBuilderUrl.trim() : ''
      allowTenantBeefreeBuilder.value = me?.allowTenantBeefreeBuilder === true
      allowTenantTemplateBuilder.value = me?.allowTenantTemplateBuilder === true
      allowTenantEditText.value = me?.allowTenantEditText === true
      allowTenantEditTextGrapes.value = me?.allowTenantEditTextGrapes === true
      allowTenantResizeImage.value = me?.allowTenantResizeImage === true
      sessionUser.value =
        me?.sessionUser && typeof me.sessionUser === 'object' ? me.sessionUser : null

      // Role-based LO/OM audience only when LO-list feature flag is ON.
      if (allowTenantLoRecipientLists.value) {
        audienceAccess.value =
          me?.audienceAccess ||
          resolveMarketingAudienceAccess({
            tenantUserRole: me?.sessionUser?.role,
            tenantWideContacts: me?.canSelectAnyLoanOfficer === true
          })
      } else if (me?.canSelectAnyLoanOfficer === true) {
        audienceAccess.value = MARKETING_AUDIENCE_ACCESS_TENANT_WIDE
      } else {
        audienceAccess.value = me?.audienceAccess || 'owner_scope'
      }

      const nameFromMe = me?.defaultCampaignSenderName?.trim() || ''
      const emailFromMe = me?.defaultCampaignSenderEmail?.trim() || ''
      if (allow) {
        // Edit-sender ON: use tenant optional Sender name/email as-is (empty stays empty).
        // Do NOT inject a product default company name.
        defaultSenderName.value = nameFromMe
        defaultSenderEmail.value = emailFromMe
      } else {
        defaultSenderName.value = nameFromMe || DEFAULT_CAMPAIGN_SENDER_NAME
        defaultSenderEmail.value = emailFromMe || DEFAULT_CAMPAIGN_SENDER_EMAIL
      }
    } catch {
      allowTenantEditSender.value = false
      allowTenantLoEmailSignature.value = false
      allowTenantAdvancedRecipientFiltering.value = false
      allowTenantCtaClickTracking.value = false
      allowTenantLendingQbStatus.value = false
      allowTenantLoRecipientLists.value = false
      allowTenantTemplateApproval.value = false
      allowTenantImages.value = false
      allowTenantAddContactType.value = false
      allowTenantMarketingFlyers.value = false
      allowTenantShareFlyers.value = false
      allowTenantAiFlyers.value = false
      allowTenantRequireAiFlyerApproval.value = false
      allowTenantRetailFlyerContact.value = false
      allowTenantAiFlyerBrandOverride.value = false
      aiFlyerProvider.value = null
      aiFlyerApiKeyConfigured.value = false
      allowTenantStatusCampaignRules.value = false
      // Keep default-ON pages visible if /me fails — don't break existing tenants.
      allowTenantTracking.value = true
      allowTenantCustomMarketing.value = true
      allowTenantAnalytics.value = true
      allowTenantTemplateCategories.value = true
      allowTenantRecipientList.value = true
      allowTenantEmailTemplates.value = true
      allowTenantCampaigns.value = true
      allowTenantContacts.value = true
      allowTenantInsertImage.value = false
      allowTenantReplaceImage.value = false
      allowTenantGrapesBuilder.value = false
      grapesBuilderUrl.value = ''
      allowTenantBeefreeBuilder.value = false
      allowTenantTemplateBuilder.value = false
      allowTenantEditText.value = false
      allowTenantEditTextGrapes.value = false
      allowTenantResizeImage.value = false
      sessionUser.value = null
      audienceAccess.value = 'owner_scope'
      defaultSenderName.value = DEFAULT_CAMPAIGN_SENDER_NAME
      defaultSenderEmail.value = DEFAULT_CAMPAIGN_SENDER_EMAIL
    } finally {
      loaded.value = true
    }
  }

  return {
    defaultSenderName,
    defaultSenderEmail,
    allowTenantEditSender,
    allowTenantLoEmailSignature,
    allowTenantAdvancedRecipientFiltering,
    allowTenantCtaClickTracking,
    allowTenantLendingQbStatus,
    allowTenantLoRecipientLists,
    allowTenantTemplateApproval,
    allowTenantImages,
    allowTenantAddContactType,
    allowTenantMarketingFlyers,
    allowTenantShareFlyers,
    allowTenantAiFlyers,
    allowTenantRequireAiFlyerApproval,
    allowTenantRetailFlyerContact,
    allowTenantAiFlyerBrandOverride,
    aiFlyerProvider,
    aiFlyerApiKeyConfigured,
    allowTenantStatusCampaignRules,
    allowTenantTracking,
    allowTenantCustomMarketing,
    allowTenantAnalytics,
    allowTenantTemplateCategories,
    allowTenantRecipientList,
    allowTenantEmailTemplates,
    allowTenantCampaigns,
    allowTenantContacts,
    allowTenantInsertImage,
    allowTenantReplaceImage,
    allowTenantGrapesBuilder,
    grapesBuilderUrl,
    allowTenantBeefreeBuilder,
    allowTenantTemplateBuilder,
    allowTenantEditText,
    allowTenantEditTextGrapes,
    allowTenantResizeImage,
    sessionUser,
    audienceAccess,
    canSelectAnyLoanOfficer,
    isSelfOnlyAudience,
    senderDisplayName,
    initialSenderName,
    initialSenderEmail,
    loaded,
    loadDefaultCampaignSender
  }
}
