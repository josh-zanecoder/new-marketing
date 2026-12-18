import type { H3Event } from 'h3'
import { getRegistryConnection } from '../lib/mongoose'
import {
  isAdminAuthContext,
  isRegisteredTenantAuthContext,
  isTenantApiKeyAuthContext,
  resolveTenantIdForTenantAuth,
  findRegistryTenantByDbName,
  tenantUserEmailFromAuth
} from './registry-auth'
import { resolveCampaignSenderDefaultsFromDoc } from '@server/utils/campaign/resolveDefaultCampaignSender'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import { parseAllowTenantEditSender } from '~~/shared/allowTenantEditSender'
import { parseAllowTenantLoEmailSignature } from '~~/shared/allowTenantLoEmailSignature'
import { parseAllowTenantAdvancedRecipientFiltering } from '~~/shared/allowTenantAdvancedRecipientFiltering'
import { parseAllowTenantCtaClickTracking } from '~~/shared/allowTenantCtaClickTracking'
import { parseAllowTenantLendingQbStatus } from '~~/shared/allowTenantLendingQbStatus'
import { parseAllowTenantLoRecipientLists } from '~~/shared/allowTenantLoRecipientLists'
import { parseAllowTenantTemplateApproval } from '~~/shared/allowTenantTemplateApproval'
import { parseAllowTenantImages } from '~~/shared/allowTenantImages'
import { parseAllowTenantMarketingFlyers } from '~~/shared/allowTenantMarketingFlyers'
import { parseAllowTenantTracking } from '~~/shared/allowTenantTracking'
import { parseAllowTenantCustomMarketing } from '~~/shared/allowTenantCustomMarketing'
import { parseAllowTenantAnalytics } from '~~/shared/allowTenantAnalytics'
import { parseAllowTenantTemplateCategories } from '~~/shared/allowTenantTemplateCategories'
import { parseAllowTenantRecipientList } from '~~/shared/allowTenantRecipientList'
import { parseAllowTenantEmailTemplates } from '~~/shared/allowTenantEmailTemplates'
import { parseAllowTenantCampaigns } from '~~/shared/allowTenantCampaigns'
import { parseAllowTenantContacts } from '~~/shared/allowTenantContacts'
import { parseAllowTenantShareFlyers } from '~~/shared/allowTenantShareFlyers'
import { parseAllowTenantAiFlyers } from '~~/shared/allowTenantAiFlyers'
import { parseAllowTenantRequireAiFlyerApproval } from '~~/shared/allowTenantRequireAiFlyerApproval'
import { parseAllowTenantRetailFlyerContact } from '~~/shared/allowTenantRetailFlyerContact'
import { parseAllowTenantAiFlyerBrandOverride } from '~~/shared/allowTenantAiFlyerBrandOverride'
import { parseAllowTenantAiFlyerComplianceAssets } from '~~/shared/allowTenantAiFlyerComplianceAssets'
import { parseAiFlyerProvider } from '~~/shared/constants/aiFlyerProvider'
import { isAiFlyerSecretEnvelope } from '~~/shared/constants/aiFlyerKms'
import { parseAllowTenantAddContactType } from '~~/shared/allowTenantAddContactType'
import {
  canRoleUseStatusCampaignRules,
  parseAllowTenantStatusCampaignRules
} from '~~/shared/allowTenantStatusCampaignRules'
import { parseAllowTenantInsertImage } from '~~/shared/allowTenantInsertImage'
import { parseAllowTenantReplaceImage } from '~~/shared/allowTenantReplaceImage'
import { parseAllowTenantGrapesBuilder } from '~~/shared/allowTenantGrapesBuilder'
import { parseAllowTenantBeefreeBuilder } from '~~/shared/allowTenantBeefreeBuilder'
import { parseGrapesBuilderUrl } from '~~/shared/grapesBuilderUrl'
import { parseAllowTenantTemplateBuilder } from '~~/shared/allowTenantTemplateBuilder'
import { parseAllowTenantEditText } from '~~/shared/allowTenantEditText'
import { parseAllowTenantEditTextGrapes } from '~~/shared/allowTenantEditTextGrapes'
import { parseAllowTenantEditTextAdminOnly } from '~~/shared/allowTenantEditTextAdminOnly'
import { parseAllowTenantResizeImage } from '~~/shared/allowTenantResizeImage'
import { tenantUserFieldsFromAuth } from '@server/utils/emailMerge/tenantUserFromAuth'
import { formatPersonDisplayName } from '~~/shared/formatPersonDisplayName'
import { marketingAudienceAccessPayload } from '@server/utils/auth/marketingAudienceFromAuth'

