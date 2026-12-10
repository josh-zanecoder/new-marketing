import { MARKETING_FLYERS_READ_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'

export type MarketingSidebarNavItem = {
  to: string
  label: string
  iconPath: string
  /** When true, only show if superadmin LO Recipients toggle is ON. */
  requiresLoRecipientLists?: boolean
  /** When true, only show if superadmin Template approval toggle is ON. */
  requiresTenantTemplateApproval?: boolean
  /** When true, only show for OM / Marketing (template approvers). */
  requiresTemplateApprover?: boolean
  /** When true, only show if superadmin AI flyer approval toggle is ON. */
  requiresTenantRequireAiFlyerApproval?: boolean
  /** When true, only show for users who can approve flyers. */
  requiresFlyerApprover?: boolean
  /** When true, only show if superadmin Images toggle is ON. */
  requiresTenantImages?: boolean
  /** When true, only show if superadmin Marketing Flyers toggle is ON. */
  requiresTenantMarketingFlyers?: boolean
  /** When true, only show if superadmin Status-based campaign triggers toggle is ON. */
  requiresTenantStatusCampaignRules?: boolean
  /** When true, only show if superadmin Tracking toggle is ON (default ON when unset). */
  requiresTenantTracking?: boolean
  /** When true, only show if superadmin Custom Marketing toggle is ON (default ON when unset). */
  requiresTenantCustomMarketing?: boolean
  /** When true, only show if superadmin Marketing Analytics toggle is ON (default ON when unset). */
  requiresTenantAnalytics?: boolean
  /** When true, only show if superadmin Template categories toggle is ON (default ON when unset). */
  requiresTenantTemplateCategories?: boolean
  /** When true, only show if superadmin Recipient list toggle is ON (default ON when unset). */
  requiresTenantRecipientList?: boolean
  /** When true, only show if superadmin Email templates toggle is ON (default ON when unset). */
  requiresTenantEmailTemplates?: boolean
  /** When true, only show if superadmin Campaigns toggle is ON (default ON when unset). */
  requiresTenantCampaigns?: boolean
  /** When true, only show if superadmin Contacts toggle is ON (default ON when unset). */
  requiresTenantContacts?: boolean
  /** When true, only show if superadmin Beefree toggle is ON. */
  requiresTenantBeefree?: boolean
  /** When true, only show if superadmin Grapes editor toggle is ON (always shown in local dev). */
  requiresTenantGrapesBuilder?: boolean
  /** When true, only show if superadmin Template builder toggle is ON. */
  requiresTenantTemplateBuilder?: boolean
  /** When set, CRM handoff users need this permission to see the item. */
  requiredPermission?: string
}

export function filterMarketingSidebarNavItems(
  items: MarketingSidebarNavItem[],
  permissions: string[] | undefined,
): MarketingSidebarNavItem[] {
  // Firebase and legacy handoff sessions have no CRM permission snapshot.
  // Preserve their existing navigation until an item opts into a permission.
  if (permissions === undefined) return items
  const granted = new Set(permissions)
  return items.filter(
    (item) => !item.requiredPermission || granted.has(item.requiredPermission),
  )
}

export const marketingSidebarNavItems: MarketingSidebarNavItem[] = [
  {
    to: '/tenant/dashboard',
    label: 'Dashboard',
    requiredPermission: 'marketing:dashboard:read',
    iconPath:
      'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z',
  },
  {
    to: '/tenant/contacts',
    label: 'Contacts',
    requiresTenantContacts: true,
    requiredPermission: 'marketing:contacts:read',
    iconPath:
      'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
  },
  {
    to: '/tenant/recipient-list',
    label: 'Recipient list',
    requiresTenantRecipientList: true,
    requiredPermission: 'marketing:recipient-lists:read',
    iconPath:
      'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z',
  },
  {
    to: '/tenant/email-templates',
    label: 'Email templates',
    requiresTenantEmailTemplates: true,
    requiredPermission: 'marketing:email-templates:read',
    iconPath:
      'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z',
  },
  {
    to: '/tenant/email-templates/approvals',
    label: 'Template approvals',
    requiresTenantTemplateApproval: true,
    requiresTemplateApprover: true,
    iconPath:
      'M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  {
    to: '/tenant/grapes-builder',
    label: 'Email builder',
    requiresTenantGrapesBuilder: true,
    requiredPermission: 'marketing:email-templates:read',
    iconPath:
      'M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5A1.5 1.5 0 0021.75 18V6A1.5 1.5 0 0020.25 4.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z',
  },
  {
    to: '/tenant/template-builder',
    label: 'Template builder',
    requiresTenantTemplateBuilder: true,
    requiredPermission: 'marketing:email-templates:read',
    iconPath:
      'M4 5a1 1 0 011-1h14a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h6a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zM16 14v6M13 17h6',
  },
  {
    to: "/tenant/images",
    label: "Images",
    requiresTenantImages: true,
    iconPath:
      'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
  },
  {
    to: '/tenant/email-templates/categories',
    label: 'Template categories',
    requiresTenantTemplateCategories: true,
    requiredPermission: 'marketing:template-categories:read',
    iconPath:
      'M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3zM6 6h.008v.008H6V6z',
  },
  {
    to: '/tenant/campaigns',
    label: 'Campaigns',
    requiresTenantCampaigns: true,
    requiredPermission: 'marketing:campaigns:read',
    iconPath:
      'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  },
  {
    to: '/tenant/status-rules',
    label: 'Status Automation',
    requiresTenantStatusCampaignRules: true,
    iconPath:
      'M13 10V3L4 14h7v7l9-11h-7z',
  },
  {
    to: '/tenant/custom-marketing',
    label: 'Custom Marketing',
    requiresTenantCustomMarketing: true,
    requiredPermission: 'marketing:custom-marketing:read',
    iconPath:
      'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',
  },
  {
    to: '/tenant/flyers',
    label: 'Marketing Flyers',
    requiresTenantMarketingFlyers: true,
    requiredPermission: MARKETING_FLYERS_READ_PERMISSION,
    iconPath:
      'M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z',
  },
  {
    to: '/tenant/flyers/approvals',
    label: 'Flyer approvals',
    requiresTenantMarketingFlyers: true,
    requiresTenantRequireAiFlyerApproval: true,
    requiresFlyerApprover: true,
    requiredPermission: MARKETING_FLYERS_READ_PERMISSION,
    iconPath:
      'M10.125 2.25h-4.5c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125v-9M10.125 2.25h.375a9 9 0 019 9v.375M10.125 2.25A3.375 3.375 0 0113.5 5.625v1.5c0 .621.504 1.125 1.125 1.125h1.5a3.375 3.375 0 013.375 3.375M9 15l2.25 2.25L15 12',
  },
  {
    to: '/tenant/tracking',
    label: 'Tracking',
    requiresTenantTracking: true,
    requiredPermission: 'marketing:tracking:read',
    iconPath: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z',
  },
  {
    to: '/tenant/analytics',
    label: 'Marketing Analytics',
    requiresTenantAnalytics: true,
    requiredPermission: 'marketing:analytics:read',
    iconPath: 'M3 3v18h18M7 16l4-4 4 4 6-8',
  },
]
