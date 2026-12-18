import type { RegistryTenantDoc, TenantAdminRow } from '@server/types/registry/registryTenant.types'
import {
  parseTenantEmailProvider,
  TENANT_EMAIL_PROVIDER_ZC_MAIL,
  type TenantEmailProvider
} from '@server/constants/emailProvider'
import {
  parseCampaignFromAddressMode,
  type CampaignFromAddressMode
} from '~~/shared/campaignFromAddressMode'
import { parseAllowTenantEditSender } from '~~/shared/allowTenantEditSender'
import { parseAllowTenantLoEmailSignature } from '~~/shared/allowTenantLoEmailSignature'
import { parseLoEmailSignatureHtml } from '~~/shared/emailLoSignature'
import { parseAllowTenantAdvancedRecipientFiltering } from '~~/shared/allowTenantAdvancedRecipientFiltering'
import { parseAllowTenantCtaClickTracking } from '~~/shared/allowTenantCtaClickTracking'
import { parseAllowTenantLendingQbStatus } from '~~/shared/allowTenantLendingQbStatus'
import { parseAllowTenantLoRecipientLists } from '~~/shared/allowTenantLoRecipientLists'
import { parseAllowTenantTemplateApproval } from '~~/shared/allowTenantTemplateApproval'
import { parseAllowTenantRequireAiFlyerApproval } from '~~/shared/allowTenantRequireAiFlyerApproval'
import { parseAllowTenantRetailFlyerContact } from '~~/shared/allowTenantRetailFlyerContact'
import { parseAllowTenantAiFlyerBrandOverride } from '~~/shared/allowTenantAiFlyerBrandOverride'
import { parseAllowTenantAiFlyerComplianceAssets } from '~~/shared/allowTenantAiFlyerComplianceAssets'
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
import { parseAllowTenantAddContactType } from '~~/shared/allowTenantAddContactType'
import { parseRegistryAiFlyerConfig } from '@server/utils/aiFlyer/parseRegistryAiFlyerConfig'
import { parseAllowTenantStatusCampaignRules } from '~~/shared/allowTenantStatusCampaignRules'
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function parseRegistryCampaignSenderFields(doc: RegistryTenantDoc): {
  defaultCampaignSenderEmail: string | null
  defaultCampaignSenderName: string | null
} {
  const emailRaw = doc.defaultCampaignSenderEmail
  const defaultCampaignSenderEmail =
    typeof emailRaw === 'string' && emailRaw.trim()
      ? emailRaw.trim().toLowerCase()
      : null

  const nameRaw = doc.defaultCampaignSenderName
  const defaultCampaignSenderName =
    typeof nameRaw === 'string' && nameRaw.trim() ? nameRaw.trim() : null

  return { defaultCampaignSenderEmail, defaultCampaignSenderName }
}

export function parseRegistryCampaignFromAddressMode(
  doc: RegistryTenantDoc
): CampaignFromAddressMode {
  return parseCampaignFromAddressMode(doc.campaignFromAddressMode)
}

export function parseRegistryAllowTenantEditSender(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantEditSender(doc.allowTenantEditSender)
}

export function parseRegistryAllowTenantLoEmailSignature(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantLoEmailSignature(doc.allowTenantLoEmailSignature)
}

export function parseRegistryLoEmailSignatureHtml(doc: RegistryTenantDoc): string | null {
  return parseLoEmailSignatureHtml(doc.loEmailSignatureHtml)
}

export function parseRegistryAllowTenantAdvancedRecipientFiltering(
  doc: RegistryTenantDoc
): boolean {
  return parseAllowTenantAdvancedRecipientFiltering(doc.allowTenantAdvancedRecipientFiltering)
}

export function parseRegistryAllowTenantCtaClickTracking(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantCtaClickTracking(doc.allowTenantCtaClickTracking)
}

export function parseRegistryAllowTenantLendingQbStatus(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantLendingQbStatus(doc.allowTenantLendingQbStatus)
}

export function parseRegistryAllowTenantLoRecipientLists(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantLoRecipientLists(doc.allowTenantLoRecipientLists)
}

export function parseRegistryAllowTenantTemplateApproval(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantTemplateApproval(doc.allowTenantTemplateApproval)
}

