/** Raw registry row (`clients` collection). Field names match stored documents. */
export interface RegistryTenantDoc {
  _id?: unknown
  name?: unknown
  email?: unknown
  dbName?: unknown
  tenantId?: unknown
  clientKeyPrefix?: unknown
  /** Legacy field on some registry docs */
  apiKeyPrefix?: unknown
  createdAt?: unknown
  /** CRM web app base URL for “Back to CRM” after tenant handoff. */
  crmAppUrl?: unknown
  /**
   * When set, outbound marketing Kafka events use this **full** topic name instead of
   * `{KAFKA_TOPIC_MARKETING_EVENTS}.{tenantSuffix}`.
   */
  kafkaOutboundTopic?: unknown
  /** Default From name for new campaigns when the user leaves sender name empty. */
  defaultCampaignSenderName?: unknown
  /** Default From email for new campaigns when the user leaves sender email empty. */
  defaultCampaignSenderEmail?: unknown
  /**
   * Who appears in From: `default` = tenant/campaign sender email;
   * `contact_owner` = same address as Reply-To (contact AE).
   */
  campaignFromAddressMode?: unknown
  /**
   * When true, retail/tenant marketing may edit campaign sender.
   * Missing/false → sender remains superadmin-managed only.
   */
  allowTenantEditSender?: unknown
  /**
   * When true, campaign emails append an LO signature for the From sender.
   * Missing/false → no LO signature.
   */
  allowTenantLoEmailSignature?: unknown
  /**
   * Optional full HTML signature template with {{lo.*}} merge tokens.
   * Missing/empty → built-in Sistar default template.
   */
  loEmailSignatureHtml?: unknown
  /**
   * When true, campaign create/schedule can filter recipients with CRM Contacts
   * filters (assigned LO, borrower status, email availability, address, contact type, etc.).
   * Missing/false → classic recipient-list selection only.
   */
  allowTenantAdvancedRecipientFiltering?: unknown
  /**
   * When true, a campaign shows each button's clicks and who clicked it.
   * Missing/false → campaigns keep a single click total.
   */
  allowTenantCtaClickTracking?: unknown
  /**
   * When true, marketing borrower-status categories use the LendingQB loan status synced from
   * the CRM. Missing/false → existing keyword rules on the borrower status.
   */
  allowTenantLendingQbStatus?: unknown
  /**
   * When true, retail/tenant marketing may create LO-scoped recipient lists.
   * Missing/false → existing recipient-list behavior only.
   */
  allowTenantLoRecipientLists?: unknown
  /**
   * When true, retail/tenant marketing requires email template approval before send.
   * Missing/false → classic templates (no approval workflow).
   */
  allowTenantTemplateApproval?: unknown
  /**
   * When true, retail/tenant marketing may use the hosted Images library.
   * Missing/false → Images stay hidden.
   */
  allowTenantImages?: unknown
  /**
   * When true, tenant marketing may create new contact types from the Add contact form.
   * Missing/false → only superadmin-managed contact types.
   */
  allowTenantAddContactType?: unknown
  /**
   * When true, retail/tenant marketing may use Marketing Flyers.
   * Missing/false → Marketing Flyers stay hidden.
   */
  allowTenantMarketingFlyers?: unknown
  /**
   * When true, tenant may email Marketing Flyers to contacts.
   * Missing/false → Share to contacts stays hidden/disabled.
   */
  allowTenantShareFlyers?: unknown
  /**
   * When true, tenant may create Marketing Flyers with AI.
   * Missing/false → AI create stays hidden.
   */
  allowTenantAiFlyers?: unknown
  /**
   * When true, AI-created / AI-revised flyers require approval before print.
   */
  allowTenantRequireAiFlyerApproval?: unknown
  /** True = retail lender (LO flyer contact info + NMLS); missing/false = wholesale (AE). */
  allowTenantRetailFlyerContact?: unknown
  /** When true, tenant users (with marketing:flyers:ai-config) may edit AI flyer brand guidelines. */
  allowTenantAiFlyerBrandOverride?: unknown
  /**
   * When true, tenant may use AI flyer brand logo and compliance footer assets.
   * Missing/false → feature stays off.
   */
  allowTenantAiFlyerComplianceAssets?: unknown
  /** AI flyer provider: `openai` | `anthropic` | `gemini`. */
  aiFlyerProvider?: unknown
  /**
   * Allowlisted generation model id for the selected provider.
   * Missing / unknown → provider default (`parseAiFlyerModel`).
   */
  aiFlyerModel?: unknown
  /** OpenAI API base URL (e.g. `https://us.api.openai.com/v1`); missing → global default. */
  aiFlyerOpenAiBaseUrl?: unknown
  /** KMS (or local) envelope ciphertext for the provider API key. Never return to clients. */
  aiFlyerApiKeyCiphertext?: unknown
  /** Masked API key prefix for admin display (non-secret). */
  aiFlyerApiKeyPrefix?: unknown
  /**
   * Per-tenant AI flyer brand guidelines (fonts, colors, compliance, sample flyer ids).
   * Missing → empty; never use a global/default brand.
   */
  aiFlyerBrandGuidelines?: unknown
  /**
   * When true, tenant may use status-based campaign rules (auto enroll / auto remove).
   * Missing/false → Status Automation stays hidden and no rule runs.
   */
  allowTenantStatusCampaignRules?: unknown
  /**
   * When true (or missing), tenant marketing shows Tracking.
   * Explicit false → Tracking page/nav hidden and tenant tracking APIs return 403.
   */
  allowTenantTracking?: unknown
  /**
   * When true (or missing), tenant marketing shows Custom Marketing.
   * Explicit false → Custom Marketing page/nav hidden and its image upload API returns 403.
   */
  allowTenantCustomMarketing?: unknown
  /**
   * When true (or missing), tenant marketing shows Marketing Analytics.
   * Explicit false → Marketing Analytics page/nav hidden. Shared tracking APIs stay under Tracking.
   */
  allowTenantAnalytics?: unknown
  /**
   * When true (or missing), tenant marketing shows Template categories.
   * Explicit false → page/nav hidden and category create/update/delete return 403.
   * Category list GET stays available for Email templates and Flyers.
   */
  allowTenantTemplateCategories?: unknown
  /**
   * When true (or missing), tenant marketing shows Recipient list pages.
   * Explicit false → pages/nav hidden. Shared recipient-list APIs stay for Campaigns/Custom Marketing.
   */
  allowTenantRecipientList?: unknown
  /**
   * When true (or missing), tenant marketing shows Email templates library / add-edit pages.
   * Explicit false → those pages/nav hidden. Shared template APIs stay for Campaigns / builders.
   */
  allowTenantEmailTemplates?: unknown
  /**
   * When true (or missing), tenant marketing shows Campaigns pages.
   * Explicit false → pages/nav hidden. Shared campaign APIs stay for Custom Marketing.
   */
  allowTenantCampaigns?: unknown
  /**
   * When true (or missing), tenant marketing shows the Contacts page.
   * Explicit false → page/nav hidden. Shared contact APIs stay for Campaigns / Recipient lists.
   */
  allowTenantContacts?: unknown
  /**
   * When true, retail/tenant marketing may insert new images into email templates.
   * Missing/false → Insert image stays hidden. Independent of the Images library.
   */
  allowTenantInsertImage?: unknown
  /**
   * When true, the tenant may replace images already in email templates.
   * Missing → follows Insert image / template builder (pre-split behaviour) until a value is stored.
   */
  allowTenantReplaceImage?: unknown
  /**
   * When true, the tenant may open the GrapesJS email editor.
   * Missing/false → Grapes stays hidden.
   */
  allowTenantGrapesBuilder?: unknown
  /**
   * Origin for the isolated Grapes email builder iframe (e.g. https://grapes.example.com).
   * Missing/empty → tenant uses env `NUXT_PUBLIC_GRAPES_BUILDER_URL`.
   */
  grapesBuilderUrl?: unknown
  /**
   * When true, the tenant may open the Beefree email builder.
   * Missing/false → Beefree stays hidden.
   */
  allowTenantBeefreeBuilder?: unknown
  /**
   * When true, the tenant may open the template builder and replace images.
   * Missing/false → the template builder stays hidden.
   */
  allowTenantTemplateBuilder?: unknown
  /**
   * When true, the tenant may change words in the visual template builder.
   * Missing/false → text stays read-only.
   */
  allowTenantEditText?: unknown
  /**
   * When true (and Edit text is on), template Edit opens GrapesJS.
   * Does not enable the sidebar Email builder. Missing/false → copy-only canvas.
   */
  allowTenantEditTextGrapes?: unknown
  /**
   * When true, only the CRM Admin role can edit email templates.
   * Missing/false → editing follows template ownership.
   */
  allowTenantEditTextAdminOnly?: unknown
  /**
   * When true, the tenant may resize photos in the visual template builder.
   * Missing/false → resize handles stay hidden.
   */
  allowTenantResizeImage?: unknown
  /** Optional per-tenant Brevo transactional API key; empty/missing → env `BREVO_API_KEY`. */
  brevoApiKey?: unknown
  /**
   * Optional per-tenant Brevo transactional webhook secret; empty/missing → env
   * `BREVO_WEBHOOK_SECRET`.
   */
  brevoWebhookSecret?: unknown
  /** Outbound email provider for campaigns / test sends. Default Brevo. */
  emailProvider?: unknown
  /** zcMail API base URL (non-secret). */
  zcMailBaseUrl?: unknown
  /** zcMail tenant slug sent as body `tenant` (SES TenantName). */
  zcMailTenant?: unknown
  /** When true, zcMail archives outbound mail. Default true. */
  zcMailArchive?: unknown
  /** Per-tenant zcMail API key. */
  zcMailApiKey?: unknown
  /**
   * Optional per-tenant zcMail webhook HMAC secret; empty/missing → env
   * `ZC_MAIL_WEBHOOK_SECRET`.
   */
  zcMailWebhookSecret?: unknown
}

