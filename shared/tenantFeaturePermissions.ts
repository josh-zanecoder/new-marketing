/**
 * Superadmin feature flags for one marketing tenant.
 * These are tenant-wide switches, not per-role CRM permissions.
 */
export const TENANT_FEATURE_PERMISSION_KEYS = [
  'allowTenantEditSender',
  'allowTenantLoEmailSignature',
  'allowTenantAdvancedRecipientFiltering',
  'allowTenantLoRecipientLists',
  'allowTenantAddContactType',
  'allowTenantTemplateApproval',
  'allowTenantImages',
  'allowTenantInsertImage',
  'allowTenantReplaceImage',
  'allowTenantGrapesBuilder',
  'allowTenantBeefreeBuilder',
  'allowTenantTemplateBuilder',
  'allowTenantEditText',
  'allowTenantEditTextGrapes',
  'allowTenantEditTextAdminOnly',
  'allowTenantResizeImage',
  'allowTenantLendingQbStatus',
  'allowTenantCtaClickTracking',
  'allowTenantMarketingFlyers',
  'allowTenantShareFlyers',
  'allowTenantAiFlyers',
  'allowTenantRequireAiFlyerApproval',
  'allowTenantAiFlyerBrandOverride',
  'allowTenantAiFlyerComplianceAssets',
  'allowTenantRetailFlyerContact',
  'allowTenantStatusCampaignRules',
  'allowTenantTracking',
  'allowTenantCustomMarketing',
  'allowTenantAnalytics',
  'allowTenantTemplateCategories',
  'allowTenantRecipientList',
  'allowTenantEmailTemplates',
  'allowTenantCampaigns',
  'allowTenantContacts'
] as const

export type TenantFeaturePermissionKey = (typeof TENANT_FEATURE_PERMISSION_KEYS)[number]

export type TenantFeaturePermissionState = Record<TenantFeaturePermissionKey, boolean>

export type TenantFeaturePermission = {
  key: TenantFeaturePermissionKey
  code: string
  label: string
  description: string
  group: string
  groupLabel: string
  /** Admin PATCH path under `/api/v1/admin/tenants/db/:dbName/`. */
  patchPath: string
}