export function parseRegistryAllowTenantRequireAiFlyerApproval(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantRequireAiFlyerApproval(doc.allowTenantRequireAiFlyerApproval)
}

export function parseRegistryAllowTenantRetailFlyerContact(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantRetailFlyerContact(doc.allowTenantRetailFlyerContact)
}

export function parseRegistryAllowTenantAiFlyerBrandOverride(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantAiFlyerBrandOverride(doc.allowTenantAiFlyerBrandOverride)
}

export function parseRegistryAllowTenantAiFlyerComplianceAssets(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantAiFlyerComplianceAssets(doc.allowTenantAiFlyerComplianceAssets)
}

export function parseRegistryAllowTenantImages(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantImages(doc.allowTenantImages)
}

export function parseRegistryAllowTenantAddContactType(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantAddContactType(doc.allowTenantAddContactType)
}

export function parseRegistryAllowTenantMarketingFlyers(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantMarketingFlyers(doc.allowTenantMarketingFlyers)
}

export function parseRegistryAllowTenantTracking(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantTracking(doc.allowTenantTracking)
}

export function parseRegistryAllowTenantCustomMarketing(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantCustomMarketing(doc.allowTenantCustomMarketing)
}

export function parseRegistryAllowTenantAnalytics(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantAnalytics(doc.allowTenantAnalytics)
}

export function parseRegistryAllowTenantTemplateCategories(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantTemplateCategories(doc.allowTenantTemplateCategories)
}

export function parseRegistryAllowTenantRecipientList(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantRecipientList(doc.allowTenantRecipientList)
}

export function parseRegistryAllowTenantEmailTemplates(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantEmailTemplates(doc.allowTenantEmailTemplates)
}

export function parseRegistryAllowTenantCampaigns(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantCampaigns(doc.allowTenantCampaigns)
}

export function parseRegistryAllowTenantContacts(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantContacts(doc.allowTenantContacts)
}

export function parseRegistryAllowTenantShareFlyers(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantShareFlyers(doc.allowTenantShareFlyers)
}

export function parseRegistryAllowTenantStatusCampaignRules(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantStatusCampaignRules(doc.allowTenantStatusCampaignRules)
}

export function parseRegistryAllowTenantInsertImage(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantInsertImage(doc.allowTenantInsertImage)
}

export function parseRegistryAllowTenantReplaceImage(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantReplaceImage(doc)
}

export function parseRegistryAllowTenantGrapesBuilder(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantGrapesBuilder(doc.allowTenantGrapesBuilder)
}

export function parseRegistryAllowTenantBeefreeBuilder(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantBeefreeBuilder(doc.allowTenantBeefreeBuilder)
}

export function parseRegistryAllowTenantTemplateBuilder(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantTemplateBuilder(doc.allowTenantTemplateBuilder)
}

export function parseRegistryAllowTenantEditText(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantEditText(doc.allowTenantEditText)
}

export function parseRegistryAllowTenantEditTextGrapes(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantEditTextGrapes(doc.allowTenantEditTextGrapes)
}

export function parseRegistryAllowTenantEditTextAdminOnly(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantEditTextAdminOnly(doc.allowTenantEditTextAdminOnly)
}

export function parseRegistryAllowTenantResizeImage(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantResizeImage(doc.allowTenantResizeImage)
}

export function normalizeCampaignSenderEmailInput(
  raw: string | null | undefined
): string | null {
  if (raw === null || raw === undefined) return null
  const trimmed = String(raw).trim()
  if (!trimmed) return null
  const e = trimmed.toLowerCase()
  if (!EMAIL_RE.test(e)) {
    throw createError({ statusCode: 400, message: 'Invalid default campaign sender email' })
  }
  return e
}

export function normalizeCampaignSenderNameInput(
  raw: string | null | undefined
): string | null {
  if (raw === null || raw === undefined) return null
  const trimmed = String(raw).trim()
  return trimmed || null
}

/** Mask a Brevo API key for admin display (never return the full secret). */
export function maskBrevoApiKeyPrefix(raw: string): string | null {
  const key = raw.trim()
  if (!key) return null
  if (key.length < 8) return '••••'
  return `${key.slice(0, 4)}…${key.slice(-4)}`
}