export async function buildTenantMeResponse(event: H3Event) {
  const auth = event.context.auth as unknown
  if (!auth || typeof auth !== 'object') {
    throw createError({ statusCode: 401, message: 'Unauthorized' })
  }
  if (isAdminAuthContext(auth)) {
    throw createError({
      statusCode: 403,
      message: 'Tenant-scoped routes require a tenant session or tenant API key'
    })
  }
  if (!isRegisteredTenantAuthContext(auth)) {
    throw createError({
      statusCode: 403,
      message: 'Missing or invalid tenant context'
    })
  }

  const registryConn = await getRegistryConnection()
  const tenantId = await resolveTenantIdForTenantAuth(registryConn, auth)
  const registryDoc = (await registryConn
    .collection('clients')
    .findOne({ dbName: auth.dbName })) as RegistryTenantDoc | null
  const row = await findRegistryTenantByDbName(registryConn, auth.dbName)
  const senderDefaults = resolveCampaignSenderDefaultsFromDoc(registryDoc)

  const tenantNameFromKey = isTenantApiKeyAuthContext(auth)
    ? auth.tenantName
    : null

  const crmFromAuth =
    'crmAppUrl' in auth && typeof auth.crmAppUrl === 'string' && auth.crmAppUrl.trim()
      ? auth.crmAppUrl.trim()
      : null

  const sessionFields = tenantUserFieldsFromAuth(auth)
  const sessionEmail =
    (sessionFields?.email || tenantUserEmailFromAuth(auth) || '').trim().toLowerCase() || undefined
  const sessionDisplayName = formatPersonDisplayName({
    firstName: sessionFields?.firstName,
    lastName: sessionFields?.lastName,
    name:
      isTenantApiKeyAuthContext(auth) && typeof auth.tenantUserName === 'string'
        ? auth.tenantUserName
        : undefined
  })
  const sessionRole =
    isTenantApiKeyAuthContext(auth) && typeof auth.tenantUserRole === 'string'
      ? auth.tenantUserRole.trim()
      : ''
  const sessionUser =
    sessionEmail || sessionDisplayName || sessionFields?.firstName || sessionFields?.lastName
      ? {
          ...(sessionEmail ? { email: sessionEmail } : {}),
          ...(sessionFields?.firstName ? { firstName: sessionFields.firstName } : {}),
          ...(sessionFields?.lastName ? { lastName: sessionFields.lastName } : {}),
          ...(sessionDisplayName ? { name: sessionDisplayName } : {}),
          ...(sessionRole ? { role: sessionRole } : {})
        }
      : undefined

  const allowTenantLoRecipientLists = parseAllowTenantLoRecipientLists(
    registryDoc?.allowTenantLoRecipientLists
  )
  // Ensure audience payload sees the feature flag even if middleware omitted it.
  const authForAudience =
    allowTenantLoRecipientLists && isTenantApiKeyAuthContext(auth)
      ? { ...auth, allowTenantLoRecipientLists: true as const }
      : auth
  const { audienceAccess, canSelectAnyLoanOfficer } =
    marketingAudienceAccessPayload(authForAudience)

  return {
    tenantId: tenantId ?? row?.tenantId ?? null,
    dbName: auth.dbName,
    tenantName: row?.tenantName ?? tenantNameFromKey ?? null,
    crmAppUrl: crmFromAuth ?? row?.crmAppUrl ?? null,
    defaultCampaignSenderName: senderDefaults.name,
    defaultCampaignSenderEmail: senderDefaults.email,
    /** When false/omitted, campaign sender stays superadmin-managed (existing behavior). */
    allowTenantEditSender: parseAllowTenantEditSender(registryDoc?.allowTenantEditSender),
    /** When false/omitted, campaign emails do not append an LO signature. */
    allowTenantLoEmailSignature: parseAllowTenantLoEmailSignature(
      registryDoc?.allowTenantLoEmailSignature
    ),
    /** When false/omitted, campaign recipient selection stays classic lists only. */
    allowTenantAdvancedRecipientFiltering: parseAllowTenantAdvancedRecipientFiltering(
      registryDoc?.allowTenantAdvancedRecipientFiltering
    ),
    /** When false/omitted, campaigns keep a single click total. */
    allowTenantCtaClickTracking: parseAllowTenantCtaClickTracking(
      registryDoc?.allowTenantCtaClickTracking
    ),
    /** When false/omitted, borrower-status categories keep the keyword rules. */
    allowTenantLendingQbStatus: parseAllowTenantLendingQbStatus(
      registryDoc?.allowTenantLendingQbStatus
    ),
    /** When false/omitted, recipient lists keep classic UI/behavior. */
    allowTenantLoRecipientLists,
    /** When false/omitted, email templates skip the approval workflow. */
    allowTenantTemplateApproval: parseAllowTenantTemplateApproval(
      registryDoc?.allowTenantTemplateApproval
    ),
    /** When false/omitted, the Images library stays hidden. */
    allowTenantImages: parseAllowTenantImages(registryDoc?.allowTenantImages),
    /** When false/omitted, tenants can only pick the contact types set up for them. */
    allowTenantAddContactType: parseAllowTenantAddContactType(registryDoc?.allowTenantAddContactType),
    /** When false/omitted, Marketing Flyers stay hidden. */
    allowTenantMarketingFlyers: parseAllowTenantMarketingFlyers(
      registryDoc?.allowTenantMarketingFlyers
    ),
    /** When false/omitted, Share flyer to contacts stays hidden. */
    allowTenantShareFlyers: parseAllowTenantShareFlyers(registryDoc?.allowTenantShareFlyers),
    /** When false/omitted, AI flyer create stays hidden. */
    allowTenantAiFlyers: parseAllowTenantAiFlyers(registryDoc?.allowTenantAiFlyers),
    /** When false/omitted, AI flyers skip the approval workflow. */
    allowTenantRequireAiFlyerApproval: parseAllowTenantRequireAiFlyerApproval(
      registryDoc?.allowTenantRequireAiFlyerApproval
    ),
    /** True = retail lender (LO flyer contact info + NMLS); false/omitted = wholesale (AE). */
    allowTenantRetailFlyerContact: parseAllowTenantRetailFlyerContact(
      registryDoc?.allowTenantRetailFlyerContact
    ),
    /** When false/omitted, the Create with AI brand settings icon stays hidden. */
    allowTenantAiFlyerBrandOverride: parseAllowTenantAiFlyerBrandOverride(
      registryDoc?.allowTenantAiFlyerBrandOverride
    ),
    /** When false/omitted, fixed AI flyer logo/footer compliance assets stay off. */
    allowTenantAiFlyerComplianceAssets: parseAllowTenantAiFlyerComplianceAssets(
      registryDoc?.allowTenantAiFlyerComplianceAssets
    ),
    /** Selected AI flyer provider when AI create is enabled; never includes the API key. */
    aiFlyerProvider: parseAiFlyerProvider(registryDoc?.aiFlyerProvider),
    /** True when a KMS-encrypted provider key is configured (no secret returned). */
    aiFlyerApiKeyConfigured: Boolean(
      typeof registryDoc?.aiFlyerApiKeyCiphertext === 'string' &&
        isAiFlyerSecretEnvelope(registryDoc.aiFlyerApiKeyCiphertext)
    ),
    /** When false/omitted (or non-Marketing/OM CRM role), Status Automation stays hidden. */
    allowTenantStatusCampaignRules:
      parseAllowTenantStatusCampaignRules(registryDoc?.allowTenantStatusCampaignRules) &&
      canRoleUseStatusCampaignRules(sessionRole),
    /** When explicit false, Tracking stays hidden. Missing → ON (existing default). */
    allowTenantTracking: parseAllowTenantTracking(registryDoc?.allowTenantTracking),
    /** When explicit false, Custom Marketing stays hidden. Missing → ON (existing default). */
    allowTenantCustomMarketing: parseAllowTenantCustomMarketing(
      registryDoc?.allowTenantCustomMarketing
    ),
    /** When explicit false, Marketing Analytics stays hidden. Missing → ON (existing default). */
    allowTenantAnalytics: parseAllowTenantAnalytics(registryDoc?.allowTenantAnalytics),
    /** When explicit false, Template categories stays hidden. Missing → ON (existing default). */
    allowTenantTemplateCategories: parseAllowTenantTemplateCategories(
      registryDoc?.allowTenantTemplateCategories
    ),
    /** When explicit false, Recipient list pages stay hidden. Missing → ON (existing default). */
    allowTenantRecipientList: parseAllowTenantRecipientList(registryDoc?.allowTenantRecipientList),
    /** When explicit false, Email templates library stays hidden. Missing → ON (existing default). */
    allowTenantEmailTemplates: parseAllowTenantEmailTemplates(
      registryDoc?.allowTenantEmailTemplates
    ),
    /** When explicit false, Campaigns pages stay hidden. Missing → ON (existing default). */
    allowTenantCampaigns: parseAllowTenantCampaigns(registryDoc?.allowTenantCampaigns),
    /** When explicit false, Contacts page stays hidden. Missing → ON (existing default). */
    allowTenantContacts: parseAllowTenantContacts(registryDoc?.allowTenantContacts),
    /** When false/omitted, email template Insert image stays hidden. */
    allowTenantInsertImage: parseAllowTenantInsertImage(registryDoc?.allowTenantInsertImage),
    /** When false, Replace on images already in a template stays hidden. */
    allowTenantReplaceImage: parseAllowTenantReplaceImage(registryDoc),
    /** When false/omitted, the GrapesJS email editor stays hidden. */
    allowTenantGrapesBuilder: parseAllowTenantGrapesBuilder(registryDoc?.allowTenantGrapesBuilder),
    /** Isolated Grapes builder origin; null → env `NUXT_PUBLIC_GRAPES_BUILDER_URL`. */
    grapesBuilderUrl: parseGrapesBuilderUrl(registryDoc?.grapesBuilderUrl),
    /** When false/omitted, the Beefree email builder stays hidden. */
    allowTenantBeefreeBuilder: parseAllowTenantBeefreeBuilder(registryDoc?.allowTenantBeefreeBuilder),
    /** When false/omitted, the template image builder stays hidden. */
    allowTenantTemplateBuilder: parseAllowTenantTemplateBuilder(registryDoc?.allowTenantTemplateBuilder),
    /** When false/omitted, words in the template builder stay read-only. */
    allowTenantEditText: parseAllowTenantEditText(registryDoc?.allowTenantEditText),
    /** When true (and Edit text is on), template Edit opens GrapesJS — not the sidebar builder. */
    allowTenantEditTextGrapes: parseAllowTenantEditTextGrapes(registryDoc?.allowTenantEditTextGrapes),
    /** When true, only the Admin role can edit email templates. */
    allowTenantEditTextAdminOnly: parseAllowTenantEditTextAdminOnly(
      registryDoc?.allowTenantEditTextAdminOnly
    ),
    /** When false/omitted, photo resize handles stay hidden. */
    allowTenantResizeImage: parseAllowTenantResizeImage(registryDoc?.allowTenantResizeImage),
    /**
     * When LO-list flag ON: LO/LOA → self_only; OM/Marketing → tenant_wide.
     * When OFF: classic handoff (tenant_wide or owner_scope).
     */
    audienceAccess,
    canSelectAnyLoanOfficer,
    /** Logged-in LO / CRM user — preferred for sender UI display name. */
    ...(sessionUser ? { sessionUser } : {})
  }
}