export const TENANT_FEATURE_PERMISSIONS: readonly TenantFeaturePermission[] = [
  {
    key: 'allowTenantEditSender',
    code: 'campaigns:edit-sender',
    label: 'Edit campaign sender',
    description: 'Tenant can change the From name and email on campaigns.',
    group: 'campaigns',
    groupLabel: 'Campaigns',
    patchPath: 'allow-tenant-edit-sender'
  },
  {
    key: 'allowTenantLoEmailSignature',
    code: 'campaigns:lo-email-signature',
    label: 'LO email signature',
    description:
      'Tenant campaign emails append an LO signature for the From sender (selected LO or contact owner).',
    group: 'campaigns',
    groupLabel: 'Campaigns',
    patchPath: 'allow-tenant-lo-email-signature'
  },
  {
    key: 'allowTenantAdvancedRecipientFiltering',
    code: 'campaigns:advanced-recipient-filtering',
    label: 'Advanced recipient filtering',
    description:
      'Tenant can filter campaign recipients by contact type, assigned loan officer, borrower status, email availability, and address (street, city, state, ZIP), see match counts, preview recipients, and keep audiences live before each send.',
    group: 'campaigns',
    groupLabel: 'Campaigns',
    patchPath: 'allow-tenant-advanced-recipient-filtering'
  },
  {
    key: 'allowTenantCtaClickTracking',
    code: 'campaigns:cta-click-tracking',
    label: 'CTA click tracking',
    description:
      'A campaign shows each button and link with its total and unique clicks, and who clicked it, including their assigned loan officer. When off, campaigns keep a single click total.',
    group: 'campaigns',
    groupLabel: 'Campaigns',
    patchPath: 'allow-tenant-cta-click-tracking'
  },
  {
    key: 'allowTenantCampaigns',
    code: 'campaigns:page',
    label: 'Campaigns',
    description:
      'Shows the Campaigns pages in the sidebar. When off, those pages are hidden. Shared campaign APIs stay available for Custom Marketing and related flows. Status Automation keeps its own permission. Default on — turn off only to hide Campaigns for this tenant.',
    group: 'campaigns',
    groupLabel: 'Campaigns',
    patchPath: 'allow-tenant-campaigns'
  },
  {
    key: 'allowTenantLoRecipientLists',
    code: 'recipient-lists:lo',
    label: 'LO recipient lists',
    description:
      'Tenant can create loan-officer recipient lists, search members, and remove them in bulk.',
    group: 'recipient-lists',
    groupLabel: 'Recipient lists',
    patchPath: 'allow-tenant-lo-recipient-lists'
  },
  {
    key: 'allowTenantRecipientList',
    code: 'recipient-lists:page',
    label: 'Recipient list',
    description:
      'Shows the Recipient list pages in the sidebar. When off, the pages are hidden. Shared recipient-list APIs stay available for Campaigns and Custom Marketing. Independent of LO recipient lists. Default on — turn off only to hide Recipient list for this tenant.',
    group: 'recipient-lists',
    groupLabel: 'Recipient lists',
    patchPath: 'allow-tenant-recipient-list'
  },
  {
    key: 'allowTenantAddContactType',
    code: 'contacts:add-contact-type',
    label: 'Add contact types',
    description:
      'Tenant can create new contact types (for example Realtor or Past client) from the Add contact form and use them right away. Types you set up are unchanged. When off, the tenant can only pick the types already set up for them.',
    group: 'contacts',
    groupLabel: 'Contacts',
    patchPath: 'allow-tenant-add-contact-type'
  },
  {
    key: 'allowTenantContacts',
    code: 'contacts:page',
    label: 'Contacts',
    description:
      'Shows the Contacts page in the sidebar. When off, the page is hidden. Shared contact APIs stay available for Campaigns, Recipient lists, and related flows. Independent of Add contact types. Default on — turn off only to hide Contacts for this tenant.',
    group: 'contacts',
    groupLabel: 'Contacts',
    patchPath: 'allow-tenant-contacts'
  },

  {
    key: 'allowTenantTemplateApproval',
    code: 'email-templates:approval',
    label: 'Template approval',
    description:
      'Requires email templates to be approved before send. Shows Template approvals for OM / Marketing.',
    group: 'email-templates',
    groupLabel: 'Email templates',
    patchPath: 'allow-tenant-template-approval'
  },
  {
    key: 'allowTenantEmailTemplates',
    code: 'email-templates:page',
    label: 'Email templates',
    description:
      'Shows the Email templates library and add/edit pages in the sidebar. When off, those pages are hidden. Shared template APIs stay available for Campaigns, Custom Marketing, and builders. Template approvals and Template categories keep their own permissions. Default on — turn off only to hide Email templates for this tenant.',
    group: 'email-templates',
    groupLabel: 'Email templates',
    patchPath: 'allow-tenant-email-templates'
  },
  {
    key: 'allowTenantImages',
    code: 'images:library',
    label: 'Images library',
    description: 'Shows the Images page. Tenant can upload and delete hosted images.',
    group: 'images',
    groupLabel: 'Images',
    patchPath: 'allow-tenant-images'
  },
  {
    key: 'allowTenantInsertImage',
    code: 'images:insert',
    label: 'Insert image',
    description: 'Tenant can insert new images into email templates.',
    group: 'images',
    groupLabel: 'Images',
    patchPath: 'allow-tenant-insert-image'
  },
  {
    key: 'allowTenantReplaceImage',
    code: 'images:replace',
    label: 'Replace images',
    description: 'Tenant can replace images already in email templates, in the HTML editor and the template builder.',
    group: 'images',
    groupLabel: 'Images',
    patchPath: 'allow-tenant-replace-image'
  },
  {
    key: 'allowTenantGrapesBuilder',
    code: 'email-builder:grapes',
    label: 'Grapes editor',
    description: 'Tenant can open the GrapesJS email editor.',
    group: 'email-builder',
    groupLabel: 'Email builder',
    patchPath: 'allow-tenant-grapes-builder'
  },
  {
    key: 'allowTenantBeefreeBuilder',
    code: 'email-builder:beefree',
    label: 'Beefree editor',
    description: 'Tenant can open the Beefree email builder.',
    group: 'email-builder',
    groupLabel: 'Email builder',
    patchPath: 'allow-tenant-beefree-builder'
  },
  {
    key: 'allowTenantTemplateBuilder',
    code: 'email-builder:template',
    label: 'Template builder',
    description:
      'Tenant can open Template Builder to create and edit emails from scratch, including Add blocks (text, headings, buttons, rows) and images.',
    group: 'email-builder',
    groupLabel: 'Email builder',
    patchPath: 'allow-tenant-template-builder'
  },
  {
    key: 'allowTenantEditText',
    code: 'email-builder:edit-text',
    label: 'Edit text',
    description:
      'Lets users open the visual email canvas and click words to change copy only — no Template Builder nav, Add panel, Sections sidebar, or style controls. Does not require Template Builder. Optionally nest Open Edit in GrapesJS for template Edit.',
    group: 'email-builder',
    groupLabel: 'Email builder',
    patchPath: 'allow-tenant-edit-text'
  },
  {
    key: 'allowTenantEditTextGrapes',
    code: 'email-builder:edit-text-grapes',
    label: 'Open Edit in GrapesJS',
    description:
      'When Edit text is on, template Edit opens GrapesJS instead of the copy-only canvas. Does not enable the sidebar Email builder.',
    group: 'email-builder',
    groupLabel: 'Email builder',
    patchPath: 'allow-tenant-edit-text-grapes'
  },
  {
    key: 'allowTenantEditTextAdminOnly',
    code: 'email-builder:edit-text-admin-only',
    label: 'Admin only',
    description:
      'When on, only users with the Admin role can edit email templates. When off, editing follows the existing template ownership rules.',
    group: 'email-builder',
    groupLabel: 'Email builder',
    patchPath: 'allow-tenant-edit-text-admin-only'
  },
  {
    key: 'allowTenantResizeImage',
    code: 'email-builder:resize',
    label: 'Resize photos',
    description: 'Tenant can resize photos in the visual template builder.',
    group: 'email-builder',
    groupLabel: 'Email builder',
    patchPath: 'allow-tenant-resize-image'
  },
  {
    key: 'allowTenantLendingQbStatus',
    code: 'integrations:lendingqb-status',
    label: 'LendingQB loan status',
    description:
      'Borrower-status categories (New & Active Leads, Active Borrowers, Past Clients, Inactive Leads, On Hold) use the LendingQB loan status synced from the CRM. Original LendingQB statuses are never changed. When off, categories use the existing borrower-status rules.',
    group: 'integrations',
    groupLabel: 'Integrations',
    patchPath: 'allow-tenant-lendingqb-status'
  },
  {
    key: 'allowTenantMarketingFlyers',
    code: 'flyers:library',
    label: 'Marketing Flyers',
    description:
      'Shows the Marketing Flyers page. Tenant can view, upload, and delete marketing flyers (subject to CRM role permissions).',
    group: 'flyers',
    groupLabel: 'Marketing Flyers',
    patchPath: 'allow-tenant-marketing-flyers'
  },
  {
    key: 'allowTenantShareFlyers',
    code: 'flyers:share-contacts',
    label: 'Share flyers with contacts',
    description:
      'Lets the tenant email Marketing Flyers to selected contacts (uses the default campaign sender). Users still need marketing:flyers:share. When AI approval is required, only approved flyers can be shared.',
    group: 'flyers',
    groupLabel: 'Marketing Flyers',
    patchPath: 'allow-tenant-share-flyers'
  },
  {
    key: 'allowTenantAiFlyers',
    code: 'flyers:ai-create',
    label: 'Create flyers with AI',
    description:
      'Lets the tenant create Marketing Flyers with AI (OpenAI, Anthropic, or Gemini). Configure provider, API key, and brand on the AI Flyers tab (key stored encrypted with KMS).',
    group: 'flyers',
    groupLabel: 'Marketing Flyers',
    patchPath: 'allow-tenant-ai-flyers'
  },
  {
    key: 'allowTenantRequireAiFlyerApproval',
    code: 'flyers:ai-approval',
    label: 'Require AI flyer approval before print',
    description:
      'AI-created and AI-revised flyers start as pending until someone with marketing:flyers:approve (or OM/Marketing when CRM codes are omitted) approves them. Uploads are unchanged.',
    group: 'flyers',
    groupLabel: 'Marketing Flyers',
    patchPath: 'allow-tenant-require-ai-flyer-approval'
  },
  {
    key: 'allowTenantAiFlyerBrandOverride',
    code: 'flyers:ai-brand-override',
    label: 'Tenant can edit AI flyer brand',
    description:
      'Shows a settings icon in Create with AI so tenant users with marketing:flyers:ai-config can override the brand name, logo, fonts, colors, color notes, and compliance wording. Provider, model, and API key stay superadmin-only.',
    group: 'flyers',
    groupLabel: 'Marketing Flyers',
    patchPath: 'allow-tenant-ai-flyer-brand-override'
  },
  {
    key: 'allowTenantAiFlyerComplianceAssets',
    code: 'flyers:ai-compliance-assets',
    label: 'Fixed AI flyer logo and footer',
    description:
      'Enables fixed brand logo and compliance footer assets for AI Marketing Flyers so company logo, Equal Housing, NMLS, licenses, and disclaimer stay consistent on every generate. Off by default.',
    group: 'flyers',
    groupLabel: 'Marketing Flyers',
    patchPath: 'allow-tenant-ai-flyer-compliance-assets'
  },
  {
    key: 'allowTenantRetailFlyerContact',
    code: 'flyers:retail-lo-contact',
    label: 'Retail lender (LO flyer contact info)',
    description:
      'On: this tenant is a retail lender — flyer contact info is the loan officer ("Add LO info", LO name, NMLS #) and Retail sends the LOs each user may print for. Off (default): wholesale — flyer contact info is the AE ("Add AE info").',
    group: 'flyers',
    groupLabel: 'Marketing Flyers',
    patchPath: 'allow-tenant-retail-flyer-contact'
  },
  {
    key: 'allowTenantStatusCampaignRules',
    code: 'campaigns:status-rules',
    label: 'Status-based campaign triggers',
    description:
      'Shows Status Automation. Tenant can automatically add contacts to a campaign when their LendingQB loan status changes to a chosen status, and automatically remove them from campaigns when it changes to an excluded status. Uses the synced LendingQB loan status, so turn on LendingQB loan status too. When off, no rule runs and the page is hidden.',
    group: 'campaigns',
    groupLabel: 'Campaign automation',
    patchPath: 'allow-tenant-status-campaign-rules'
  },
  {
    key: 'allowTenantTracking',
    code: 'tracking:page',
    label: 'Tracking',
    description:
      'Shows the Tracking page in the sidebar. When off, the page is hidden and tenant tracking APIs return 403 (campaign tracking panels included). Default on — turn off only to hide Tracking for this tenant.',
    group: 'tracking',
    groupLabel: 'Tracking',
    patchPath: 'allow-tenant-tracking'
  },
  {
    key: 'allowTenantCustomMarketing',
    code: 'custom-marketing:page',
    label: 'Custom Marketing',
    description:
      'Shows the Custom Marketing page in the sidebar. When off, the page is hidden and the Custom Marketing image upload API returns 403. Shared campaign and template APIs stay unchanged. Default on — turn off only to hide Custom Marketing for this tenant.',
    group: 'custom-marketing',
    groupLabel: 'Custom Marketing',
    patchPath: 'allow-tenant-custom-marketing'
  },
  {
    key: 'allowTenantAnalytics',
    code: 'analytics:page',
    label: 'Marketing Analytics',
    description:
      'Shows the Marketing Analytics page in the sidebar. When off, the page is hidden. Shared tracking APIs stay under the Tracking permission. Default on — turn off only to hide Marketing Analytics for this tenant.',
    group: 'analytics',
    groupLabel: 'Marketing Analytics',
    patchPath: 'allow-tenant-analytics'
  },
  {
    key: 'allowTenantTemplateCategories',
    code: 'template-categories:page',
    label: 'Template categories',
    description:
      'Shows the Template categories page in the sidebar. When off, the page is hidden and category create/update/delete APIs return 403. Listing categories for Email templates and Flyers stays available. Default on — turn off only to hide Template categories for this tenant.',
    group: 'template-categories',
    groupLabel: 'Template categories',
    patchPath: 'allow-tenant-template-categories'
  }
]