/** Normalize admin input: empty → null (use env). */
export function normalizeBrevoApiKeyInput(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null
  const trimmed = String(raw).trim()
  return trimmed || null
}

export function parseRegistryBrevoApiKey(doc: RegistryTenantDoc): {
  brevoApiKey: string | null
  brevoApiKeyConfigured: boolean
  brevoApiKeyPrefix: string | null
} {
  const raw = doc.brevoApiKey
  const brevoApiKey =
    typeof raw === 'string' && raw.trim() ? raw.trim() : null
  return {
    brevoApiKey,
    brevoApiKeyConfigured: Boolean(brevoApiKey),
    brevoApiKeyPrefix: brevoApiKey ? maskBrevoApiKeyPrefix(brevoApiKey) : null
  }
}

/** Normalize admin webhook-secret input: empty → null (use env). */
export function normalizeBrevoWebhookSecretInput(
  raw: string | null | undefined
): string | null {
  return normalizeBrevoApiKeyInput(raw)
}

export function parseRegistryBrevoWebhookSecret(doc: RegistryTenantDoc): {
  brevoWebhookSecret: string | null
  brevoWebhookSecretConfigured: boolean
  brevoWebhookSecretPrefix: string | null
} {
  const raw = doc.brevoWebhookSecret
  const brevoWebhookSecret =
    typeof raw === 'string' && raw.trim() ? raw.trim() : null
  return {
    brevoWebhookSecret,
    brevoWebhookSecretConfigured: Boolean(brevoWebhookSecret),
    brevoWebhookSecretPrefix: brevoWebhookSecret
      ? maskBrevoApiKeyPrefix(brevoWebhookSecret)
      : null
  }
}

export function normalizeZcMailWebhookSecretInput(
  raw: string | null | undefined
): string | null {
  return normalizeBrevoApiKeyInput(raw)
}

export function parseRegistryZcMailWebhookSecret(doc: RegistryTenantDoc): {
  zcMailWebhookSecret: string | null
  zcMailWebhookSecretConfigured: boolean
  zcMailWebhookSecretPrefix: string | null
} {
  const raw = doc.zcMailWebhookSecret
  const zcMailWebhookSecret =
    typeof raw === 'string' && raw.trim() ? raw.trim() : null
  return {
    zcMailWebhookSecret,
    zcMailWebhookSecretConfigured: Boolean(zcMailWebhookSecret),
    zcMailWebhookSecretPrefix: zcMailWebhookSecret
      ? maskBrevoApiKeyPrefix(zcMailWebhookSecret)
      : null
  }
}

export function parseRegistryZcMailFields(doc: RegistryTenantDoc): {
  emailProvider: TenantEmailProvider
  zcMailBaseUrl: string | null
  zcMailTenant: string | null
  zcMailArchive: boolean
  zcMailApiKey: string | null
  zcMailApiKeyConfigured: boolean
  zcMailApiKeyPrefix: string | null
  zcMailWebhookSecret: string | null
  zcMailWebhookSecretConfigured: boolean
  zcMailWebhookSecretPrefix: string | null
} {
  const emailProvider = parseTenantEmailProvider(doc.emailProvider)
  const zcMailBaseUrl =
    typeof doc.zcMailBaseUrl === 'string' && doc.zcMailBaseUrl.trim()
      ? doc.zcMailBaseUrl.trim().replace(/\/+$/, '')
      : null
  const zcMailTenant =
    typeof doc.zcMailTenant === 'string' && doc.zcMailTenant.trim()
      ? doc.zcMailTenant.trim()
      : null
  const zcMailApiKey =
    typeof doc.zcMailApiKey === 'string' && doc.zcMailApiKey.trim()
      ? doc.zcMailApiKey.trim()
      : null
  const webhook = parseRegistryZcMailWebhookSecret(doc)
  return {
    emailProvider,
    zcMailBaseUrl,
    zcMailTenant,
    zcMailArchive: doc.zcMailArchive !== false,
    zcMailApiKey,
    zcMailApiKeyConfigured: Boolean(zcMailApiKey),
    zcMailApiKeyPrefix: zcMailApiKey ? maskBrevoApiKeyPrefix(zcMailApiKey) : null,
    zcMailWebhookSecret: webhook.zcMailWebhookSecret,
    zcMailWebhookSecretConfigured: webhook.zcMailWebhookSecretConfigured,
    zcMailWebhookSecretPrefix: webhook.zcMailWebhookSecretPrefix
  }
}

