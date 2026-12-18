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
  allowTenantAiFlyerComplianceAssets?: boolean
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
  allowTenantEditTextAdminOnly?: boolean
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

/** One in-flight `/tenant/me` across layout + pages (module scope; not SSR-serialized). */
let tenantMeLoadInFlight: Promise<void> | null = null

/**
 * Tenant flags + default sender from `GET /api/v1/tenant/me`.
 * Shared via `useState` so layout/pages/composables do not each spawn a fresh `/me`
 * (that stampede caused cancelled loads, false “flag off” redirects, and rapid Network traffic).
 */
export function useDefaultCampaignSender() {
  const marketingApi = useTenantMarketingApi()
  const defaultSenderName = useState(
    'nmk-tenant-me-default-sender-name',
    () => DEFAULT_CAMPAIGN_SENDER_NAME
  )
  const defaultSenderEmail = useState(
    'nmk-tenant-me-default-sender-email',
    () => DEFAULT_CAMPAIGN_SENDER_EMAIL
  )
  /** Superadmin gate; false preserves read-only sender UI. */
  const allowTenantEditSender = useState('nmk-tenant-me-allow-edit-sender', () => false)
  /** Superadmin gate; false skips LO email signature append at send. */
  const allowTenantLoEmailSignature = useState(
    'nmk-tenant-me-allow-lo-email-signature',
    () => false
  )
  /** Superadmin gate; false keeps classic campaign recipient-list selection. */
  const allowTenantAdvancedRecipientFiltering = useState(
    'nmk-tenant-me-allow-advanced-recipient-filtering',
    () => false
  )
  /** Superadmin gate; false keeps a single campaign click total. */
  const allowTenantCtaClickTracking = useState(
    'nmk-tenant-me-allow-cta-click-tracking',
    () => false
  )
  /** Superadmin gate; false hides LendingQB loan-status UI and keeps keyword status rules. */
  const allowTenantLendingQbStatus = useState(
    'nmk-tenant-me-allow-lending-qb-status',
    () => false
  )
  /** Superadmin gate; false preserves classic recipient-list UI. */
  const allowTenantLoRecipientLists = useState(
    'nmk-tenant-me-allow-lo-recipient-lists',
    () => false
  )
  /** Superadmin gate; false disables email template approval workflow. */
  const allowTenantTemplateApproval = useState(
    'nmk-tenant-me-allow-template-approval',
    () => false
  )
  /** Superadmin gate; false hides the Images library. */
  const allowTenantImages = useState('nmk-tenant-me-allow-images', () => false)
  /** Superadmin gate; false hides "Add new type" in the Add contact form. */
  const allowTenantAddContactType = useState(
    'nmk-tenant-me-allow-add-contact-type',
    () => false
  )
  /** Superadmin gate; false hides Marketing Flyers. */
  const allowTenantMarketingFlyers = useState(
    'nmk-tenant-me-allow-marketing-flyers',
    () => false
  )
  /** Superadmin gate; false hides Share flyer to contacts. */
  const allowTenantShareFlyers = useState('nmk-tenant-me-allow-share-flyers', () => false)
  /** Superadmin gate; false hides Create with AI on Marketing Flyers. */
  const allowTenantAiFlyers = useState('nmk-tenant-me-allow-ai-flyers', () => false)
  /** Superadmin gate; false disables AI flyer approval workflow. */
  const allowTenantRequireAiFlyerApproval = useState(
    'nmk-tenant-me-allow-require-ai-flyer-approval',
    () => false
  )
  /** Superadmin setting; true = retail lender (LO flyer contact info + NMLS). */
  const allowTenantRetailFlyerContact = useState(
    'nmk-tenant-me-allow-retail-flyer-contact',
    () => false
  )
  /** Superadmin gate; false hides the Create with AI brand settings icon. */
  const allowTenantAiFlyerBrandOverride = useState(
    'nmk-tenant-me-allow-ai-flyer-brand-override',
    () => false
  )
  /** Superadmin gate; false keeps fixed AI flyer logo/footer compliance assets off. */
  const allowTenantAiFlyerComplianceAssets = useState(
    'nmk-tenant-me-allow-ai-flyer-compliance-assets',
    () => false
  )
  /** Selected AI flyer provider from registry (no secret). */
  const aiFlyerProvider = useState<AiFlyerProvider | null>(
    'nmk-tenant-me-ai-flyer-provider',
    () => null
  )
  /** True when a KMS-encrypted provider key is configured. */
  const aiFlyerApiKeyConfigured = useState(
    'nmk-tenant-me-ai-flyer-api-key-configured',
    () => false
  )
  /** Superadmin gate; false hides Status Automation (status-based campaign rules). */
  const allowTenantStatusCampaignRules = useState(
    'nmk-tenant-me-allow-status-campaign-rules',
    () => false
  )
  /** Superadmin gate; explicit false hides Tracking. Default ON. */
  const allowTenantTracking = useState('nmk-tenant-me-allow-tracking', () => true)
  /** Superadmin gate; explicit false hides Custom Marketing. Default ON. */
  const allowTenantCustomMarketing = useState(
    'nmk-tenant-me-allow-custom-marketing',
    () => true
  )
  /** Superadmin gate; explicit false hides Marketing Analytics. Default ON. */
  const allowTenantAnalytics = useState('nmk-tenant-me-allow-analytics', () => true)
  /** Superadmin gate; explicit false hides Template categories. Default ON. */
  const allowTenantTemplateCategories = useState(
    'nmk-tenant-me-allow-template-categories',
    () => true
  )
  /** Superadmin gate; explicit false hides Recipient list pages. Default ON. */
  const allowTenantRecipientList = useState(
    'nmk-tenant-me-allow-recipient-list',
    () => true
  )
  /** Superadmin gate; explicit false hides Email templates library / add-edit. Default ON. */
  const allowTenantEmailTemplates = useState(
    'nmk-tenant-me-allow-email-templates',
    () => true
  )
  /** Superadmin gate; explicit false hides Campaigns pages. Default ON. */
  const allowTenantCampaigns = useState('nmk-tenant-me-allow-campaigns', () => true)
  /** Superadmin gate; explicit false hides Contacts page. Default ON. */
  const allowTenantContacts = useState('nmk-tenant-me-allow-contacts', () => true)
  /** Superadmin gate; false hides email template Insert image. */
  const allowTenantInsertImage = useState('nmk-tenant-me-allow-insert-image', () => false)
  /** Superadmin gate; false hides Replace on images already in a template. */
  const allowTenantReplaceImage = useState('nmk-tenant-me-allow-replace-image', () => false)
  /** Superadmin gate; false hides the GrapesJS email editor. */
  const allowTenantGrapesBuilder = useState('nmk-tenant-me-allow-grapes-builder', () => false)
  /** Optional Grapes iframe origin; empty → in-app `/grapes-builder/`. */
  const grapesBuilderUrl = useState('nmk-tenant-me-grapes-builder-url', () => '')
  /** Superadmin gate; false hides the Beefree email builder. */
  const allowTenantBeefreeBuilder = useState(
    'nmk-tenant-me-allow-beefree-builder',
    () => false
  )
  /** Superadmin gate; false hides the template image builder. */
  const allowTenantTemplateBuilder = useState(
    'nmk-tenant-me-allow-template-builder',
    () => false
  )
  /** Superadmin gate; false keeps template words read-only. */
  const allowTenantEditText = useState('nmk-tenant-me-allow-edit-text', () => false)
  /** When Edit text is on, template Edit opens GrapesJS (not sidebar Email builder). */
  const allowTenantEditTextGrapes = useState(
    'nmk-tenant-me-allow-edit-text-grapes',
    () => false
  )
  /** When true, only the Admin role can edit email templates. */
  const allowTenantEditTextAdminOnly = useState(
    'nmk-tenant-me-allow-edit-text-admin-only',
    () => false
  )
  /** Superadmin gate; false hides photo resize handles. */
  const allowTenantResizeImage = useState('nmk-tenant-me-allow-resize-image', () => false)
  const sessionUser = useState<TenantMeSessionUser | null>(
    'nmk-tenant-me-session-user',
    () => null
  )
  const audienceAccess = useState<MarketingAudienceAccess>(
    'nmk-tenant-me-audience-access',
    () => 'owner_scope'
  )
  const loaded = useState('nmk-tenant-me-loaded', () => false)
  /** True after at least one successful `/tenant/me` apply (keeps last-good flags on later failures). */
  const loadSucceeded = useState('nmk-tenant-me-load-succeeded', () => false)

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

  async function loadDefaultCampaignSender(options?: { force?: boolean }) {
    const force = options?.force === true
    // A failed SSR/client load sets loaded=true with safe defaults. Must retry on the
    // next call until one apply succeeds — otherwise Images/Approvals stay wrong forever.
    const cacheHit = loaded.value && loadSucceeded.value

    if (tenantMeLoadInFlight) {
      await tenantMeLoadInFlight
      if (!force && loadSucceeded.value) return
    } else if (!force && cacheHit) {
      return
    }

    const run = (async () => {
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
        allowTenantAiFlyerComplianceAssets.value =
          me?.allowTenantAiFlyerComplianceAssets === true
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
        allowTenantEditTextAdminOnly.value = me?.allowTenantEditTextAdminOnly === true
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
        loadSucceeded.value = true
      } catch {
        // Keep last-good flags if a later refresh fails (avoids false “flag off” → dashboard jumps).
        if (loadSucceeded.value) return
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
        allowTenantAiFlyerComplianceAssets.value = false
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
        allowTenantEditTextAdminOnly.value = false
        allowTenantResizeImage.value = false
        sessionUser.value = null
        audienceAccess.value = 'owner_scope'
        defaultSenderName.value = DEFAULT_CAMPAIGN_SENDER_NAME
        defaultSenderEmail.value = DEFAULT_CAMPAIGN_SENDER_EMAIL
      } finally {
        loaded.value = true
      }
    })()

    tenantMeLoadInFlight = run
    try {
      await run
    } finally {
      if (tenantMeLoadInFlight === run) tenantMeLoadInFlight = null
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
    allowTenantAiFlyerComplianceAssets,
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
    allowTenantEditTextAdminOnly,
    allowTenantResizeImage,
    sessionUser,
    audienceAccess,
    canSelectAnyLoanOfficer,
    isSelfOnlyAudience,
    senderDisplayName,
    initialSenderName,
    initialSenderEmail,
    loaded,
    loadSucceeded,
    loadDefaultCampaignSender
  }
}