export type TenantFeaturePermissionGroup = {
  key: string
  label: string
  permissions: TenantFeaturePermission[]
}

/** Flags that stay ON when the registry field is missing (existing default pages). */
export const TENANT_FEATURE_PERMISSION_DEFAULT_ON_KEYS = [
  'allowTenantTracking',
  'allowTenantCustomMarketing',
  'allowTenantAnalytics',
  'allowTenantTemplateCategories',
  'allowTenantRecipientList',
  'allowTenantEmailTemplates',
  'allowTenantCampaigns',
  'allowTenantContacts'
] as const satisfies readonly TenantFeaturePermissionKey[]

export function emptyTenantFeaturePermissionState(): TenantFeaturePermissionState {
  return {
    allowTenantEditSender: false,
    allowTenantLoEmailSignature: false,
    allowTenantAdvancedRecipientFiltering: false,
    allowTenantLoRecipientLists: false,
    allowTenantAddContactType: false,
    allowTenantTemplateApproval: false,
    allowTenantImages: false,
    allowTenantInsertImage: false,
    allowTenantReplaceImage: false,
    allowTenantGrapesBuilder: false,
    allowTenantBeefreeBuilder: false,
    allowTenantTemplateBuilder: false,
    allowTenantEditText: false,
    allowTenantEditTextGrapes: false,
    allowTenantEditTextAdminOnly: false,
    allowTenantResizeImage: false,
    allowTenantLendingQbStatus: false,
    allowTenantCtaClickTracking: false,
    allowTenantMarketingFlyers: false,
    allowTenantShareFlyers: false,
    allowTenantAiFlyers: false,
    allowTenantRequireAiFlyerApproval: false,
    allowTenantAiFlyerBrandOverride: false,
    allowTenantAiFlyerComplianceAssets: false,
    allowTenantRetailFlyerContact: false,
    allowTenantStatusCampaignRules: false,
    // Default ON — Tracking was always available before this flag existed.
    allowTenantTracking: true,
    // Default ON — Custom Marketing was always available before this flag existed.
    allowTenantCustomMarketing: true,
    // Default ON — Marketing Analytics was always available before this flag existed.
    allowTenantAnalytics: true,
    // Default ON — Template categories was always available before this flag existed.
    allowTenantTemplateCategories: true,
    // Default ON — Recipient list was always available before this flag existed.
    allowTenantRecipientList: true,
    // Default ON — Email templates was always available before this flag existed.
    allowTenantEmailTemplates: true,
    // Default ON — Campaigns was always available before this flag existed.
    allowTenantCampaigns: true,
    // Default ON — Contacts was always available before this flag existed.
    allowTenantContacts: true
  }
}

export function tenantFeaturePermissionStateFrom(
  raw: Partial<TenantFeaturePermissionState> | null | undefined
): TenantFeaturePermissionState {
  const base = emptyTenantFeaturePermissionState()
  if (!raw) return base
  const defaultOn = new Set<string>(TENANT_FEATURE_PERMISSION_DEFAULT_ON_KEYS)
  for (const key of TENANT_FEATURE_PERMISSION_KEYS) {
    if (defaultOn.has(key)) {
      // Missing / undefined → keep default ON; only explicit false turns it off.
      base[key] = raw[key] !== false
    } else {
      base[key] = raw[key] === true
    }
  }
  return base
}

export function groupTenantFeaturePermissions(
  permissions: readonly TenantFeaturePermission[] = TENANT_FEATURE_PERMISSIONS
): TenantFeaturePermissionGroup[] {
  const groups: TenantFeaturePermissionGroup[] = []
  for (const permission of permissions) {
    const existing = groups.find((group) => group.key === permission.group)
    if (existing) existing.permissions.push(permission)
    else {
      groups.push({
        key: permission.group,
        label: permission.groupLabel,
        permissions: [permission]
      })
    }
  }
  return groups
}