/** Admin list row for a registered tenant (registry). */
export interface TenantAdminRow {
  name: string
  email: string | null
  dbName: string
  tenantId: string | null
  /** Masked prefix for the tenant API key (from `clientKeyPrefix` in Mongo). */
  apiKeyPrefix: string | null
  createdAt: string
  /** Per-tenant CRM origin, e.g. https://app.client.com */
  crmAppUrl: string | null
  /**
   * Full Kafka topic for this tenant’s outbound marketing events, or `null` to use the default
   * `{prefix}.{sanitized tenant name}` pattern.
   */
  kafkaOutboundTopic: string | null
  /** Per-tenant default campaign From name; `null` uses shared fallback. */
  defaultCampaignSenderName: string | null
  /** Per-tenant default campaign From email; `null` uses shared fallback. */
  defaultCampaignSenderEmail: string | null
  /** From address: tenant default sender, or per-recipient contact owner (Reply-To). */
  campaignFromAddressMode: 'default' | 'contact_owner'
  /**
   * When true, retail/tenant marketing may edit campaign sender.
   * Default false preserves superadmin-only sender management.
   */
  allowTenantEditSender: boolean
  /**
   * When true, campaign emails append an LO signature for the From sender.
   * Default false keeps emails without an LO signature.
   */
  allowTenantLoEmailSignature: boolean
  /**
   * Optional full HTML signature template with {{lo.*}} merge tokens.
   * `null` uses the built-in default template.
   */
  loEmailSignatureHtml: string | null
  /**
   * When true, campaign create/schedule can use Advanced Recipient Filtering.
   * Default false preserves classic recipient-list selection.
   */
  allowTenantAdvancedRecipientFiltering: boolean
  /**
   * When true, a campaign shows each button's clicks and who clicked it.
   * Default false keeps a single click total.
   */
  allowTenantCtaClickTracking: boolean
  /**
   * When true, marketing borrower-status categories use the LendingQB loan status.
   * Default false preserves the existing keyword rules.
   */
  allowTenantLendingQbStatus: boolean
  /**
   * When true, retail/tenant marketing may create LO-scoped recipient lists.
   * Default false preserves existing recipient-list behavior.
   */
  allowTenantLoRecipientLists: boolean
  /**
   * When true, retail/tenant marketing requires email template approval before send.
   * Default false preserves classic templates (no approval workflow).
   */
  allowTenantTemplateApproval: boolean
  /**
   * When true, retail/tenant marketing may use the hosted Images library.
   * Default false hides the Images page.
   */
  allowTenantImages: boolean
  /**
   * When true, tenant marketing may create new contact types from the Add contact form.
   * Default false keeps contact types superadmin-managed.
   */
  allowTenantAddContactType: boolean
  /**
   * When true, retail/tenant marketing may use Marketing Flyers.
   * Default false hides the Marketing Flyers page.
   */
  allowTenantMarketingFlyers: boolean
  /**
   * When true, tenant may email Marketing Flyers to contacts.
   * Default false hides Share to contacts.
   */
  allowTenantShareFlyers: boolean
  /**
   * When true, tenant may create Marketing Flyers with AI.
   * Default false hides AI create.
   */
  allowTenantAiFlyers: boolean
  /** When true, AI flyers require approval before print. */
  allowTenantRequireAiFlyerApproval: boolean
  /** True = retail lender (LO flyer contact info + NMLS); false = wholesale (AE). */
  allowTenantRetailFlyerContact: boolean
  /** When true, tenant users may edit AI flyer brand guidelines (not provider / model / key). */
  allowTenantAiFlyerBrandOverride: boolean
  /**
   * When true, AI flyer logo and compliance footer assets are enabled.
   * Default false.
   */
  allowTenantAiFlyerComplianceAssets: boolean
  /** Selected AI flyer provider, or null when unset. */
  aiFlyerProvider: 'openai' | 'anthropic' | 'gemini' | null
  /** Selected generation model for the provider, or null when provider unset. */
  aiFlyerModel: string | null
  /** OpenAI API base URL used for generation (default `https://api.openai.com/v1`). */
  aiFlyerOpenAiBaseUrl: string
  /** True when a KMS-encrypted provider API key is stored. */
  aiFlyerApiKeyConfigured: boolean
  /** Masked prefix of the AI provider key (never the full secret). */
  aiFlyerApiKeyPrefix: string | null
  /** Per-tenant brand guidelines for AI flyer generation (empty when unset). */
  aiFlyerBrandGuidelines: {
    brandName: string
    fonts: string[]
    colors: { primary: string[]; secondary: string[] }
    colorNotes: string
    complianceWording: string
    referenceFlyerIds: string[]
    logo: {
      fileName: string
      mime: string
      dataUrl?: string
      url?: string
    } | null
    footer: {
      image: {
        fileName: string
        mime: string
        dataUrl?: string
        url?: string
      } | null
      label: string
      nmls: string
    }
  }
  /** True when any brand guideline field is set. */
  aiFlyerBrandGuidelinesConfigured: boolean
  /**
   * When true, tenant may use status-based campaign rules.
   * Default false hides Status Automation and stops rules from running.
   */
  allowTenantStatusCampaignRules: boolean
  /**
   * When true (or missing), tenant marketing shows Tracking.
   * Default true. Explicit false hides Tracking.
   */
  allowTenantTracking: boolean
  /**
   * When true (or missing), tenant marketing shows Custom Marketing.
   * Default true. Explicit false hides Custom Marketing.
   */
  allowTenantCustomMarketing: boolean
  /**
   * When true (or missing), tenant marketing shows Marketing Analytics.
   * Default true. Explicit false hides Marketing Analytics.
   */
  allowTenantAnalytics: boolean
  /**
   * When true (or missing), tenant marketing shows Template categories.
   * Default true. Explicit false hides Template categories management.
   */
  allowTenantTemplateCategories: boolean
  /**
   * When true (or missing), tenant marketing shows Recipient list pages.
   * Default true. Explicit false hides Recipient list.
   */
  allowTenantRecipientList: boolean
  /**
   * When true (or missing), tenant marketing shows Email templates library / add-edit pages.
   * Default true. Explicit false hides Email templates.
   */
  allowTenantEmailTemplates: boolean
  /**
   * When true (or missing), tenant marketing shows Campaigns pages.
   * Default true. Explicit false hides Campaigns.
   */
  allowTenantCampaigns: boolean
  /**
   * When true (or missing), tenant marketing shows the Contacts page.
   * Default true. Explicit false hides Contacts.
   */
  allowTenantContacts: boolean
  /**
   * When true, retail/tenant marketing may insert or replace images in email templates.
   * Default false hides Insert image.
   */
  allowTenantInsertImage: boolean
  allowTenantReplaceImage: boolean
  /** When true, the tenant may open the GrapesJS email editor. Default false. */
  allowTenantGrapesBuilder: boolean
  /** Isolated Grapes builder origin for this tenant; null uses env default. */
  grapesBuilderUrl: string | null
  /** When true, the tenant may open the Beefree email builder. Default false. */
  allowTenantBeefreeBuilder: boolean
  /** When true, the tenant may open the template image builder. Default false. */
  allowTenantTemplateBuilder: boolean
  /** When true, the tenant may change words in the visual template builder. Default false. */
  allowTenantEditText: boolean
  /** When true (and Edit text is on), template Edit opens GrapesJS. Default false. */
  allowTenantEditTextGrapes: boolean
  /** When true, only the Admin role can edit email templates. Default false. */
  allowTenantEditTextAdminOnly: boolean
  /** When true, the tenant may resize photos in the visual template builder. Default false. */
  allowTenantResizeImage: boolean
  /** True when a custom Brevo API key is stored for this tenant. */
  brevoApiKeyConfigured: boolean
  /** Masked prefix of the custom Brevo key (never the full secret). */
  brevoApiKeyPrefix: string | null
  /** True when a custom Brevo webhook secret is stored for this tenant. */
  brevoWebhookSecretConfigured: boolean
  /** Masked prefix of the custom Brevo webhook secret (never the full secret). */
  brevoWebhookSecretPrefix: string | null
  /** Outbound email provider. */
  emailProvider: 'BREVO' | 'ZC_MAIL'
  zcMailBaseUrl: string | null
  zcMailTenant: string | null
  zcMailArchive: boolean
  zcMailApiKeyConfigured: boolean
  zcMailApiKeyPrefix: string | null
  /** True when a custom zcMail webhook HMAC secret is stored for this tenant. */
  zcMailWebhookSecretConfigured: boolean
  /** Masked prefix of the custom zcMail webhook secret (never the full secret). */
  zcMailWebhookSecretPrefix: string | null
}