export function normalizeZcMailTenantInput(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null
  const trimmed = String(raw).trim()
  return trimmed || null
}

export function normalizeZcMailApiKeyInput(raw: string | null | undefined): string | null {
  return normalizeBrevoApiKeyInput(raw)
}

/** Apply optional zcMail fields onto `$set` / `$unset`. Validates when provider is ZC_MAIL. */
export function applyZcMailRegistryPatch(params: {
  existing: RegistryTenantDoc
  body: {
    emailProvider?: string | null
    zcMailBaseUrl?: string | null
    zcMailTenant?: string | null
    zcMailArchive?: boolean
    zcMailApiKey?: string | null
    zcMailWebhookSecret?: string | null
  }
  $set: Record<string, unknown>
  $unset: Record<string, ''>
}): void {
  const prev = parseRegistryZcMailFields(params.existing)
  const body = params.body

  let nextProvider = prev.emailProvider
  if (Object.prototype.hasOwnProperty.call(body, 'emailProvider') && body.emailProvider != null) {
    nextProvider = parseTenantEmailProvider(body.emailProvider)
    params.$set.emailProvider = nextProvider
  }

  if (Object.prototype.hasOwnProperty.call(body, 'zcMailBaseUrl')) {
    const next = body.zcMailBaseUrl == null || String(body.zcMailBaseUrl).trim() === ''
      ? null
      : normalizeZcMailBaseUrl(body.zcMailBaseUrl)
    if (next) params.$set.zcMailBaseUrl = next
    else params.$unset.zcMailBaseUrl = ''
    prev.zcMailBaseUrl = next
  }

  if (Object.prototype.hasOwnProperty.call(body, 'zcMailTenant')) {
    const next = normalizeZcMailTenantInput(body.zcMailTenant)
    if (next) params.$set.zcMailTenant = next
    else params.$unset.zcMailTenant = ''
    prev.zcMailTenant = next
  }

  if (Object.prototype.hasOwnProperty.call(body, 'zcMailArchive')) {
    params.$set.zcMailArchive = body.zcMailArchive !== false
    prev.zcMailArchive = body.zcMailArchive !== false
  }

  if (Object.prototype.hasOwnProperty.call(body, 'zcMailApiKey')) {
    const next = normalizeZcMailApiKeyInput(body.zcMailApiKey)
    if (next) {
      params.$set.zcMailApiKey = next
      prev.zcMailApiKey = next
      prev.zcMailApiKeyConfigured = true
    } else {
      params.$unset.zcMailApiKey = ''
      prev.zcMailApiKey = null
      prev.zcMailApiKeyConfigured = false
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'zcMailWebhookSecret')) {
    const next = normalizeZcMailWebhookSecretInput(body.zcMailWebhookSecret)
    if (next) {
      params.$set.zcMailWebhookSecret = next
      prev.zcMailWebhookSecret = next
      prev.zcMailWebhookSecretConfigured = true
    } else {
      params.$unset.zcMailWebhookSecret = ''
      prev.zcMailWebhookSecret = null
      prev.zcMailWebhookSecretConfigured = false
    }
  }

  if (nextProvider === TENANT_EMAIL_PROVIDER_ZC_MAIL) {
    const nextBase =
      (typeof params.$set.zcMailBaseUrl === 'string' && params.$set.zcMailBaseUrl) ||
      (!params.$unset.zcMailBaseUrl ? prev.zcMailBaseUrl : null)
    const nextTenant =
      (typeof params.$set.zcMailTenant === 'string' && params.$set.zcMailTenant) ||
      (!params.$unset.zcMailTenant ? prev.zcMailTenant : null)
    const nextKey =
      (typeof params.$set.zcMailApiKey === 'string' && params.$set.zcMailApiKey) ||
      (!params.$unset.zcMailApiKey ? prev.zcMailApiKey : null)
    if (!nextTenant) {
      throw createError({
        statusCode: 400,
        message: 'zcMail tenant is required when email provider is zcMail'
      })
    }
    if (!nextBase) {
      throw createError({
        statusCode: 400,
        message: 'zcMail base URL is required when email provider is zcMail'
      })
    }
    if (!nextKey) {
      throw createError({
        statusCode: 400,
        message: 'zcMail API key is required when email provider is zcMail'
      })
    }
  }
}

