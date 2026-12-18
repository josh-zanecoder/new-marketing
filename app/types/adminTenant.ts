export interface AdminTenantRow {
  name: string
  email: string | null
  dbName: string
  /** Registry `clients.tenantId`; null if not set. */
  tenantId: string | null
  apiKeyPrefix: string | null
  /** Registry `crmAppUrl` for handoff “Back to CRM”. */
  crmAppUrl: string | null
  /**
   * Full Kafka topic for outbound marketing events, or `null` for default `{prefix}.{tenant}`.
   */
  kafkaOutboundTopic: string | null
  /** Default campaign From email; null uses global fallback. */
  defaultCampaignSenderEmail: string | null
  /** From address: tenant default sender, or per-recipient contact owner (same as Reply-To). */
  campaignFromAddressMode: 'default' | 'contact_owner'
  /**
   * When true, retail/tenant marketing may edit campaign sender.
   * Default false = superadmin-managed sender only.
   */
  allowTenantEditSender: boolean
  /**
   * When true, campaign emails append an LO signature for the From sender.
   * Default false = no LO signature.
   */
  allowTenantLoEmailSignature: boolean
  /**
   * Optional full HTML signature template with {{lo.*}} merge tokens.
   * `null` uses the built-in default template.
   */
  loEmailSignatureHtml: string | null
  /**
   * When true, campaign create/schedule can use Advanced Recipient Filtering
   * (CRM Contacts filters, match count, preview, live audience before send).
   * Default false = classic recipient-list selection only.
   */
  allowTenantAdvancedRecipientFiltering: boolean
  /**
   * When true, a campaign shows each button's clicks and who clicked it.
   * Default false keeps a single click total.
   */
  allowTenantCtaClickTracking: boolean
  /**
   * When true, borrower-status categories use the LendingQB loan status synced from the CRM.
   * Default false = existing keyword rules on the borrower status.
   */
  allowTenantLendingQbStatus: boolean
  /**
   * When true, retail/tenant marketing may create LO-scoped recipient lists.
   * Default false = existing recipient-list behavior only.
   */
  allowTenantLoRecipientLists: boolean
  /**
   * When true, retail/tenant marketing requires email template approval before send.
   * Default false = classic templates (no approval workflow).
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
  allowTenantRetailFlyerContact: boolean
  /** When true, tenant users may edit AI flyer brand guidelines. */
  allowTenantAiFlyerBrandOverride: boolean
  /** When true, AI flyer logo and compliance footer assets are enabled. */
  allowTenantAiFlyerComplianceAssets: boolean
  /** Selected AI flyer provider, or null when unset. */
  aiFlyerProvider: 'openai' | 'anthropic' | 'gemini' | null
  /** Selected generation model for the provider, or null when provider unset. */
  aiFlyerModel: string | null
  /** OpenAI API base URL used for generation (default `https://api.openai.com/v1`). */
  aiFlyerOpenAiBaseUrl?: string
  /** True when a KMS-encrypted provider API key is stored. */
  aiFlyerApiKeyConfigured: boolean
  /** Masked prefix of the AI provider key (never the full secret). */
  aiFlyerApiKeyPrefix: string | null
  /** Per-tenant brand guidelines for AI flyer generation. */
  aiFlyerBrandGuidelines: {
    brandName: string
    fonts: string[]
    colors: { primary: string[]; secondary: string[] }
    colorNotes: string
    complianceWording: string
    referenceFlyerIds: string[]
    logo: { dataUrl?: string; url?: string; fileName: string; mime: string } | null
    footer: {
      image: { dataUrl?: string; url?: string; fileName: string; mime: string } | null
      label: string
      nmls: string
    }
  }
  /** True when any brand guideline field is set. */
  aiFlyerBrandGuidelinesConfigured: boolean
  /**
   * When true, retail/tenant marketing may use status-based campaign rules.
   * Default false hides Status Automation.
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
  /** Isolated Grapes builder origin; null uses env `NUXT_PUBLIC_GRAPES_BUILDER_URL`. */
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
  /** Default campaign From name; null uses global fallback. */
  defaultCampaignSenderName: string | null
  /** True when a custom Brevo API key is stored for this tenant. */
  brevoApiKeyConfigured: boolean
  /** Masked prefix of the custom Brevo key (never the full secret). */
  brevoApiKeyPrefix: string | null
  /** True when a custom Brevo webhook secret is stored for this tenant. */
  brevoWebhookSecretConfigured: boolean
  /** Masked prefix of the custom Brevo webhook secret (never the full secret). */
  brevoWebhookSecretPrefix: string | null
  /** Outbound email provider for campaigns. Default BREVO. */
  emailProvider?: 'BREVO' | 'ZC_MAIL'
  zcMailBaseUrl?: string | null
  zcMailTenant?: string | null
  zcMailArchive?: boolean
  zcMailApiKeyConfigured?: boolean
  zcMailApiKeyPrefix?: string | null
  /** True when a custom zcMail webhook HMAC secret is stored for this tenant. */
  zcMailWebhookSecretConfigured?: boolean
  /** Masked prefix of the custom zcMail webhook secret (never the full secret). */
  zcMailWebhookSecretPrefix?: string | null
  status: string
}