export function toTenantAdminRow(doc: RegistryTenantDoc): TenantAdminRow | null {
  const name = typeof doc.name === 'string' ? doc.name : ''
  const email = typeof doc.email === 'string' ? doc.email : null
  const dbName = typeof doc.dbName === 'string' ? doc.dbName : ''
  const tenantId =
    typeof doc.tenantId === 'string' && doc.tenantId ? doc.tenantId : null
  const apiKeyPrefix =
    typeof doc.clientKeyPrefix === 'string' && doc.clientKeyPrefix
      ? doc.clientKeyPrefix
      : typeof doc.apiKeyPrefix === 'string' && doc.apiKeyPrefix
        ? doc.apiKeyPrefix
        : null
  const createdAt =
    doc.createdAt instanceof Date
      ? doc.createdAt.toISOString()
      : typeof doc.createdAt === 'string'
        ? new Date(doc.createdAt).toISOString()
        : null

  const crmRaw = doc.crmAppUrl
  const crmAppUrl =
    typeof crmRaw === 'string' && crmRaw.trim()
      ? crmRaw.trim().replace(/\/+$/, '')
      : null

  const koRaw = doc.kafkaOutboundTopic
  const kafkaOutboundTopic =
    typeof koRaw === 'string' && koRaw.trim() ? koRaw.trim() : null

  const { defaultCampaignSenderEmail, defaultCampaignSenderName } =
    parseRegistryCampaignSenderFields(doc)
  const campaignFromAddressMode = parseRegistryCampaignFromAddressMode(doc)
  const allowTenantEditSender = parseRegistryAllowTenantEditSender(doc)
  const allowTenantLoEmailSignature = parseRegistryAllowTenantLoEmailSignature(doc)
  const loEmailSignatureHtml = parseRegistryLoEmailSignatureHtml(doc)
  const allowTenantAdvancedRecipientFiltering =
    parseRegistryAllowTenantAdvancedRecipientFiltering(doc)
  const allowTenantCtaClickTracking = parseRegistryAllowTenantCtaClickTracking(doc)
  const allowTenantLendingQbStatus = parseRegistryAllowTenantLendingQbStatus(doc)
  const allowTenantLoRecipientLists = parseRegistryAllowTenantLoRecipientLists(doc)
  const allowTenantTemplateApproval = parseRegistryAllowTenantTemplateApproval(doc)
  const allowTenantRequireAiFlyerApproval = parseRegistryAllowTenantRequireAiFlyerApproval(doc)
  const allowTenantRetailFlyerContact = parseRegistryAllowTenantRetailFlyerContact(doc)
  const allowTenantAiFlyerBrandOverride = parseRegistryAllowTenantAiFlyerBrandOverride(doc)
  const allowTenantAiFlyerComplianceAssets =
    parseRegistryAllowTenantAiFlyerComplianceAssets(doc)
  const allowTenantImages = parseRegistryAllowTenantImages(doc)
  const allowTenantAddContactType = parseRegistryAllowTenantAddContactType(doc)
  const allowTenantMarketingFlyers = parseRegistryAllowTenantMarketingFlyers(doc)
  const allowTenantShareFlyers = parseRegistryAllowTenantShareFlyers(doc)
  const aiFlyer = parseRegistryAiFlyerConfig(doc)
  const allowTenantStatusCampaignRules = parseRegistryAllowTenantStatusCampaignRules(doc)
  const allowTenantTracking = parseRegistryAllowTenantTracking(doc)
  const allowTenantCustomMarketing = parseRegistryAllowTenantCustomMarketing(doc)
  const allowTenantAnalytics = parseRegistryAllowTenantAnalytics(doc)
  const allowTenantTemplateCategories = parseRegistryAllowTenantTemplateCategories(doc)
  const allowTenantRecipientList = parseRegistryAllowTenantRecipientList(doc)
  const allowTenantEmailTemplates = parseRegistryAllowTenantEmailTemplates(doc)
  const allowTenantCampaigns = parseRegistryAllowTenantCampaigns(doc)
  const allowTenantContacts = parseRegistryAllowTenantContacts(doc)
  const allowTenantInsertImage = parseRegistryAllowTenantInsertImage(doc)
  const allowTenantReplaceImage = parseRegistryAllowTenantReplaceImage(doc)
  const allowTenantGrapesBuilder = parseRegistryAllowTenantGrapesBuilder(doc)
  const grapesBuilderUrl = parseGrapesBuilderUrl(doc.grapesBuilderUrl)
  const allowTenantBeefreeBuilder = parseRegistryAllowTenantBeefreeBuilder(doc)
  const allowTenantTemplateBuilder = parseRegistryAllowTenantTemplateBuilder(doc)
  const allowTenantEditText = parseRegistryAllowTenantEditText(doc)
  const allowTenantEditTextGrapes = parseRegistryAllowTenantEditTextGrapes(doc)
  const allowTenantEditTextAdminOnly = parseRegistryAllowTenantEditTextAdminOnly(doc)
  const allowTenantResizeImage = parseRegistryAllowTenantResizeImage(doc)
  const { brevoApiKeyConfigured, brevoApiKeyPrefix } = parseRegistryBrevoApiKey(doc)
  const { brevoWebhookSecretConfigured, brevoWebhookSecretPrefix } =
    parseRegistryBrevoWebhookSecret(doc)
  const zcMail = parseRegistryZcMailFields(doc)

  if (!name || !dbName || !createdAt) return null
  return {
    name,
    email,
    dbName,
    tenantId,
    apiKeyPrefix,
    createdAt,
    crmAppUrl,
    kafkaOutboundTopic,
    defaultCampaignSenderEmail,
    defaultCampaignSenderName,
    campaignFromAddressMode,
    allowTenantEditSender,
    allowTenantLoEmailSignature,
    loEmailSignatureHtml,
    allowTenantAdvancedRecipientFiltering,
    allowTenantCtaClickTracking,
    allowTenantLendingQbStatus,
    allowTenantLoRecipientLists,
    allowTenantTemplateApproval,
    allowTenantRequireAiFlyerApproval,
    allowTenantRetailFlyerContact,
    allowTenantAiFlyerBrandOverride,
    allowTenantAiFlyerComplianceAssets,
    allowTenantImages,
    allowTenantAddContactType,
    allowTenantMarketingFlyers,
    allowTenantShareFlyers,
    allowTenantAiFlyers: aiFlyer.allowTenantAiFlyers,
    aiFlyerProvider: aiFlyer.aiFlyerProvider,
    aiFlyerModel: aiFlyer.aiFlyerModel,
    aiFlyerOpenAiBaseUrl: aiFlyer.aiFlyerOpenAiBaseUrl,
    aiFlyerApiKeyConfigured: aiFlyer.aiFlyerApiKeyConfigured,
    aiFlyerApiKeyPrefix: aiFlyer.aiFlyerApiKeyPrefix,
    aiFlyerBrandGuidelines: aiFlyer.aiFlyerBrandGuidelines,
    aiFlyerBrandGuidelinesConfigured: aiFlyer.aiFlyerBrandGuidelinesConfigured,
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
    brevoApiKeyConfigured,
    brevoApiKeyPrefix,
    brevoWebhookSecretConfigured,
    brevoWebhookSecretPrefix,
    emailProvider: zcMail.emailProvider,
    zcMailBaseUrl: zcMail.zcMailBaseUrl,
    zcMailTenant: zcMail.zcMailTenant,
    zcMailArchive: zcMail.zcMailArchive,
    zcMailApiKeyConfigured: zcMail.zcMailApiKeyConfigured,
    zcMailApiKeyPrefix: zcMail.zcMailApiKeyPrefix,
    zcMailWebhookSecretConfigured: zcMail.zcMailWebhookSecretConfigured,
    zcMailWebhookSecretPrefix: zcMail.zcMailWebhookSecretPrefix
  }
}
